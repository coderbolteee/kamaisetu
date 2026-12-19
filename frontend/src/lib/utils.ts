import { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return inputs
    .flat()
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" ");
}
