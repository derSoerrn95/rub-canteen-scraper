import {readdirSync, readFileSync} from "fs";
import {join} from "path";

/** What a menu line is, so that a daily special is never ranked against a permanent counter. */
export type Course = "main" | "pasta" | "pizza" | "soup" | "dessert" | "cake" | "side" | "counter";

export interface Entry {
  readonly canteen: string;
  /** ISO date, e.g. 2026-06-08 */
  readonly date: string;
  readonly category: string;
  readonly course: Course;
  /** Display name without allergen codes */
  readonly name: string;
  /** Spelling-insensitive identity of the dish */
  readonly key: string;
  /** Title exactly as scraped */
  readonly raw: string;
  readonly tags: readonly string[];
  readonly studentPrice: number | null;
}

interface WeekFile {
  canteens: Record<string, {
    name: string;
    days: Record<string, {
      categories: {
        title: string;
        meals: {title: string; allergens: string[]; price: {values: number[]} | null}[];
      }[];
    }>;
  }>;
}

const CODE = "(?:VG|V|A|B|F|G|H|L|R|S|W|[a-n]\\d?|1[0-3]|[1-9])";
const ALLERGEN_CODES = new RegExp(`\\(\\s*${CODE}(?:\\s*[,. /]\\s*${CODE})*\\s*[,.]?\\s*\\)`, "g");
/** Leftovers of Windows-1252 text that the source delivers as control characters. */
const CP1252: Record<string, string> = {
  "\x80": "€", "\x84": '"', "\x85": "...", "\x92": "'", "\x93": '"', "\x94": '"', "\x96": "-",
};
/** "Ausverkauft", in all the ways the canteens have typed it, closed days and blank lines. */
const PLACEHOLDER = /ausver(?:k|a)|geschloss|^\s*-?\s*$/i;
const COUNTERS = new Set(["Döner", "Falafel Teller", "Nudeltheke", "Salatteller", "Buffet"]);
const COURSES: Record<string, Course> = {
  Beilage: "side", Beilagen: "side", Salat: "side", Dessert: "dessert", Tagesdessert: "dessert",
  Kuchen: "cake", Tagessuppe: "soup", Pizza: "pizza", Pasta: "pasta",
};

export function cleanName(title: string): string {
  return title
    .replace(/[\x80-\x96]/g, (c) => CP1252[c] ?? c)
    .replace(ALLERGEN_CODES, " ")
    .replace(/[„“”"]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/,(?=[^\s\d])/g, ", ")
    .replace(/^[ ,.]+|[ ,.]+$/g, "");
}

export function dishKey(title: string): string {
  return cleanName(title).toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
}

export function isPlaceholder(title: string): boolean {
  return PLACEHOLDER.test(title);
}

export function courseOf(category: string): Course {
  const base = category.replace(/(?:\s*\[\d+\]|\s+\d+)+$/, "").trim();
  return COUNTERS.has(base) ? "counter" : COURSES[base] ?? "main";
}

/** Flattens one weekly file. Placeholders are dropped; a dish counts once per canteen and day. */
export function entriesOfWeek(week: WeekFile): Entry[] {
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const [canteen, {days}] of Object.entries(week.canteens)) {
    for (const [date, {categories}] of Object.entries(days)) {
      for (const category of categories) {
        for (const meal of category.meals) {
          if (isPlaceholder(meal.title)) continue;
          const course = courseOf(category.title);
          const counter = course === "counter";
          const key = counter ? `counter:${category.title}` : dishKey(meal.title);
          const id = `${canteen}|${date}|${key}`;
          if (seen.has(id)) continue;
          seen.add(id);
          entries.push({
            canteen, date, course, key,
            category: category.title,
            name: counter ? category.title : cleanName(meal.title),
            raw: meal.title,
            tags: meal.allergens.map((tag) => tag.trim()),
            studentPrice: meal.price?.values[0] ?? null,
          });
        }
      }
    }
  }
  return entries;
}

export function loadEntries(directory: string): Entry[] {
  return readdirSync(directory)
    .filter((file) => /^\d{4}-W\d{2}\.json$/.test(file))
    .sort()
    .flatMap((file) => entriesOfWeek(JSON.parse(readFileSync(join(directory, file), "utf8")) as WeekFile));
}
