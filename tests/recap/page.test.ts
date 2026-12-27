import {describe, expect, test} from "bun:test";
import {existsSync} from "fs";
import {join} from "path";
import {cardsOf} from "../../src/recap/cards";
import {loadEntries} from "../../src/recap/menus";
import {renderStart, renderYear} from "../../src/recap/page";
import {isReleased, upcomingYear} from "../../src/recap/release";
import {computeYear, splitName} from "../../src/recap/stats";
import {defaultTrack, TRACKS} from "../../src/recap/tracks";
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
      "cover", "menu", "guess", "top", "charts", "genre", "loop", "fish", "spelling", "typos", "season", "once", "who", "doener", "prices", "versus", "summary",
    ]);
    expect(cards.top).toContain("served it on 29 days, at €4.30 for students every time");
    expect(cards.loop).toContain("54% of a week’s main dishes");
    expect(cards.season).toContain("June belonged to Spargel");
    expect(cards.prices).toContain("31 dishes got dearer, 4 got cheaper");
    expect(cards.versus).toContain("cost the same as in 2025");
    expect(cards.spelling).toContain("Tzsatziki 2 times");
    expect(cards.spelling).toContain("Still nobody agrees how to spell tzatziki");
    expect(cards.spelling).toContain("Five spellings for one dip across the year’s menus. It won in 2025, too.");
    expect(cards.typos).toContain("Katoffeln for Kartoffeln, 10 times");
    expect(cards.typos).toContain("18 words went out with a letter too many or too few. Three of them are about the Kartoffel");
    expect(cards.typos).toMatch(/Also on the menus: .*Pommmes.*Linencurry/);
    expect(cards.typos).not.toMatch(/Massala|Pieroggen|Züricher|Tzsatziki/);
  });

  test("2025 only claims what ten weeks can show", () => {
    const cards = cardText(recorded, 2025);
    expect(cards.cover).toContain("from 20 October, the day these records begin");
    expect(cards.top).toContain("Entenkeule");
    expect(cards.season).toContain("December belonged to Ente");
    expect(cards.spelling).toContain("Four spellings for one dip across the year’s menus. “Zaziki”");
    expect(cards.typos).toContain("Katoffeln for Kartoffeln");
    expect(cards.typos).toContain("Five words went out with a letter too many or too few. Three of them are about the Kartoffel");
    expect(cards).not.toHaveProperty("loop");
    expect(cards).not.toHaveProperty("versus");
  });

  test("2027 comes by itself: last year moved on by 52 weeks, 10% dearer", () => {
    const next = recorded.filter(({date}) => date.startsWith("2026"))
      .map((item) => ({...item, date: addDays(item.date, 364), studentPrice: item.studentPrice && Math.round(item.studentPrice * 11) / 10}));
    const cards = cardText([...recorded, ...next], 2027);
    expect(Object.keys(cards)).toHaveLength(17);
    expect(cards.cover).toContain("2027");
    expect(cards.doener).toContain("€5.20");
    expect(cards.versus).toContain("of dishes cost more than in 2026");
  });

  test("a Döner that changes its price is not called steady", () => {
    const raised = recorded.map((item) => (item.category === "Döner" && item.date > "2026-06-01" ? {...item, studentPrice: 5.2} : item));
    expect(cardText(raised, 2026).doener).toContain("Even the Döner went up €5.20");
  });
});

test("only the newest recap asks whether the winner will win again", () => {
  const [first, second] = [computeYear(recorded, 2025)!, computeYear(recorded, 2026)!];
  expect(cardsOf(first, null).map(({id}) => id)).not.toContain("bet");
  const card = plain(cardsOf(second, first, true).find(({id}) => id === "bet")!.html);
  expect(card).toContain("Will tzatziki win again in 2027?");
  expect(card).toContain("Five spellings are hard to beat. The closest rival, Champignonsauce, managed three.");
});

