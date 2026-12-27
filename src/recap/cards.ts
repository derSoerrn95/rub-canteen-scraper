import {DOENER, TRAY, plate, spear} from "./art";
import {
  WEEKDAYS, canteenName, capitalise, change, count, esc, euro, inSentence, list, longDate, monthName, numberWord, percent, plural, shortDate,
} from "./format";
import {GENRES, splitName, weekdayOf} from "./stats";
import {TRACKS} from "./tracks";
import type {CanteenStats, PriceMove, RankRow, YearStats} from "./stats";

export type Tone = "tomato" | "mustard" | "beet" | "sea" | "herb" | "white";

export interface Card {
  readonly id: string;
  readonly tone: Tone;
  readonly label: string;
  /** Content fills two columns where there is room */
  readonly columns?: boolean;
  readonly html: string;
}

type Maybe = Card | null;

/** Text for the page: escaped, and never broken inside "Q-West". */
const text = (value: string | number): string => esc(value).replace(/Q-West/g, '<span class="nb">Q-West</span>');
const p = (value: string, className = ""): string => `<p${className && ` class="${className}"`}>${text(value)}</p>`;
const note = (value: string): string => (value ? p(value, "note") : "");
const h2 = (value: string): string => `<h2>${text(value)}</h2>`;
const dish = (name: string): string => `<b lang="de">${text(name)}</b>`;
/** The dish without its sides, unless that leaves only "Pasta" */
const short = (name: string): string => {
  const [main] = splitName(name);
  return main.length < 8 ? name : main;
};
const sentences = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ");
const isPartial = (stats: YearStats): boolean => stats.days[0]!.slice(5) > "01-31";
const canteensOf = (stats: YearStats): string[] => ["main", "q-west", "rote-beete"].filter((slug) => stats.canteens.some((c) => c.slug === slug))
  .concat(stats.canteens.map((c) => c.slug).filter((slug) => !["main", "q-west", "rote-beete"].includes(slug)));

function cover(stats: YearStats): Card {
  const where = list(canteensOf(stats).map(inSentence));
  return {
    id: "cover", tone: "tomato", label: "Cover", columns: true,
    html: `<div><h1><span>Mensa</span><span>Reheated</span><span>${stats.year}</span></h1>
${p(isPartial(stats)
    ? `Lunch at ${where} from ${longDate(stats.days[0]!)}, the day these records begin, to the end of the year.`
    : `A year of lunch at ${where}, and how often it came back.`)}
<p class="hint">Swipe, or tap the right side</p></div><div>${TRAY}</div>`,
  };
}

function menu(stats: YearStats): Card {
  const missed = stats.dishes - stats.days.length;
  return {
    id: "menu", tone: "mustard", label: "The whole menu",
    html: `${h2(`${capitalise(numberWord(stats.canteens.length))} canteens cooked`)}<div class="big wide">${count(stats.dishes)}</div>${h2("different dishes")}
${p(sentences(
      `That includes sides, soups, pizzas and desserts, over ${count(stats.days.length)} serving days.`,
      missed > 0 && `Try a new dish on every one of those days and you would still have missed ${count(missed)}.`))}
${note("Rote Bete’s buffet counts as a single dish here.")}`,
  };
}

