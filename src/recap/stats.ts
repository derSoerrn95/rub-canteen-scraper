import type {Entry} from "./menus";

export interface RankedDish {
  readonly name: string;
  readonly days: number;
}

export interface RankRow {
  readonly rank: number;
  readonly names: readonly string[];
  readonly days: number;
}

export interface PriceMove {
  readonly name: string;
  readonly canteen: string;
  readonly from: number;
  readonly to: number;
}

export interface CanteenStats {
  readonly slug: string;
  readonly servings: number;
  readonly dishes: number;
  readonly vegan: number;
  readonly vegetarian: number;
  readonly servedOnce: number;
  readonly ranking: readonly RankRow[];
}

export interface SpellingRace {
  readonly word: string;
  /** Every way it was written, most frequent first */
  readonly spellings: readonly (readonly [string, number])[];
}

export interface YearStats {
  readonly year: number;
  readonly days: readonly string[];
  readonly dishes: number;
  readonly mains: number;
  readonly mainDishes: number;
  readonly top: {
    readonly name: string;
    readonly dates: readonly string[];
    readonly canteens: readonly string[];
    readonly prices: readonly number[];
    readonly tiedWith: readonly string[];
  };
  readonly runnerUp: RankedDish;
  readonly quiz: readonly RankedDish[];
  /** Most frequent pizza, if it beats the dish of the year */
  readonly pizza: RankedDish | null;
  readonly canteens: readonly CanteenStats[];
  readonly genres: readonly {readonly word: string; readonly count: number}[];
  readonly loop: {
    readonly canteen: string;
    readonly weeks: number;
    /** Index 0 = one week earlier; percent */
    readonly shares: readonly number[];
    readonly others: readonly {readonly canteen: string; readonly share: number}[];
  } | null;
  readonly fish: {
    readonly canteen: string;
    /** Monday to Friday */
    readonly weekdays: readonly number[];
    readonly weekday: number;
    readonly all: number;
    readonly allOnWeekday: number;
    readonly tunaPizza: boolean;
  } | null;
/** The word written in the most ways, and the runner-up unless there is a tie */
  readonly spelling: (SpellingRace & {readonly rival: SpellingRace | null; readonly zaziki: boolean}) | null;
  /** Words with one letter too many or too few: most frequent first, then by how common the correct word is */
  readonly typos: readonly {readonly word: string; readonly correct: string; readonly count: number}[];
  readonly season: {
    readonly ingredient: string;
    readonly english: string;
    readonly months: readonly number[];
    readonly peak: number;
    readonly last: {readonly date: string; readonly name: string};
    readonly inBuffet: boolean;
  } | null;
  readonly once: {readonly count: number; readonly examples: readonly {readonly name: string; readonly date: string}[]};
  readonly doener: {readonly days: number; readonly first: string; readonly last: string; readonly prices: readonly number[]} | null;
  readonly prices: {readonly returning: number; readonly up: readonly PriceMove[]; readonly down: readonly PriceMove[]};
  readonly versus: {
    readonly year: number;
    readonly shared: number;
    readonly same: number;
    readonly up: readonly PriceMove[];
    readonly down: readonly PriceMove[];
    readonly basketFrom: number;
    readonly basketTo: number;
  } | null;
}

const DAY_MS = 86_400_000;
const LAGS = 8;
/** Fewer serving days than this say nothing about a year. */
export const MIN_SERVING_DAYS = 20;

