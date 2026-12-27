const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const CANTEENS: Record<string, string> = {main: "RUB Mensa", "q-west": "Q-West", "rote-beete": "Rote Bete"};

/** Dish names come from an external API, so everything that is not markup goes through here. */
export function esc(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export const canteenName = (slug: string): string => CANTEENS[slug] ?? slug;
/** "the RUB Mensa", but plain "Q-West" */
export const inSentence = (slug: string): string => (slug === "main" ? "the RUB Mensa" : canteenName(slug));
export const monthName = (month: number): string => MONTHS[month]!;
export const longDate = (date: string): string => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
export const shortDate = (date: string): string => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]!.slice(0, 3)}`;
export const euro = (amount: number): string => `€${amount.toLocaleString("en", {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
export const count = (n: number): string => n.toLocaleString("en");
export const numberWord = (n: number): string => NUMBERS[n] ?? count(n);
export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const plural = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`;
export const percent = (part: number, whole: number): number => Math.round((100 * part) / whole);

export function list(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** +35% or −15%, with a decimal where rounding would hide the change */
export function change(from: number, to: number): string {
  const value = 100 * (to / from - 1);
  const digits = Math.abs(value) < 1 ? 1 : 0;
  return `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(digits)}%`;
}