function guess(stats: YearStats): Card {
  const names = stats.quiz.map((option) => short(option.name));
  const labels = new Set(names).size === names.length ? names : stats.quiz.map((option) => option.name);
  const best = stats.quiz[0]!;
  // A fixed shuffle: the winner must not always be on top, nor move between builds.
  const order = stats.quiz.map((_, i) => i).sort((a, b) => ((a + stats.year) * 7) % 5 - ((b + stats.year) * 7) % 5);
  const where = stats.top.canteens.length === 1 ? `You have clearly eaten at ${inSentence(stats.top.canteens[0]!)}.` : "You clearly eat here a lot.";
  return {
    id: "guess", tone: "beet", label: "Your guess", columns: true,
    html: `<div>${h2("Which main dish came back most often?")}
<p id="verdict" role="status" data-right="${esc(`Right. ${where}`)}" data-wrong="${esc(`Close, but no. It was ${short(best.name)}.`)}">Pick one.</p>
${note(sentences(
      "Pizza, pasta and the everyday counters sit this one out.",
      stats.pizza && `They would win easily: ${stats.pizza.name.replace(/"/g, "")} was on for ${stats.pizza.days} days.`))}</div>
<div id="options">${order.map((i) => {
      const option = stats.quiz[i]!;
      return `<button type="button"${option.days === best.days ? " data-win" : ""}><span lang="de">${text(labels[i]!)}</span><b hidden>${plural(option.days, "day")}</b></button>`;
    }).join("")}</div>`,
  };
}

function calendar(stats: YearStats): string {
  const served = new Set(stats.days);
  const hits = new Set(stats.top.dates);
  const cells: string[] = [];
  const first = Number(stats.days[0]!.slice(5, 7)) - 1;
  let column = 1;
  let started = false;
  for (let month = first; month < 12; month++) {
    const length = new Date(Date.UTC(stats.year, month + 1, 0)).getUTCDate();
    let labelled = false;
    for (let day = 1; day <= length; day++) {
      const date = `${stats.year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const weekday = weekdayOf(date);
      if (weekday === 0 && started) column++;
      if (weekday > 4) continue;
      started = true;
      if (!labelled && (day === 1 || weekday === 0)) {
        labelled = true;
        cells.push(`<span style="grid-column:${column}/span 4">${monthName(month).slice(0, 3)}</span>`);
      }
      const state = hits.has(date) ? "hit" : served.has(date) ? "" : "none";
      const says = state === "hit" ? short(stats.top.name) : state ? "no menu" : "something else";
      cells.push(`<i${state && ` class="${state}"`} data-day="${esc(`${shortDate(date)}: ${says}`)}" style="grid-area:${weekday + 1}/${column}"></i>`);
    }
  }
  return `<div id="calendar" role="img" style="--weeks:${column}" aria-label="${esc(`${short(stats.top.name)} was served on ${list(stats.top.dates.map(shortDate))}`)}">${cells.join("")}</div>
<p class="note" id="caption">${text(`Every box is a weekday, Monday on top. Yellow is ${short(stats.top.name)}.`)}</p>`;
}

function top({top: best, year, ...rest}: YearStats): Card {
  const stats = {top: best, year, ...rest};
  const [name, sides] = splitName(best.name);
  const longest = Math.max(...name.split(/[ -]/).map((word) => word.length));
  const lines = name.length > 16 ? 2 : 1;
  const [low, high] = [best.prices[0], best.prices[best.prices.length - 1]];
  const price = low === undefined ? "" : low === high ? `, at ${euro(low)} for students every time` : `, for ${euro(low)} to ${euro(high!)}`;
  return {
    id: "top", tone: "tomato", label: "Dish of the year",
    html: `<p>The dish of the year</p><h2 class="word" lang="de" style="font-size:min(${Math.min(14, 150 / longest).toFixed(1)}cqi,${24 / lines}dvh)">${text(name)}</h2>
<p>${sides ? `<span lang="de">${text(capitalise(sides))}</span>. ` : ""}${text(sentences(
      `${capitalise(list(best.canteens.map(inSentence)))} served it on ${plural(best.dates.length, "day")}${price}.`,
      best.tiedWith.length > 0 && `It shares the crown with ${list(best.tiedWith.map(short))}.`))}</p>
${calendar(stats)}`,
  };
}

function rankList(rows: readonly RankRow[]): string {
  return rows.map(({rank, names, days}) => {
    const shown = names.slice(0, 5).map(short);
    const rest = names.length - shown.length;
    const [title, sub] = names.length === 1
      ? splitName(names[0]!)
      : [`${count(names.length)} dishes tie`, shown.join(", ") + (rest ? ` and ${count(rest)} more` : "")];
    return `<li><span class="word">${rank}</span><span>${names.length === 1 ? dish(title) : `<b>${text(title)}</b>`}<small lang="de">${text(sub)}</small></span><span class="n">${count(days)}<small>${days === 1 ? "day" : "days"}</small></span></li>`;
  }).join("");
}

function charts(stats: YearStats): Card {
  return {
    id: "charts", tone: "white", label: "Top mains",
    html: `${h2("The top mains, canteen by canteen")}
<div class="tabs" role="group" aria-label="Canteen">${stats.canteens.map(({slug}, i) => `<button type="button" data-list="${esc(slug)}" aria-pressed="${i === 0}">${text(canteenName(slug))}</button>`).join("")}</div>
${stats.canteens.map(({slug, ranking}, i) => `<ol class="rank" data-canteen="${esc(slug)}"${i ? " hidden" : ""}>${rankList(ranking)}</ol>`).join("")}`,
  };
}

function genre(stats: YearStats): Maybe {
  const best = stats.genres[0];
  if (!best || stats.genres.length < 3) return null;
  const widths = [18, 14, 11.5, 10, 8.6];
  const heights = [9, 7.2, 5.8, 5, 4.6];
  const glossary = stats.genres.flatMap(({word}) => GENRES.find((entry) => entry.word === word)?.gloss ?? []);
  return {
    id: "genre", tone: "mustard", label: "Top genres", columns: true,
    html: `<div>${h2(`The sound of ${stats.year} was ${best.word === "Curry" ? "curry" : best.word}`)}
${p(`How many of the ${count(stats.mains)} main-dish listings had these words in the name.`)}${note(glossary.join(" "))}</div>
<div class="bars">${stats.genres.map(({word, count: n}, i) => `<div><span class="word" lang="de" style="font-size:min(${widths[i]}cqi,${heights[i]}dvh)">${text(word)}</span><span class="n">${count(n)}</span><i style="width:${((100 * n) / best.count).toFixed(1)}%"></i></div>`).join("")}</div>`,
  };
}

function loop({loop: cycle}: YearStats): Maybe {
  if (!cycle) return null;
  const {weeks, shares, canteen, others} = cycle;
  const max = Math.max(...shares);
  const main = Math.round(shares[weeks - 1]!);
  return {
    id: "loop", tone: "beet", label: "On repeat", columns: true,
    html: `<div>${h2(`On repeat, every ${numberWord(weeks)} weeks`)}
${p(`On average, ${main}% of a week’s main dishes at ${inSentence(canteen)} had also been on the menu exactly ${numberWord(weeks)} weeks before.`)}
${others.length ? note(`${capitalise(list(others.map((other) => `${inSentence(other.canteen)} (${Math.round(other.share)}%)`)))} ${others.length > 1 ? "run" : "runs"} on the same rhythm, just less strictly.`) : ""}</div>
<div><div class="weeks" role="img" aria-label="${esc(shares.map((share, i) => `${plural(i + 1, "week")} earlier: ${Math.round(share)}%`).join(", "))}">${shares.map((share, i) =>
      `<div${(i + 1) % weeks === 0 && share >= 0.4 * max ? ' class="hot"' : ""}><b>${Math.round(share)}%</b><i style="height:${((72 * share) / max).toFixed(1)}%"></i><span>${i + 1}</span></div>`).join("")}</div>
${note(`Share of a week’s ${canteenName(canteen)} mains that were also served that many weeks earlier.`)}</div>`,
  };
}

function fish({fish: stats, canteens}: YearStats): Maybe {
  if (!stats) return null;
  const own = stats.weekdays.reduce((sum, n) => sum + n, 0);
  const most = stats.weekdays[stats.weekday]!;
  const day = WEEKDAYS[stats.weekday]!;
  const where = inSentence(stats.canteen);
  return {
    id: "fish", tone: "sea", label: `Fish ${day}`,
    html: `${h2(own === most ? `At ${where}, fish means ${day}` : `At ${where}, fish is mostly a ${day} thing`)}
${p(sentences(
      own === most ? `All ${count(own)} fish mains at ${where} landed on a ${day}.` : `${count(most)} of ${count(own)} fish mains at ${where} landed on a ${day}.`,
      stats.all > own && `Across the ${numberWord(canteens.length)} canteens it was ${count(stats.allOnWeekday)} of ${count(stats.all)}.`,
      stats.tunaPizza && "Tuna pizza isn’t counted."))}
<div class="plates" role="img" aria-label="${esc(`Fish mains by weekday: ${stats.weekdays.map((n, i) => `${WEEKDAYS[i]} ${n}`).join(", ")}`)}">${stats.weekdays.map((n, i) =>
      `<div${i === stats.weekday ? ' class="most"' : ""}>${plate(i === stats.weekday)}<span class="word">${n}</span>${WEEKDAYS[i]!.slice(0, 3)}</div>`).join("")}</div>`,
  };
}

function typos({typos: found}: YearStats): Maybe {
  if (found.length < 3) return null;
  // A long list shows its top three large and the rest as text.
  const shown = found.slice(0, found.length > 5 ? 3 : 5);
  const rest = found.slice(shown.length).map(({word}) => word);
  const listed = rest.length > 16 ? [...rest.slice(0, 15), `${count(rest.length - 15)} more`] : rest;
  const potatoes = found.filter(({correct}) => /kartoffel/i.test(correct)).length;
  return {
    id: "typos", tone: "mustard", label: "Typos",
    html: `${h2("Proofreading was not on the menu")}
<div class="spellings typos">${shown.map(({word, correct, count: n}) =>
      `<div><span class="word" style="font-size:min(${Math.min(9, 130 / word.length).toFixed(1)}cqi,7dvh);font-stretch:85%">${text(word)}</span><span class="n">${text(`for ${correct}${n > 1 ? `, ${count(n)} times` : ""}`)}</span></div>`).join("")}</div>
${p(sentences(
      `${capitalise(numberWord(found.length))} words went out with a letter too many or too few.`,
      potatoes > 1 && `${capitalise(numberWord(potatoes))} of them are about the Kartoffel, the potato.`))}
${note(sentences(
      listed.length > 0 && `Also on the menus: ${list(listed)}.`,
      rest.includes("Linencurry") && "The Linencurry was made of lentils (Linsen), not linen."))}`,
  };
}

function spelling({year, spelling: race}: YearStats, previous: YearStats | null): Maybe {
  if (!race) return null;
  const {word: winner, spellings} = race;
  const before = previous?.spelling?.word;
  const again = before === winner;
  const isDip = winner === "tzatziki";
  const max = spellings[0]![1];
  const ways = capitalise(numberWord(spellings.length));
  const title = !isDip ? `${ways} ways to write ${winner}`
    : again ? "Still nobody agrees how to spell tzatziki" : "Nobody could agree how to spell tzatziki";
  return {
    id: "spelling", tone: "white", label: capitalise(winner),
    html: `${h2(title)}
<div class="spellings">${spellings.slice(0, 5).map(([word, n]) => {
      const size = n / max;
      return `<div><span class="word" style="font-size:min(${((5.5 + 7.1 * size) * Math.min(1, 8 / word.length)).toFixed(1)}cqi,${(4.2 + 7.4 * size).toFixed(1)}dvh);font-stretch:${60 + Math.round(65 * size)}%">${text(word)}</span><span class="n">${n === 1 ? "once" : `${count(n)} times`}</span></div>`;
    }).join("")}</div>
${p(sentences(
      `${ways} spellings for one ${isDip ? "dip" : "word"} across the year’s menus.`,
      again && `It won in ${year - 1}, too.`,
      before && !again && `In ${year - 1}, the winner was ${before}.`,
      isDip && !race.zaziki && "“Zaziki”, common elsewhere in Germany, never appeared."))}
${before ? `<p id="bet-result" data-again="${again ? "yes" : "no"}" data-right="You bet on exactly that." data-wrong="${esc(again ? "You bet on a new winner. Not this time." : `You bet on ${before}. Not this time.`)}" hidden></p>` : ""}`,
  };
}

/** Only for the newest recap: later ones already know the answer. recap.js keeps the bet for next year’s spelling card. */
function bet({year, spelling: race}: YearStats): Maybe {
  if (!race) return null;
  return {
    id: "bet", tone: "tomato", label: "Your bet", columns: true,
    html: `<div>${h2(`Will ${race.word} win again in ${year + 1}?`)}
${p(sentences(
      `${capitalise(numberWord(race.spellings.length))} spellings are hard to beat.`,
      race.rival && `The closest rival, ${race.rival.word}, managed ${numberWord(race.rival.spellings.length)}.`))}
<p id="bet-note" role="status" data-noted="${esc(`Noted in this browser. The ${year + 1} recap opens on 1 December.`)}" data-blocked="Good choice, but this browser won’t let the page remember it.">Place your bet.</p></div>
<div id="bets"><button type="button" value="yes" aria-pressed="false">Yes, some things never change</button><button type="button" value="no" aria-pressed="false">No, a new word takes over</button></div>`,
  };
}

const SEASON_TONES: Record<string, Tone> = {Ente: "beet", Hirsch: "beet", Erdbeere: "tomato"};

function season({season: stats, days}: YearStats): Maybe {
  if (!stats) return null;
  const total = stats.months.reduce((sum, n) => sum + n, 0);
  const max = stats.months[stats.peak]!;
  const month = monthName(stats.peak);
  const first = Number(days[0]!.slice(5, 7)) - 1;
  const spargel = stats.ingredient === "Spargel";
  const buffet = stats.inBuffet && "Rote Bete’s buffet";
  const skipped = [spargel && "chicken fricassee with a bit of asparagus", buffet].filter((item): item is string => Boolean(item));
  return {
    id: "season", tone: SEASON_TONES[stats.ingredient] ?? "herb", label: "Seasonal hit", columns: true,
    html: `<div>${h2(`${month} belonged to ${stats.ingredient}`)}
${p(max === total ? `All ${count(total)} of the year’s ${stats.english} dishes came in ${month}.` : `${count(max)} of the year’s ${count(total)} ${stats.english} dishes came in ${month}.`)}
${note(sentences(
      spargel && stats.last.date.slice(5) > "06-24" && `The season traditionally ends on 24 June. The last one came on ${longDate(stats.last.date)}: ${stats.last.name}.`,
      skipped.length > 0 && `Not counted: ${list(skipped)}.`))}</div>
<div class="months" style="--months:${12 - first}" role="img" aria-label="${esc(stats.months.map((n, i) => `${monthName(i)} ${n}`).slice(first).join(", "))}">${stats.months.slice(first).map((n, i) => {
      const height = Number(((74 * n) / max).toFixed(1));
      const bar = spargel ? spear(n, height) : `<i style="height:${height}%"></i>`;
      const name = monthName(first + i);
      return `<div>${n ? `<b>${n}</b>${bar}` : ""}<span>${first > 5 ? name.slice(0, 3) : name.charAt(0)}</span></div>`;
    }).join("")}</div>`,
  };
}

function once({once: stats, mainDishes}: YearStats): Maybe {
  if (stats.count < 10 || stats.examples.length < 3) return null;
  return {
    id: "once", tone: "tomato", label: "One-hit wonders", columns: true,
    html: `<div><div class="big">${count(stats.count)}</div>${h2("one-hit wonders")}
${p(`That is ${percent(stats.count, mainDishes)}% of the year’s ${count(mainDishes)} main dishes: on the menu once, then gone.`)}
${note("Dishes are matched by name, so some are old favourites with a new side or a typo. The ones shown here had no lookalike all year.")}</div>
<ul class="once">${stats.examples.map(({name, date}) => `<li>${dish(name)}<span>${shortDate(date)}</span></li>`).join("")}</ul>`,
  };
}

interface Character {
  readonly title: string;
  readonly line: string;
}

function characters(canteens: readonly CanteenStats[]): Map<string, Character> {
  const found = new Map<string, Character>();
  const average = (canteen: CanteenStats): number => canteen.servings / canteen.dishes;
  for (const canteen of canteens) {
    const rest = canteen.servings - canteen.vegan;
    if (canteen.vegan / canteen.servings < 0.9) continue;
    found.set(canteen.slug, {
      title: "The committed vegan",
      line: rest === 0 ? `All ${count(canteen.servings)} mains were labelled vegan.` : sentences(
        `${count(canteen.vegan)} of ${count(canteen.servings)} mains were labelled vegan.`,
        rest === canteen.vegetarian && (rest === 1 ? "The other one was vegetarian." : "The others were vegetarian.")),
    });
  }
  const others = canteens.filter((canteen) => !found.has(canteen.slug)).sort((a, b) => average(b) - average(a));
  others.forEach((canteen, i) => {
    const times = average(canteen);
    if (i === 0 && others.length > 1) {
      found.set(canteen.slug, {
        title: "The creature of habit",
        line: `Only ${count(canteen.dishes)} different mains, each served ${times.toFixed(1)} times on average. You know what you like.`,
      });
    } else {
      const often = canteen.servedOnce / canteen.dishes > 0.7 ? "Most of them showed up once" : `Each one showed up about ${times < 2.5 ? "twice" : `${Math.round(times)} times`}`;
      found.set(canteen.slug, {title: "The explorer", line: `${count(canteen.dishes)} different mains. ${often}, then made room for the next.`});
    }
  });
  return found;
}

const BANDS: Record<string, Tone> = {main: "tomato", "q-west": "mustard", "rote-beete": "beet"};

function who(stats: YearStats): Maybe {
  if (stats.canteens.length < 2) return null;
  const found = characters(stats.canteens);
  return {
    id: "who", tone: "white", label: "Canteen characters",
    html: `${h2("Which canteen are you?")}<div class="bands">${canteensOf(stats).map((slug) => {
      const {title, line} = found.get(slug)!;
      return `<div class="${BANDS[slug] ?? "sea"}"><span class="canteen">${text(canteenName(slug))}</span><span class="word">${text(title)}</span>${p(line)}</div>`;
    }).join("")}</div>`,
  };
}

function doener({doener: stats}: YearStats, previous: YearStats | null): Maybe {
  if (!stats || !stats.prices.length) return null;
  const [first, last] = [stats.prices[0]!, stats.prices[stats.prices.length - 1]!];
  const steady = stats.prices.length === 1;
  const before = previous?.doener?.prices ?? [];
  const title = steady ? "The Döner never flinched" : last > first ? "Even the Döner went up" : last < first ? "The Döner got cheaper" : "The Döner had a wobble";
  return {
    id: "doener", tone: "mustard", label: "Döner", columns: true,
    html: `<div>${h2(title)}<div class="big price">${euro(last)}</div>
${p(steady
      ? sentences(`The student price at the RUB Mensa on all ${count(stats.days)} days it was served, from ${longDate(stats.first)} to ${longDate(stats.last)}.`,
        before.length === 1 && before[0] === last && `Just like in ${previous!.year}.`)
      : `What students paid at the RUB Mensa on ${longDate(stats.last)}. On ${longDate(stats.first)} it was ${euro(first)}.`)}
${steady ? note(`One every time would have cost you ${euro(stats.days * last)}.`) : ""}</div><div>${DOENER}</div>`,
  };
}

function moveList(moves: readonly PriceMove[]): string {
  return `<ul class="moves">${moves.map(({name, canteen, from, to}) =>
    `<li>${dish(short(name))}<small>${euro(from)} to ${euro(to)}, ${text(canteenName(canteen))}</small><span class="n ${to > from ? "up" : "down"}"><span>${change(from, to).charAt(0)}</span>${change(from, to).slice(1)}</span></li>`).join("")}</ul>`;
}

function prices({prices: stats, year}: YearStats): Maybe {
  const {up, down, returning} = stats;
  if (up.length + down.length < 3) return null;
  const got = (n: number, how: string, noun: boolean): string => `${n ? count(n) : "none"}${noun ? (n === 1 ? " dish" : " dishes") : ""} got ${how}`;
  return {
    id: "prices", tone: "white", label: "Price changes", columns: true,
    html: `<div><h2>${up.length ? `${got(up.length, "dearer", true)},<br>${got(down.length, "cheaper", false)}` : `${got(down.length, "cheaper", true)},<br>none got dearer`}</h2>
${p(`${count(returning)} dishes, sides and desserts were on the menu on more than one day. The other ${count(returning - up.length - down.length)} ended ${year} at the price they started with.`)}
${note("Student prices, first against last listing of the year. Obvious typos and counters priced by the day are left out.")}</div>
<div>${up.length ? `<h3>Went up most</h3>${moveList(up.slice(0, down.length ? 4 : 6))}` : ""}${down.length ? `<h3>Went down most</h3>${moveList(down.slice(0, up.length ? 3 : 6))}` : ""}</div>`,
  };
}

function versus({versus: stats, year}: YearStats): Maybe {
  if (!stats) return null;
  const {up, down, same, shared, basketFrom, basketTo} = stats;
  const mostlyUp = up.length > same;
  const biggest = [...up, ...down].sort((a, b) => Math.abs(b.to / b.from - 1) - Math.abs(a.to / a.from - 1)).slice(0, 5);
  const rest = mostlyUp
    ? `${count(same)} cost the same, ${count(down.length)} cost less.`
    : `${count(up.length)} cost more, ${count(down.length)} ${down.length === 1 ? "costs" : "cost"} less.`;
  const basket = Math.abs(basketTo - basketFrom) < 0.005
    ? `One of each still came to ${euro(basketTo)}.`
    : `One of each came to ${euro(basketTo)}, ${basketTo > basketFrom ? "up" : "down"} from ${euro(basketFrom)} (${change(basketFrom, basketTo)}).`;
  return {
    id: "versus", tone: "beet", label: `Prices against ${stats.year}`, columns: true,
    html: `<div><div class="big">${percent(mostlyUp ? up.length : same, shared)}%</div>${h2(mostlyUp ? `of dishes cost more than in ${stats.year}` : `of dishes cost the same as in ${stats.year}`)}
${p(`${count(shared)} dishes were on the menu in both years. ${rest} ${basket}`)}
${note(`Last price in ${year} against the usual price in ${stats.year}, for students.`)}</div>
<div>${biggest.length ? `<h3>The biggest changes</h3>${moveList(biggest)}` : ""}</div>`,
  };
}

function summary(stats: YearStats): Card {
  const {top: best, loop: cycle, fish: fishDay, doener: kebab, prices: moves} = stats;
  const facts: [string, string, string][] = [
    ["Dish of the year", short(best.name), `${plural(best.dates.length, "day")} at ${list(best.canteens.map(canteenName))}`],
  ];
  const genreBest = stats.genres[0];
  if (genreBest) facts.push(["Top genre", genreBest.word, `in ${count(genreBest.count)} main listings`]);
  if (cycle) facts.push(["Menu loop", `${cycle.weeks} weeks`, `${Math.round(cycle.shares[cycle.weeks - 1]!)}% of ${canteenName(cycle.canteen)} returns`]);
  if (fishDay) facts.push(["Fish day", WEEKDAYS[fishDay.weekday]!, `${count(fishDay.allOnWeekday)} of ${count(fishDay.all)} fish mains`]);
  if (kebab?.prices.length) {
    facts.push(["Döner", euro(kebab.prices[kebab.prices.length - 1]!), kebab.prices.length === 1 ? `all ${count(kebab.days)} days` : `was ${euro(kebab.prices[0]!)}`]);
  }
  if (moves.up.length + moves.down.length > 2) facts.push(["Prices", `${count(moves.up.length)} up`, `and ${count(moves.down.length)} down`]);
  facts.push(["Different dishes", count(stats.dishes), `on ${count(stats.days.length)} serving days`]);
  facts.push(["One-hit wonders", count(stats.once.count), `of ${count(stats.mainDishes)} mains`]);
  if (facts.length % 2) facts.splice(1, 0, ["Runner-up", short(stats.runnerUp.name), plural(stats.runnerUp.days, "day")]);
  const share = [`Mensa Reheated ${stats.year}`, ...facts.map(([label, value, detail]) => `${label}: ${value} (${detail})`)].join("\n");
  return {
    id: "summary", tone: "mustard", label: "Summary", columns: true,
    html: `<div>${h2(`Mensa Reheated ${stats.year}`)}
<div class="actions"><button type="button" id="share" data-text="${esc(share)}">Copy as text</button><a class="button" href="../">All years</a></div>
${note(`Unofficial. Built from the public AKAFÖ menus, ${shortDate(stats.days[0]!)} to ${shortDate(stats.days[stats.days.length - 1]!)}. Music by ${list(TRACKS.map((track) => track.artist))}.`)}</div>
<dl>${facts.map(([label, value, detail]) => `<div><dt>${text(label)}</dt><dd>${text(value)}<small>${text(detail)}</small></dd></div>`).join("")}</dl>`,
  };
}

/** The cards of one year. Those the data cannot support are left out. */
export function cardsOf(stats: YearStats, previous: YearStats | null, isNewest = false): Card[] {
  return [
    cover(stats), menu(stats), guess(stats), top(stats), charts(stats), genre(stats), loop(stats), fish(stats), spelling(stats, previous), typos(stats),
    isNewest ? bet(stats) : null, season(stats), once(stats), who(stats), doener(stats, previous), prices(stats), versus(stats), summary(stats),
  ].filter((card): card is Card => card !== null);
}