export const GENRES: readonly {word: string; test: RegExp; gloss?: string}[] = [
  {word: "Curry", test: /curry(?!wurst)/i, gloss: "Currywurst isn’t curry."},
  {word: "Schnitzel", test: /schnitzel/i},
  {word: "Eintopf", test: /eintopf/i, gloss: "Eintopf is stew."},
  {word: "Pfanne", test: /pfanne/i, gloss: "A Pfanne is a pan dish."},
  {word: "Geschnetzeltes", test: /geschnetzelt/i, gloss: "Geschnetzeltes is sliced meat, or a meat-free take on it."},
  {word: "Auflauf", test: /auflauf/i, gloss: "An Auflauf is baked."},
  {word: "Spätzle", test: /spätzle/i, gloss: "Spätzle are egg noodles."},
  {word: "Gnocchi", test: /gnocchi/i},
  {word: "Burger", test: /burger/i},
  {word: "Bowl", test: /bowl/i},
  {word: "Lasagne", test: /lasagne/i},
  {word: "Chili", test: /chili/i},
  {word: "Gyros", test: /gyros/i},
  {word: "Falafel", test: /falafel/i},
  {word: "Gulasch", test: /gulasch/i},
];

const SEASONAL: readonly {ingredient: string; english: string; test: RegExp; not?: RegExp}[] = [
  {ingredient: "Spargel", english: "asparagus", test: /spargel/i, not: /frikassee/i},
  {ingredient: "Kürbis", english: "pumpkin", test: /kürbis/i, not: /kürbiskern/i},
  {ingredient: "Grünkohl", english: "kale", test: /grünkohl/i},
  {ingredient: "Ente", english: "duck", test: /(?<![a-zäöüß])ente/i},
  {ingredient: "Bärlauch", english: "wild garlic", test: /bärlauch/i},
  {ingredient: "Erdbeere", english: "strawberry", test: /erdbeer/i},
  {ingredient: "Hirsch", english: "venison", test: /hirsch/i},
];

const epochDay = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const weekIndex = (date: string): number => Math.floor((epochDay(date) + 3) / 7);
/** Monday = 0 */
export const weekdayOf = (date: string): number => (epochDay(date) + 3) % 7;

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

const unique = <T>(items: Iterable<T>): T[] => [...new Set(items)];
const daysOf = (entries: readonly Entry[]): string[] => unique(entries.map((entry) => entry.date)).sort();

/** The most common value; ties go to the first one seen, or to the one closest to `near`. */
function mostCommon<T>(values: readonly T[], near?: (value: T) => number): T {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const max = Math.max(...counts.values());
  const candidates = [...counts].filter(([, count]) => count === max).map(([value]) => value);
  if (near) candidates.sort((a, b) => near(a) - near(b));
  return candidates[0]!;
}

const displayName = (entries: readonly Entry[]): string => mostCommon(entries.map((entry) => entry.name));

function rankDishes(entries: readonly Entry[]): (RankedDish & {entries: Entry[]})[] {
  return [...groupBy(entries, (entry) => entry.key).values()]
    .map((group) => ({name: displayName(group), days: daysOf(group).length, entries: group}))
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name, "de"));
}

/** Top rows with shared ranks. A tie that would overflow the list becomes one row. */
export function rankRows(dishes: readonly RankedDish[], size = 5): RankRow[] {
  const rows: RankRow[] = [];
  for (let i = 0; i < dishes.length && rows.length < size;) {
    const days = dishes[i]!.days;
    const names = dishes.filter((dish) => dish.days === days).map((dish) => dish.name);
    if (rows.length + names.length < size) names.forEach((name) => rows.push({rank: i + 1, names: [name], days}));
    else {
      rows.push({rank: i + 1, names, days});
      break;
    }
    i += names.length;
  }
  return rows;
}

function lagShares(mains: readonly Entry[], canteen: string, year: string): {shares: number[]; compared: number[]} {
  const weeks = new Map<number, Set<string>>();
  const ofYear = new Set<number>();
  for (const entry of mains) {
    if (entry.canteen !== canteen) continue;
    const week = weekIndex(entry.date);
    if (!weeks.has(week)) weeks.set(week, new Set());
    weeks.get(week)!.add(entry.key);
    if (entry.date.startsWith(year)) ofYear.add(week);
  }
  const shares: number[] = [];
  const compared: number[] = [];
  for (let lag = 1; lag <= LAGS; lag++) {
    let repeated = 0;
    let total = 0;
    for (const week of ofYear) {
      const now = weeks.get(week)!;
      const before = weeks.get(week - lag);
      if (!before) continue;
      total += now.size;
      for (const key of now) if (before.has(key)) repeated++;
    }
    shares.push(total ? (100 * repeated) / total : 0);
    compared.push(total);
  }
  return {shares, compared};
}

