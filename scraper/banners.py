"""Banner capture (owner OK 2 Dec 2026: "add a banner capture to the daily run"): every banner on nykaa.com's homepage
and on the Skin page, with its picture, brand, offer line, link, place on the page and whether a brand paid for it.

    python -m scraper.banners             # capture now and save (3 page loads)
    python -m scraper.banners --dry-run   # capture, print, save nothing

Nykaa sends banners two ways: the first screen comes inside the page itself (server-rendered) and the rest arrive by
the inventory call as the page scrolls. We read the page's images (what a shopper actually sees, top to bottom) and
enrich each one from the inventory data by its picture id: strip name, brand, offer line and Nykaa's own
funding_type ("paid_brand_funded" = a brand paid for the slot, "nykaa_internal" = Nykaa's own). Pictures are kept on
this Mac under data/banners/<date>/ (the CDN copy can disappear after the sale).
"""
from __future__ import annotations

import argparse
import asyncio
import json
import logging
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from playwright.async_api import Page, async_playwright

from . import config
from .db import _upsert, connect
from .nykaa import BlockedError, open_browser

log = logging.getLogger("banners")

SKIN_LIST = "https://www.nykaa.com/skin/c/8377"              # the Skin category listing (the site footer's Skin link)
# home; the menu's Skin page (during a sale, the sale's Skin page; found on the homepage each day); the Skin listing
PAGES = [("home", "https://www.nykaa.com/"), ("skin", None), ("skin_list", SKIN_LIST)]
INVENTORY_HINT = "gateway-api/inventory/data/json"
MIN_W, MIN_H = 250, 120          # smaller images are logos, icons and product thumbnails
DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "banners"
UUID = re.compile(r"/uploads/([0-9a-f-]{36})\.(?:jpe?g|png|gif|webp)", re.I)


def _obj(v):
    if isinstance(v, str):
        try:
            v = json.loads(v)
        except ValueError:
            return {}
    return v if isinstance(v, dict) else {}


def inventories(payload) -> list[dict]:
    """Both payload shapes: the old one (result = list of {inventories: [...]}) and V2 since the Pink Friday sale
    (26 Nov 2026: result = {inventory_data: [...]})."""
    r = _obj(payload).get("result")
    if isinstance(r, dict):
        return [_obj(i) for i in r.get("inventory_data") or []]
    out = []
    for b in r or []:
        out += [_obj(i) for i in _obj(b).get("inventories") or []]
    return out


def tiles(inv: dict) -> list[dict]:
    """One row per child tile of an inventory strip, keyed by picture id."""
    section = inv.get("inventory_page_section") or inv.get("inventory_name") or ""
    out = []
    for pos, c in enumerate(_obj(inv.get("widget_data")).get("children") or [], 1):
        c = _obj(c)
        p = {**_obj(c.get("parameters")), **{k: v for k, v in c.items() if k != "parameters"}}
        tm = _obj(p.get("tracking_metadata"))
        url = p.get("web_action_url") or tm.get("actionlink") or ""
        for pic in (tm.get("Web"), tm.get("Mobile")):
            m = UUID.search(pic or "")
            if m:
                out.append({"uuid": m.group(1), "image_url": pic.split("?")[0], "section": section[:80], "slot": pos,
                            "brand_id": str(p["app_link_data"]) if p.get("app_link_type") == "brand" else None,
                            "label": (p.get("image_label_web") or "").strip()[:120] or None,
                            "title": " ".join(x.strip() for x in (p.get("title"), p.get("description")) if isinstance(x, str) and x.strip())[:120] or None,
                            "funding": tm.get("funding_type") or ("paid_brand_funded" if p.get("ad_id") else None),
                            "link_type": p.get("app_link_type"), "link": url.split("?transaction_id")[0][:300]})
                break                                  # one row per tile (the web picture when there is one)
    return out


