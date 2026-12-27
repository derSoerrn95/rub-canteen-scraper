import {dishKey} from "../../src/recap/menus";
import type {Entry} from "../../src/recap/menus";

export function entry(date: string, name: string, values: Partial<Entry> = {}): Entry {
  return {canteen: "q-west", date, category: "Wokstation", course: "main", name, key: dishKey(name), raw: name, tags: [], studentPrice: 4, ...values};
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** `weeks` weeks of Monday to Friday, starting on a Monday */
export function weekdays(monday: string, weeks: number): string[] {
  return Array.from({length: weeks * 5}, (_, i) => addDays(monday, Math.floor(i / 5) * 7 + (i % 5)));
}