/** The menu cycle, if one stands out clearly: enough dishes to compare and a peak well above its neighbouring weeks. */
function findLoop(mains: readonly Entry[], canteens: readonly string[], year: string): YearStats["loop"] {
  const peaks = canteens.flatMap((canteen) => {
    const {shares, compared} = lagShares(mains, canteen, year);
    const share = Math.max(...shares);
    const at = shares.indexOf(share);
    const neighbours = Math.max(shares[at - 1] ?? 0, shares[at + 1] ?? 0);
    const clear = at > 0 && compared[at]! >= 50 && share >= 20 && share >= 1.5 * neighbours;
    return clear ? [{canteen, shares, share, weeks: at + 1}] : [];
  }).sort((a, b) => b.share - a.share);
  const best = peaks[0];
  if (!best) return null;
  return {
    canteen: best.canteen, weeks: best.weeks, shares: best.shares,
    others: peaks.slice(1).filter((peak) => peak.weeks === best.weeks).map(({canteen, share}) => ({canteen, share})),
  };
}

const isFish = (entry: Entry): boolean =>
  entry.tags.includes("F") && !entry.tags.includes("V") && !entry.tags.includes("VG");

function findFishDay(entries: readonly Entry[], mains: readonly Entry[]): YearStats["fish"] {
  const fish = mains.filter((entry) => isFish(entry) && weekdayOf(entry.date) < 5);
  const best = [...groupBy(fish, (entry) => entry.canteen)].flatMap(([canteen, group]) => {
    const weekdays = [0, 0, 0, 0, 0];
    for (const entry of group) weekdays[weekdayOf(entry.date)]!++;
    const most = Math.max(...weekdays);
    return group.length >= 5 && most / group.length >= 0.6
      ? [{canteen, weekdays, weekday: weekdays.indexOf(most), share: most / group.length, size: group.length}]
      : [];
  }).sort((a, b) => b.share - a.share || b.size - a.size)[0];
  if (!best) return null;
  return {
    canteen: best.canteen, weekdays: best.weekdays, weekday: best.weekday,
    all: fish.length,
    allOnWeekday: fish.filter((entry) => weekdayOf(entry.date) === best.weekday).length,
    tunaPizza: entries.some((entry) => entry.course === "pizza" && /thunfisch/i.test(entry.name)),
  };
}

/** Common variants that look like typos, and tzatziki, which has a card of its own */
const NO_TYPO = /^(?:züricher|massala|pieroggen)$|iki$/i;

/** Every word of the listings with the ways it was written, counted once per listing */
function wordsOf(entries: readonly Entry[]): Map<string, string[]> {
  const words = new Map<string, string[]>();
  for (const entry of entries) {
    for (const word of new Set(entry.raw.replace(/\([^)]*\)/g, " ").match(/\p{L}{6,}/gu) ?? [])) {
      const key = word.toLowerCase();
      words.set(key, [...(words.get(key) ?? []), word]);
    }
  }
  return words;
}