def ssr_tiles(state: dict) -> list[dict]:
    """The first screen's strips, server-rendered into window.__PRELOADED_STATE__ (camelCase keys, own layout)."""
    out = []
    widgets = []

    def walk(v):
        if isinstance(v, dict):
            if "inventoryPageSection" in v and isinstance(v.get("widgetData"), dict):
                widgets.append(v); return
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
    walk(state)
    for w in widgets:
        section = w.get("inventoryPageSection") or ""
        for pos, c in enumerate(w["widgetData"].get("children") or [], 1):
            c = _obj(c); p = _obj(c.get("params")); td = _obj(c.get("trackingData"))
            tm = _obj(td.get("dn_tracking_metadata"))
            pics = [_obj(k.get("params")).get("src") for k in c.get("children") or [] if isinstance(k, dict)]
            pics += [p.get("src"), tm.get("Web")]
            m = next((UUID.search(x) for x in pics if x and UUID.search(x)), None)
            if not m:
                continue
            out.append({"uuid": m.group(1), "image_url": next(x for x in pics if x and m.group(1) in x).split("?")[0],
                        "section": section[:80], "slot": pos,
                        "brand_id": str(p["appLinkData"]) if p.get("appLinkType") == "brand" else None,
                        "label": (p.get("imageLabel") or td.get("namespace2") or "").strip()[:120] or None,
                        "title": " ".join(x.strip() for x in (p.get("title"), p.get("description")) if x and x.strip())[:120] or None,
                        "funding": tm.get("funding_type"), "link_type": p.get("appLinkType"),
                        "link": (p.get("url") or "").split("?transaction_id")[0][:300]})
    return out


PAGE_IMAGES = """() => {
  const heading = (el) => { // nearest heading text above the image (the strip's title as shoppers see it)
    let n = el; for (let i = 0; i < 8 && n; i++, n = n.parentElement) {
      const h = n.querySelector && n.querySelector('h1,h2,h3,h4'); if (h && h.innerText.trim()) return h.innerText.trim().slice(0, 80);
    } return '';
  };
  return [...document.images].map(i => { const r = i.getBoundingClientRect(), a = i.closest('a');
    return {src: i.currentSrc || i.src, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top + scrollY),
            left: Math.round(r.left), href: a ? a.href : '', alt: i.alt || '', heading: heading(i)}; });
}"""

STATE = """() => { for (const k of ['__PRELOADED_STATE__', '__INITIAL_STATE__', '__NEXT_DATA__']) {
  try { if (window[k]) return JSON.stringify(window[k]); } catch (e) {} }
  const s = document.getElementById('__NEXT_DATA__'); return s ? s.textContent : null; }"""


async def read_page(page: Page, name: str, url: str) -> tuple[list[dict], list[dict]]:
    payloads: list = []

    async def on_resp(r):
        if INVENTORY_HINT in r.url:
            try:
                payloads.append(await r.json())
            except Exception:  # noqa: BLE001
                pass

    page.on("response", on_resp)
    try:
        resp = await page.goto(url, wait_until="domcontentloaded", timeout=config.NAV_TIMEOUT_MS)
        if resp is not None and resp.status == 403:
            raise BlockedError(f"{name} 403")
        await page.wait_for_timeout(6000)
        for _ in range(16):                       # scroll down so the lower strips load, as a shopper would
            await page.mouse.wheel(0, 900)
            await page.wait_for_timeout(600)
        await page.wait_for_timeout(2000)
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(800)
        imgs = await page.evaluate(PAGE_IMAGES)
        state = await page.evaluate(STATE)
    finally:
        page.remove_listener("response", on_resp)
    served: list[dict] = []                     # every tile Nykaa served, in page order (first screen, then the rest)
    if state:
        try:
            served += ssr_tiles(json.loads(state))
        except ValueError:
            pass
    for inv in (i for p in payloads for i in inventories(p)):
        served += tiles(inv)
    return imgs, served