test("a new spelling winner takes over by itself and settles the bet", () => {
  const next = recorded.filter(({date}) => date.startsWith("2026")).map((item) => ({...item, date: addDays(item.date, 364)}));
  const spelling = (entries: readonly Entry[]): string =>
    cardsOf(computeYear(entries, 2027)!, computeYear(entries, 2026)).find(({id}) => id === "spelling")!.html;
  const same = spelling([...recorded, ...next]);
  expect(same).toContain('data-again="yes"');
  expect(plain(same)).toContain("It won in 2026, too.");
  const fresh = spelling([...recorded, ...next.map((item) => ({...item, raw: item.raw.replace(/T[sz]+a[tsz]+iki/g, "Quark")}))]);
  expect(fresh).toContain('data-again="no"');
  expect(plain(fresh)).toContain("Three ways to write Champignonsauce");
  expect(plain(fresh)).toContain("In 2026, the winner was tzatziki.");
});

test("dish names cannot inject markup", () => {
  const nasty = '<img src=x onerror="alert(1)"> Curry';
  const entries = weekdays("2026-01-05", 8).flatMap((date, i) => [entry(date, nasty), entry(date, `Gericht ${String.fromCharCode(97 + (i % 20))}`)]);
  const stats = computeYear(entries, 2026)!;
  const html = renderYear(stats, null, options);
  expect(html).not.toContain("<img");
  expect(html).toContain("&#60;img");
});

test("no page mentions undefined values", () => {
  for (const year of [2025, 2026]) {
    expect(renderYear(computeYear(recorded, year)!, computeYear(recorded, year - 1), options)).not.toMatch(/undefined|NaN|Infinity|\[object/);
  }
});

test("nothing gives the dish of the year away before the guess", () => {
  for (const year of [2025, 2026]) {
    const stats = computeYear(recorded, year)!;
    const answer = splitName(stats.top.name)[0];
    const recap = renderYear(stats, null, options);
    expect(renderStart([stats], stats.days, null, options)).not.toContain(answer);
    expect(recap.slice(0, recap.indexOf('<section id="guess"'))).not.toContain(answer);
  }
});

test("the start page says how many days are on record", () => {
  const years = [computeYear(recorded, 2025)!, computeYear(recorded, 2026)!];
  const days = years.flatMap((stats) => stats.days);
  expect(days).toEqual([...new Set(recorded.map(({date}) => date))].sort());
  const now = plain(renderStart(years, days, 2027, options));
  expect(now).toContain("296 days of menus on record since 20 October 2025.");
  expect(now).toContain("2026 251 days of menus, 1,014 dishes.");
  expect(now).toContain("2025 45 days of menus, 449 dishes. Records begin on 20 Oct.");
  expect(now).toContain("2027 Still cooking. Opens on 1 December.");
  const january = plain(renderStart(years, [...days, "2027-01-11"], 2027, options));
  expect(january).toContain("297 days of menus on record");
  expect(january).toContain("2027 Still cooking, 1 day of menus so far. Opens on 1 December.");
});

test("each year has its own default track, 2027 included", () => {
  expect([2025, 2026, 2027].map((year) => defaultTrack(year).title)).toEqual(["Funked Up", "Funky Disco Beats", "Funked Up"]);
  for (const year of [2025, 2026]) {
    expect(renderYear(computeYear(recorded, year)!, null, options)).toMatch(new RegExp(`value="${defaultTrack(year).id}"[^>]* checked>`));
  }
});

test("music is credited, can be chosen or turned off, and never loads before Play", () => {
  const html = renderYear(computeYear(recorded, 2026)!, null, options);
  expect(html).toContain('<audio id="music" preload="none" loop></audio>');
  expect(html).not.toContain("autoplay");
  expect(html.match(/name="track" value="[^"]+"/g)).toEqual(['name="track" value="disco"', 'name="track" value="funk"', 'name="track" value="off"']);
  expect(plain(html)).toContain("Music by Fupi and Joth.");
  expect(html.match(/ checked>/g)).toHaveLength(1);
  for (const {file} of TRACKS) expect(existsSync(join(import.meta.dir, "../../src/recap/assets/music", file))).toBe(true);
});

test("a recap opens on 1 December", () => {
  expect(isReleased(2027, "2027-11-30")).toBe(false);
  expect(isReleased(2027, "2027-12-01")).toBe(true);
  expect(isReleased(2026, "2027-01-01")).toBe(true);
  expect(upcomingYear("2026-12-27")).toBe(2027);
  expect(upcomingYear("2027-01-01")).toBe(2027);
});
