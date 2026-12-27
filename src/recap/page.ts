import {cardsOf} from "./cards";
import {count, esc, longDate, plural, shortDate} from "./format";
import type {YearStats} from "./stats";
import {defaultTrack, TRACKS} from "./tracks";

export interface SiteOptions {
  /** Absolute address of the start page, with a trailing slash */
  readonly url: string;
  /** Changes whenever CSS or JS change, so that phones never mix old and new files */
  readonly version: string;
}

const REPOSITORY = "https://github.com/derSoerrn95/rub-canteen-scraper";
const NOTE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18V5.5l11-2.3V15.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="6" cy="18" r="3.2" fill="currentColor"/><circle cx="17" cy="15.8" r="3.2" fill="currentColor"/><path class="slash" d="M3 3l18 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
const TONES = {tomato: "#c92c14"};
const ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#c92c14"/><circle cx="16" cy="16" r="11" fill="#fff"/><path d="M16 8a8 8 0 0 1 0 16z" fill="#e8641b"/><path d="M16 8a8 8 0 0 0 0 16z" fill="#ffc72c"/></svg>');

function head(title: string, description: string, address: string, base: string, {url, version}: SiteOptions): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; media-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="${TONES.tomato}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(address)}">
<meta property="og:image" content="${esc(url)}assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(address)}">
<link rel="icon" href="${ICON}">
<link rel="preload" href="${base}assets/fonts/anybody-400-900.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/recap.css?v=${version}">
`;
}

export function renderYear(stats: YearStats, previous: YearStats | null, options: SiteOptions, isNewest = false): string {
  const cards = cardsOf(stats, previous, isNewest);
  const title = `Mensa Reheated ${stats.year}`;
  const description = `The ${stats.year} menus of the canteens at Ruhr University Bochum as a swipeable year in review: dish of the year, repeats, prices and one-hit wonders.`;
  return `${head(title, description, `${options.url}${stats.year}/`, "../", options)}<script type="module" src="../assets/recap.js?v=${options.version}"></script>
</head>
<body class="story" data-year="${stats.year}">
<nav id="progress" aria-label="Choose a card">${cards.map((card, i) => `<button type="button" aria-label="${esc(`Card ${i + 1}: ${card.label}`)}"><i></i></button>`).join("")}</nav>
<main id="track" tabindex="0" aria-roledescription="carousel" aria-label="${esc(`${title}, ${cards.length} cards`)}">
${cards.map((card, i) => `<section id="${card.id}" class="${card.tone}" role="group" aria-roledescription="slide" aria-label="${esc(`${i + 1} of ${cards.length}: ${card.label}`)}"><div class="in${card.columns ? " columns" : ""}">
${card.html}
</div></section>`).join("\n")}
</main>
<div id="nav"><button type="button" id="back" disabled>Back</button><button type="button" id="play">Play</button><button type="button" id="next">Next</button><button type="button" id="music-button" popovertarget="music-menu" aria-label="Music">${NOTE}</button></div>
<div id="music-menu" popover><fieldset><legend>Music</legend>
${TRACKS.map(({id, title: name, artist, file, bpm, barsPerCard}) => `<label><input type="radio" name="track" value="${id}" data-src="../assets/music/${file}?v=${options.version}" data-bar="${240 / bpm}" data-bars="${barsPerCard}"${id === defaultTrack(stats.year).id ? " checked" : ""}><span><b>${esc(name)}</b><small>${esc(artist)}</small></span></label>`).join("\n")}
<label><input type="radio" name="track" value="off"><span><b>No music</b></span></label>
</fieldset></div>
<audio id="music" preload="none" loop></audio>
<p class="vh" id="live" role="status"></p>
</body>
</html>
`;
}

const BANDS = ["mustard", "beet", "white", "sea"];

/**
 * Must not name the dish of the year: guessing it is part of the recap.
 * `days` are all dates with a menu on record, in order, including those of the upcoming year.
 */
export function renderStart(years: readonly YearStats[], days: readonly string[], upcoming: number | null, options: SiteOptions): string {
  const cooking = days.filter((day) => day.startsWith(`${upcoming}-`)).length;
  const newest = [...years].sort((a, b) => b.year - a.year);
  const description = "What the canteens at Ruhr University Bochum served, year by year, and how often it came back.";
  return `${head("Mensa Reheated", description, options.url, "", options)}</head>
<body>
<div class="start">
<header><h1>Mensa Reheated</h1><p>${esc(description)}</p><p><b>${esc(plural(days.length, "day"))} of menus</b> on record since ${esc(`${longDate(days[0]!)} ${days[0]!.slice(0, 4)}`)}.</p></header>
<main><ol>
${newest.map((stats, i) => `<li class="${BANDS[i % BANDS.length]}"><a href="${stats.year}/"><span class="word">${stats.year}</span><span>${esc(`${plural(stats.days.length, "day")} of menus, ${count(stats.dishes)} dishes.`)}${stats.days[0]!.slice(5) > "01-31" ? ` ${esc(`Records begin on ${shortDate(stats.days[0]!)}.`)}` : ""}</span></a></li>`).join("\n")}
${upcoming ? `<li class="tomato soon"><div><span class="word">${upcoming}</span><span>${cooking ? `Still cooking, ${plural(cooking, "day")} of menus so far.` : "Still cooking."} Opens on 1 December.</span></div></li>` : ""}
</ol></main>
<footer>Unofficial and not affiliated with AKAFÖ. Built every day from the public menus. <a href="${REPOSITORY}">Code and data on GitHub</a></footer>
</div>
</body>
</html>
`;
}
