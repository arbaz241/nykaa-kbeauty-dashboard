import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui's class joiner (v6): later Tailwind classes win over earlier ones, so a caller's className can override a default. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