/** One letter too many or too few. Not at either end, where German words change by grammar. */
function isSlip(a: string, b: string): boolean {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (long.length - short.length !== 1 || long.startsWith(short) || long.endsWith(short)) return false;
  let i = 0;
  while (short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
}

/** Rare words that are one letter off a word used at least three times as often on all menus */
function findTypos(entries: readonly Entry[], all: readonly Entry[]): YearStats["typos"] {
  const known = [...wordsOf(all)];
  const total = new Map(known.map(([key, uses]) => [key, uses.length]));
  return [...wordsOf(entries)].flatMap(([key, uses]) => {
    if (key.length < 7 || NO_TYPO.test(key)) return [];
    const matches = known.filter(([other, others]) => isSlip(key, other) && others.length >= 3 * total.get(key)!);
    if (!matches.length) return [];
    const correct = matches.reduce((best, match) => (match[1].length > best[1].length ? match : best));
    return [{word: mostCommon(uses), correct: mostCommon(correct[1]), count: uses.length, usual: correct[1].length}];
  }).sort((a, b) => b.count - a.count || b.usual - a.usual || a.word.localeCompare(b.word, "de"))
    .map(({word, correct, count}) => ({word, correct, count}));
}

/** Which word was written in the most ways? Tzatziki has rules of its own, all others compete with their typos. */
function findSpelling(entries: readonly Entry[], typos: YearStats["typos"]): YearStats["spelling"] {
  const dip = new Map<string, number>();
  for (const entry of entries) {
    for (const [word] of entry.raw.matchAll(/\b[TZ][sz]{0,2}a[tsz]{1,3}iki\b/g)) dip.set(word, (dip.get(word) ?? 0) + 1);
  }
  const uses = wordsOf(entries);
  const race = [
    {word: "tzatziki", spellings: [...dip]},
    ...[...groupBy(typos, ({correct}) => correct)].map(([word, slips]) => ({
      word,
      spellings: [[word, uses.get(word.toLowerCase())?.length ?? 0] as [string, number], ...slips.map((slip): [string, number] => [slip.word, slip.count])],
    })),
  ].map(({word, spellings}) => ({
    word, spellings: spellings.filter(([, n]) => n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  })).sort((a, b) => b.spellings.length - a.spellings.length);
  const [first, second, third] = race;
  if (!first || first.spellings.length < 3) return null;
  const tie = !second || second.spellings.length < 2 || second.spellings.length === third?.spellings.length;
  return {...first, rival: tie ? null : second, zaziki: dip.has("Zaziki")};
}

/** The ingredient most concentrated in a single month. */
function findSeason(entries: readonly Entry[]): YearStats["season"] {
  const found = SEASONAL.flatMap(({ingredient, english, test, not}) => {
    const matches = (text: string): boolean => test.test(text) && !not?.test(text);
    const dishes = entries.filter((entry) => entry.course !== "counter" && matches(entry.name));
    if (dishes.length < 8) return [];
    const months = Array<number>(12).fill(0);
    for (const entry of dishes) months[Number(entry.date.slice(5, 7)) - 1]!++;
    const max = Math.max(...months);
    const last = dishes.reduce((a, b) => (b.date > a.date ? b : a));
    return max / dishes.length < 0.5 ? [] : [{
      ingredient, english, months, peak: months.indexOf(max), share: max / dishes.length, size: dishes.length,
      last: {date: last.date, name: last.name},
      inBuffet: entries.some((entry) => entry.course === "counter" && matches(entry.raw)),
    }];
  }).sort((a, b) => b.share - a.share || b.size - a.size)[0];
  if (!found) return null;
  const {share: _share, size: _size, ...season} = found;
  return season;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(row[j - 1]! + 1, previous[j]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    previous = row;
  }
  return previous[b.length]!;
}

/** Splits "Lahmacun mit Salat dazu Reis" into the dish and what comes with it. */
export function splitName(name: string): [string, string] {
  const match = name.match(/^(.+?)(?: (?=(?:mit|dazu|in|und) )|, |\s*[/|]\s*)(.+)$/);
  return match ? [match[1]!, match[2]!] : [name, ""];
}

/**
 * One-offs worth showing: a word nobody else on the menu uses, that is neither a misspelling of
 * another word nor just a new compound of familiar ones.
 */
function pickOneOffs(once: readonly Entry[], names: readonly string[], size: number): {name: string; date: string}[] {
  const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^a-zäöüß]+/).filter((word) => word.length > 3);
  const counts = new Map<string, number>();
  for (const name of names) for (const word of new Set(wordsOf(name))) counts.set(word, (counts.get(word) ?? 0) + 1);
  const vocabulary = [...counts.keys()];
  const distinctive = (word: string): boolean => counts.get(word) === 1 && !vocabulary.some((other) =>
    other !== word && (other.includes(word)
      || (other.length > 4 && word.includes(other))
      || (Math.abs(other.length - word.length) < 3 && editDistance(word, other) <= (word.length > 5 ? 2 : 1))));
  const candidates = once
    .map((entry) => ({name: splitName(entry.name)[0], date: entry.date}))
    .filter(({name}) => name.length <= 34 && !/[:!\d()[\]]|[A-ZÄÖÜ]{4}/.test(name) && wordsOf(name).some(distinctive))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (candidates.length <= size) return candidates;
  // Two or three words that are mostly unheard of read best on a card.
  const appeal = (name: string): number => {
    const words = wordsOf(name);
    return words.filter(distinctive).length * 2 + (words.length === 2 || words.length === 3 ? 1 : 0) - Math.abs(name.length - 20) / 20;
  };
  return Array.from({length: size}, (_, i) =>
    candidates.slice(Math.floor((i * candidates.length) / size), Math.floor(((i + 1) * candidates.length) / size))
      .reduce((a, b) => (appeal(b.name) > appeal(a.name) ? b : a)));
}