def build_rows(name: str, imgs: list[dict], served: list[dict]) -> list[dict]:
    """One row per banner Nykaa served on the page, in page order; each picture once. Carousel slides that were not on
    screen at the moment still count (a shopper sees them as the carousel turns); on_screen says which ones were drawn.
    Large pictures drawn on the page but missing from Nykaa's data (rare) are added after, so nothing visible is lost."""
    drawn = {}
    for i in imgs:
        m = UUID.search(i["src"] or "")
        if m and i["w"] >= MIN_W and i["h"] >= MIN_H:
            drawn.setdefault(m.group(1), i)
    rows, seen = [], set()

    def add(uid, url, t, d):
        seen.add(uid)
        link = (t.get("link") or (d or {}).get("href") or "").split("?transaction_id")[0][:300]
        bm = re.search(r"/brands/[^/]+/c/(\d+)", link)
        rows.append({"page": name, "place": len(rows) + 1, "image_id": uid, "image_url": url[:300],
                     "width": d["w"] if d else None, "height": d["h"] if d else None, "top_px": d["top"] if d else None,
                     "on_screen": d is not None, "section": t.get("section"), "slot": t.get("slot"),
                     "heading": (d or {}).get("heading") or None,
                     "brand_id": t.get("brand_id") or (bm.group(1) if bm else None),
                     "label": t.get("label") or ((d or {}).get("alt") or "")[:120] or None, "title": t.get("title"),
                     "funding": t.get("funding"), "link": link or None})
    for t in served:
        if t["uuid"] not in seen:
            add(t["uuid"], t["image_url"], t, drawn.get(t["uuid"]))
    for uid, d in sorted(drawn.items(), key=lambda kv: (kv[1]["top"], kv[1]["left"])):
        if uid not in seen:
            add(uid, d["src"].split("?")[0], {}, d)
    return rows


def save_pictures(day: str, rows: list[dict]) -> int:
    folder = DATA_DIR / day
    folder.mkdir(parents=True, exist_ok=True)
    n = 0
    http = httpx.Client(headers={"User-Agent": config.USER_AGENTS[0]}, timeout=30, follow_redirects=True)
    for r in rows:
        ext = r["image_url"].rsplit(".", 1)[-1].lower()
        f = folder / f"{r['image_id']}.{ext}"
        if f.exists():
            continue
        try:
            resp = http.get(r["image_url"])
            resp.raise_for_status()
            f.write_bytes(resp.content)
            n += 1
            time.sleep(0.2)                        # a gentle pace on Nykaa's picture server
        except Exception as e:  # noqa: BLE001
            log.warning("picture %s not saved: %s", r["image_id"], e)
    return n


def name_brands(client, rows: list[dict]) -> None:
    from .market_signals import brand_names
    names = brand_names(client)
    for r in rows:
        r["brand"] = names.get(r["brand_id"] or "") or None


async def capture(page: Page) -> list[dict]:
    rows: list[dict] = []
    skin_url = None
    for name, url in PAGES:
        url = url or skin_url
        if not url:                            # no sale Skin page today: the listing below covers Skin
            continue
        imgs, served = await read_page(page, name, url)
        got = build_rows(name, imgs, served)
        log.info("%s: %d banners (%d with strip data) from %s", name, len(got), sum(1 for r in got if r["section"]), url)
        rows += got
        if name == "home":
            # during a sale the menu's Skin entry opens the sale's Skin page (/sp/pink-skin-sale/...); otherwise the category
            href = await page.evaluate("""() => { const a = [...document.querySelectorAll('a')].find(a =>
                /\\/sp\\/[^/]*skin[^/]*sale\\//.test(a.href)); return a ? a.href.split('?')[0] : null; }""")
            skin_url = href
    return rows


def save(client, day: str, rows: list[dict]) -> int:
    for r in rows:
        r["scrape_date"] = day
    return _upsert(client, "banner_placements", rows, "scrape_date,page,image_id")


async def run_banners(client, day: str, page: Page | None = None) -> dict:
    """Called from the daily run (market signals) with its open page; non-fatal on any error."""
    async def go(p):
        rows = await capture(p)
        name_brands(client, rows)
        return {"banners": len(rows), "paid": sum(1 for r in rows if r["funding"] == "paid_brand_funded"),
                "pictures": save_pictures(day, rows), "written": save(client, day, rows)}
    if page is not None:
        return await go(page)
    async with async_playwright() as pw:
        browser, ctx, p = await open_browser(pw)
        try:
            return await go(p)
        finally:
            await browser.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(name)s: %(message)s", datefmt="%H:%M:%S")
    day = datetime.now(timezone.utc).astimezone().date().isoformat()
    if args.dry_run:
        async def dry():
            async with async_playwright() as pw:
                browser, ctx, p = await open_browser(pw)
                try:
                    return await capture(p)
                finally:
                    await browser.close()
        rows = asyncio.run(dry())
        json.dump(rows, sys.stdout, indent=1, ensure_ascii=False)
        return 0
    log.info("banners: %s", asyncio.run(run_banners(connect(), day)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
