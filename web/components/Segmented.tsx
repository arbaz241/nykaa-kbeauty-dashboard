"use client";

import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";

/** Segmented switch (v6: Radix ToggleGroup underneath, so arrow keys move between options and screen readers hear which
 *  one is on). Always one option selected: clicking the current one keeps it. */
export default function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <ToggleGroup.Root type="single" value={value} onValueChange={(v) => v && onChange(v as T)}
      className="inline-flex rounded-lg bg-sunken p-1 ring-1 ring-line">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <ToggleGroup.Item key={o.value} value={o.value}
            className={cn("rounded-md px-3.5 py-1.5 text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              on ? "bg-surface shadow-card ring-1 ring-line" : "hover:bg-surface/60")}>
            <div className={cn("text-[14.5px]", on ? "font-semibold text-ink" : "font-medium text-ink-2")}>{o.label}</div>
            {o.hint && <div className="text-[12.5px] text-muted">{o.hint}</div>}
          </ToggleGroup.Item>
        );
      })}
    </ToggleGroup.Root>
  );
}