interface PriceSeries {
  readonly name: string;
  readonly canteen: string;
  readonly points: {readonly date: string; readonly price: number}[];
}

/**
 * Student prices per dish and canteen, oldest first. A price listed on a single day that is more
 * than half off the rest (Käsespätzle for €0.80) is a typing error, not a bargain.
 */
export function priceSeries(entries: readonly Entry[]): PriceSeries[] {
  return [...groupBy(entries.filter((entry) => entry.studentPrice !== null), (entry) => `${entry.canteen}|${entry.course}|${entry.key}`).values()]
    .map((group) => {
      const points = group.map((entry) => ({date: entry.date, price: entry.studentPrice!})).sort((a, b) => a.date.localeCompare(b.date));
      const plausible = points.filter(({price}) => {
        const others = points.filter((point) => point.price !== price).map((point) => point.price).sort((a, b) => a - b);
        if (!others.length || points.length - others.length > 1) return true;
        const ratio = price / others[others.length >> 1]!;
        return ratio < 1.5 && ratio > 1 / 1.5;
      });
      return {name: displayName(group), canteen: group[0]!.canteen, points: plausible};
    });
}

const bySize = (a: PriceMove, b: PriceMove): number =>
  Math.abs(b.to / b.from - 1) - Math.abs(a.to / a.from - 1) || a.name.localeCompare(b.name, "de");

function comparePrices(moves: readonly PriceMove[]): {up: PriceMove[]; down: PriceMove[]} {
  return {
    up: moves.filter((move) => move.to > move.from).sort(bySize),
    down: moves.filter((move) => move.to < move.from).sort(bySize),
  };
}

/** Some counters, such as the salad plate, cost something else every other day. That is no trend. */
const isPricedByTheDay = (points: PriceSeries["points"]): boolean =>
  points.filter((point, i) => i > 0 && point.price !== points[i - 1]!.price).length >= 4;

function priceChanges(series: readonly PriceSeries[], year: string): YearStats["prices"] {
  const moves = series.flatMap(({name, canteen, points}) => {
    const own = points.filter((point) => point.date.startsWith(year));
    return own.length > 1 && !isPricedByTheDay(own) ? [{name, canteen, from: own[0]!.price, to: own[own.length - 1]!.price}] : [];
  });
  return {returning: moves.length, ...comparePrices(moves)};
}

