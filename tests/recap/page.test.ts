import {describe, expect, test} from "bun:test";
import {join} from "path";
import {cardsOf} from "../../src/recap/cards";
import {loadEntries} from "../../src/recap/menus";
import {renderStart, renderYear} from "../../src/recap/page";
import {isReleased, upcomingYear} from "../../src/recap/release";
import {computeYear} from "../../src/recap/stats";
import type {Entry} from "../../src/recap/menus";
import {addDays, entry, weekdays} from "./helpers";

const options = {url: "https://example.org/", version: "1"};
const recorded = loadEntries(join(import.meta.dir, "../../data/menus")).filter(({date}) => date < "2026-12-24");
const plain = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const cardText = (entries: readonly Entry[], year: number): Record<string, string> =>
  Object.fromEntries(cardsOf(computeYear(entries, year)!, computeYear(entries, year - 1)).map(({id, html}) => [id, plain(html)]));

describe("recorded years", () => {
  test("2026 tells the full story", () => {
    const cards = cardText(recorded, 2026);
    expect(Object.keys(cards)).toEqual([
      "cover", "menu", "guess", "top", "charts", "genre", "loop", "fish", "spelling", "season", "once", "who", "doener", "prices", "versus", "summary",
    ]);
    expect(cards.top).toContain("served it on 29 days, at €4.30 for students every time");
    expect(cards.loop).toContain("54% of a week’s main dishes");
    expect(cards.season).toContain("June belonged to Spargel");
    expect(cards.prices).toContain("31 dishes got dearer, 4 got cheaper");
    expect(cards.versus).toContain("cost the same as in 2025");
  });

  test("2025 only claims what ten weeks can show", () => {
    const cards = cardText(recorded, 2025);
    expect(cards.cover).toContain("from 20 October, the day these records begin");
    expect(cards.top).toContain("Entenkeule");
    expect(cards.season).toContain("December belonged to Ente");
    expect(cards).not.toHaveProperty("loop");
    expect(cards).not.toHaveProperty("versus");
  });

  test("2027 comes by itself: last year moved on by 52 weeks, 10% dearer", () => {
    const next = recorded.filter(({date}) => date.startsWith("2026"))
      .map((item) => ({...item, date: addDays(item.date, 364), studentPrice: item.studentPrice && Math.round(item.studentPrice * 11) / 10}));
    const cards = cardText([...recorded, ...next], 2027);
    expect(Object.keys(cards)).toHaveLength(16);
    expect(cards.cover).toContain("2027");
    expect(cards.doener).toContain("€5.20");
    expect(cards.versus).toContain("of dishes cost more than in 2026");
  });

  test("a Döner that changes its price is not called steady", () => {
    const raised = recorded.map((item) => (item.category === "Döner" && item.date > "2026-06-01" ? {...item, studentPrice: 5.2} : item));
    expect(cardText(raised, 2026).doener).toContain("Even the Döner went up €5.20");
  });
});

test("dish names cannot inject markup", () => {
  const nasty = '<img src=x onerror="alert(1)"> Curry';
  const entries = weekdays("2026-01-05", 8).flatMap((date, i) => [entry(date, nasty), entry(date, `Gericht ${String.fromCharCode(97 + (i % 20))}`)]);
  const stats = computeYear(entries, 2026)!;
  for (const html of [renderYear(stats, null, options), renderStart([stats], null, options)]) {
    expect(html).not.toContain("<img");
    expect(html).toContain("&#60;img");
  }
});

test("no page mentions undefined values", () => {
  for (const year of [2025, 2026]) {
    expect(renderYear(computeYear(recorded, year)!, computeYear(recorded, year - 1), options)).not.toMatch(/undefined|NaN|Infinity|\[object/);
  }
});

test("music is credited and never loads before Play", () => {
  const html = renderYear(computeYear(recorded, 2026)!, null, options);
  expect(html).toMatch(/<audio id="music" [^>]*preload="none"/);
  expect(html).not.toContain("autoplay");
  expect(plain(html)).toContain("“Funked Up” by Joth");
});

test("a recap opens on 1 December", () => {
  expect(isReleased(2027, "2027-11-30")).toBe(false);
  expect(isReleased(2027, "2027-12-01")).toBe(true);
  expect(isReleased(2026, "2027-01-01")).toBe(true);
  expect(upcomingYear("2026-12-27")).toBe(2027);
  expect(upcomingYear("2027-01-01")).toBe(2027);
});
