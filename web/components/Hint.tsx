"use client";

import { Tooltip } from "radix-ui";

/** Hover/focus note in the site's look (v6, Radix Tooltip): replaces the browser's slow grey `title` box. Opens on hover
 *  or keyboard focus, stays inside the screen, and is read out by screen readers. */
export default function Hint({ text, children }: { text: React.ReactNode; children: React.ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content sideOffset={6} collisionPadding={12}
            className="z-50 max-w-[300px] rounded-lg bg-ink px-3 py-2 text-[12.5px] leading-snug text-white shadow-lift data-[state=delayed-open]:animate-[fade_120ms_ease-out]">
            {text}
            <Tooltip.Arrow className="fill-ink" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