/** Last price of this year against the usual price of the year before. */
function priceVersus(series: readonly PriceSeries[], year: number): YearStats["versus"] {
  const moves = series.flatMap(({name, canteen, points}) => {
    const before = points.filter((point) => point.date.startsWith(String(year - 1))).map((point) => point.price);
    const now = points.filter((point) => point.date.startsWith(String(year)));
    if (!before.length || !now.length || isPricedByTheDay(points)) return [];
    const to = now[now.length - 1]!.price;
    return [{name, canteen, from: mostCommon(before, (price) => Math.abs(price - to)), to}];
  });
  if (moves.length < 30) return null;
  const {up, down} = comparePrices(moves);
  return {
    year: year - 1, shared: moves.length, same: moves.length - up.length - down.length, up, down,
    basketFrom: moves.reduce((sum, move) => sum + move.from, 0),
    basketTo: moves.reduce((sum, move) => sum + move.to, 0),
  };
}

/** Everything the recap of one year needs, or null if there is too little data. */
export function computeYear(all: readonly Entry[], year: number): YearStats | null {
  const prefix = String(year);
  const entries = all.filter((entry) => entry.date.startsWith(prefix));
  const mains = entries.filter((entry) => entry.course === "main");
  const days = daysOf(entries);
  const dishes = rankDishes(mains);
  if (days.length < MIN_SERVING_DAYS || dishes.length < 4) return null;

  const best = dishes[0]!;
  const typos = findTypos(entries, all);
  const slugs = unique(mains.map((entry) => entry.canteen));
  const listings = groupBy(mains, (entry) => entry.key);
  const once = mains.filter((entry) => listings.get(entry.key)!.length === 1);
  const pizza = rankDishes(entries.filter((entry) => entry.course === "pizza"))[0];
  const doener = entries.filter((entry) => entry.course === "counter" && entry.category === "Döner").sort((a, b) => a.date.localeCompare(b.date));
  const series = priceSeries(all.filter((entry) => entry.date < `${year + 1}`));

  const canteens = slugs.map((slug): CanteenStats => {
    const own = mains.filter((entry) => entry.canteen === slug);
    const ranked = rankDishes(own);
    return {
      slug, servings: own.length, dishes: ranked.length,
      vegan: own.filter((entry) => entry.tags.includes("VG")).length,
      vegetarian: own.filter((entry) => entry.tags.includes("V") && !entry.tags.includes("VG")).length,
      servedOnce: ranked.filter((dish) => dish.days === 1).length,
      ranking: rankRows(ranked),
    };
  }).sort((a, b) => (b.ranking[0]?.days ?? 0) - (a.ranking[0]?.days ?? 0));

  return {
    year, days,
    dishes: unique(entries.map((entry) => `${entry.course}|${entry.key}`)).length,
    mains: mains.length,
    mainDishes: dishes.length,
    top: {
      name: best.name, dates: daysOf(best.entries),
      canteens: unique(best.entries.map((entry) => entry.canteen)),
      prices: unique(best.entries.flatMap((entry) => entry.studentPrice ?? [])).sort((a, b) => a - b),
      tiedWith: dishes.slice(1).filter((dish) => dish.days === best.days).map((dish) => dish.name),
    },
    runnerUp: {name: dishes[1]!.name, days: dishes[1]!.days},
    quiz: dishes.slice(0, 4).map(({name, days: count}) => ({name, days: count})),
    pizza: pizza && pizza.days > best.days ? {name: pizza.name, days: pizza.days} : null,
    canteens,
    genres: GENRES.map(({word, test}) => ({word, count: mains.filter((entry) => test.test(entry.name)).length}))
      .filter((genre) => genre.count > 0).sort((a, b) => b.count - a.count).slice(0, 5),
    loop: findLoop(all.filter((entry) => entry.course === "main"), slugs, prefix),
    fish: findFishDay(entries, mains),
    spelling: findSpelling(entries, typos),
    typos,
    season: findSeason(entries),
    once: {count: once.length, examples: pickOneOffs(once, dishes.map((dish) => dish.name), 6)},
    doener: doener.length ? {
      days: daysOf(doener).length, first: doener[0]!.date, last: doener[doener.length - 1]!.date,
      prices: doener.flatMap((entry) => entry.studentPrice ?? []).filter((price, i, list) => price !== list[i - 1]),
    } : null,
    prices: priceChanges(series, prefix),
    versus: priceVersus(series, year),
  };
}
