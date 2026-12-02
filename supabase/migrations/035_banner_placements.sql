-- 035: banner capture (owner OK 2 Dec 2026: "add a banner capture to the daily run").
-- One row per banner Nykaa served on a page that day: the homepage, the menu's Skin page (the sale's Skin page while a
-- sale runs) and the Skin listing. funding = Nykaa's own funding_type: 'paid_brand_funded' means a brand paid for the
-- slot, 'nykaa_internal' is Nykaa's own. The section name carries Nykaa's tier (Platinum, Luxe, Gold Plus, Gold, ...).
-- Pictures: image_url on Nykaa's CDN, and a copy on the owner's Mac under data/banners/<date>/<image_id>.<ext>.
create table if not exists banner_placements (
  scrape_date date not null,
  page        text not null,       -- home | skin | skin_list
  image_id    text not null,       -- the picture's id on Nykaa's CDN
  place       integer not null,    -- order on the page, top to bottom
  section     text,                -- Nykaa's strip name (e.g. Platinum_Banner, Gold_Plus_Banner, Main_Banner)
  slot        integer,             -- place inside the strip
  heading     text,
  brand_id    text,
  brand       text,
  label       text,                -- the tile's own name (brand or theme)
  title       text,                -- offer line on the tile ("Up To 30% Off Free Gift On ₹1099")
  funding     text,
  link        text,
  image_url   text,
  width       integer,
  height      integer,
  top_px      integer,
  on_screen   boolean,             -- drawn on screen when read (carousel slides not in view are false)
  primary key (scrape_date, page, image_id)
);
alter table banner_placements enable row level security;
drop policy if exists "read banner_placements" on banner_placements;
create policy "read banner_placements" on banner_placements for select to authenticated using (true);
grant select on banner_placements to authenticated;
create index if not exists banner_placements_brand on banner_placements (brand, scrape_date);
