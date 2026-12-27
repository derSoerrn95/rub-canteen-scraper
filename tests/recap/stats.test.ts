import {describe, expect, test} from "bun:test";
import {computeYear, priceSeries, rankRows, splitName, weekdayOf} from "../../src/recap/stats";
import {addDays, entry, weekdays} from "./helpers";

const DAYS = weekdays("2026-01-05", 16);
/** A different dish every day, repeated every four weeks */
const cycle = DAYS.map((date, i) => entry(date, `Gericht ${"abcdefghijklmnopqrst".charAt(i % 20)}`));

test("too little data gives no recap", () => {
  expect(computeYear(cycle.slice(0, 19), 2026)).toBeNull();
  expect(computeYear(cycle, 2027)).toBeNull();
});

test("weekdays count from Monday", () => {
  expect(weekdayOf("2026-01-05")).toBe(0);
  expect(weekdayOf("2026-12-25")).toBe(4);
});

describe("menu loop", () => {
  test("a four-week cycle is found", () => {
    const loop = computeYear(cycle, 2026)!.loop!;
    expect(loop.weeks).toBe(4);
    expect(loop.shares.map(Math.round)).toEqual([0, 0, 0, 100, 0, 0, 0, 100]);
  });

  test("no claim is made without a cycle or with a handful of dishes", () => {
    const random = DAYS.map((date, i) => entry(date, `Gericht ${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + (i >> 3))}`));
    expect(computeYear(random, 2026)!.loop).toBeNull();
    expect(computeYear(cycle.slice(0, 30), 2026)!.loop).toBeNull();
  });
});

test("the dish of the year counts days, not canteens, and never pizza or counters", () => {
  const extra = DAYS.slice(0, 7).flatMap((date) => [entry(date, "Entenkeule mit Rotkohl"), entry(date, "Entenkeule mit Rotkohl", {canteen: "main"})]);
  const pizza = DAYS.map((date) => entry(date, "Pizza Margherita", {course: "pizza"}));
  const stats = computeYear([...cycle, ...extra, ...pizza], 2026)!;
  expect(stats.top).toMatchObject({name: "Entenkeule mit Rotkohl", canteens: ["q-west", "main"], prices: [4]});
  expect(stats.top.dates).toHaveLength(7);
  expect(stats.pizza).toEqual({name: "Pizza Margherita", days: 80});
});

test("ties share a rank and an overflowing tie becomes one row", () => {
  const dishes = [["a", 9], ["b", 7], ["c", 7], ["d", 5], ["e", 5], ["f", 5]].map(([name, days]) => ({name: String(name), days: Number(days)}));
  expect(rankRows(dishes)).toEqual([
    {rank: 1, names: ["a"], days: 9}, {rank: 2, names: ["b"], days: 7}, {rank: 2, names: ["c"], days: 7}, {rank: 4, names: ["d", "e", "f"], days: 5},
  ]);
});

test("fish day needs a clear favourite and ignores vegan fish", () => {
  const fridays = DAYS.filter((date) => weekdayOf(date) === 4);
  const fish = fridays.map((date) => entry(date, "Seelachs", {tags: ["F"]}));
  const vegan = DAYS.map((date) => entry(date, "Vischfrikadelle", {tags: ["F", "VG"]}));
  expect(computeYear([...cycle, ...fish, ...vegan], 2026)!.fish).toMatchObject({weekdays: [0, 0, 0, 0, 16], weekday: 4, all: 16});
  expect(computeYear([...cycle, ...DAYS.map((date) => entry(date, "Seelachs", {tags: ["F"]}))], 2026)!.fish).toBeNull();
});

describe("prices", () => {
  const priced = (name: string, prices: [string, number][]) => prices.map(([date, studentPrice]) => entry(date, name, {studentPrice}));

  test("first and last listing of the year decide", () => {
    const {up, down, returning} = computeYear([
      ...cycle, ...priced("Quesadilla", [["2026-01-05", 5], ["2026-03-02", 5], ["2026-04-20", 6.5]]), ...priced("Thai-Curry", [["2026-01-06", 6.5], ["2026-03-13", 5.5]]),
    ], 2026)!.prices;
    expect(up).toEqual([{name: "Quesadilla", canteen: "q-west", from: 5, to: 6.5}]);
    expect(down).toEqual([{name: "Thai-Curry", canteen: "q-west", from: 6.5, to: 5.5}]);
    expect(returning).toBe(22);
  });

  test("a one-day price far off the rest is a typo", () => {
    expect(priceSeries(priced("Käsespätzle", [["2025-11-28", 0.8], ["2026-03-12", 2.5], ["2026-04-09", 2.5]]))[0]!.points.map(({price}) => price)).toEqual([2.5, 2.5]);
  });

  test("a price that changes every other day is no trend", () => {
    const salad = DAYS.map((date, i) => entry(date, "Salatteller", {course: "counter", key: "counter:Salatteller", studentPrice: i % 5 ? 6.1 : 4.1}));
    expect(computeYear([...cycle, ...salad], 2026)!.prices.up).toEqual([]);
  });

  test("years are compared by dish and canteen", () => {
    const names = Array.from({length: 40}, (_, i) => `Gericht ${String.fromCharCode(97 + (i % 26))}${i > 25 ? "x" : ""}`);
    const before = names.map((name, i) => entry(addDays("2025-10-20", i % 5), name, {studentPrice: 4}));
    const now = [...cycle, ...names.map((name, i) => entry(DAYS[79]!, name, {studentPrice: i < 10 ? 4.4 : 4}))];
    const versus = computeYear([...before, ...now], 2026)!.versus!;
    expect(versus).toMatchObject({year: 2025, shared: 40, same: 30});
    expect(versus.up).toHaveLength(10);
    expect(versus.basketTo - versus.basketFrom).toBeCloseTo(4);
    expect(computeYear(now, 2026)!.versus).toBeNull();
  });
});

test("names split into dish and sides", () => {
  expect(splitName("Lahmacun mit Salat dazu Reis")).toEqual(["Lahmacun", "mit Salat dazu Reis"]);
  expect(splitName("Big Rösti Burger/ Körniger Senf Dip")).toEqual(["Big Rösti Burger", "Körniger Senf Dip"]);
  expect(splitName("Kottu Rotti")).toEqual(["Kottu Rotti", ""]);
});

test("typos are told apart from grammar, variants and other words", () => {
  const common = ["Kartoffeln", "Zürcher Topf", "Bunter Salat", "Gebratene Nudeln", "Schnitzel", "Champignonsauce"];
  const rare = ["Katoffeln", "Züricher Topf", "Butter Salat", "Gebratenen Nudeln", "Schnetzel", "Champignonsaucen"];
  const entries = weekdays("2026-01-05", 6).flatMap((date, i) => [...common, ...(i ? [] : rare)].map((name) => entry(date, name)));
  expect(computeYear(entries, 2026)!.typos).toEqual([{word: "Katoffeln", correct: "Kartoffeln", count: 1}]);
});
