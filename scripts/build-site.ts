#!/usr/bin/env bun

import {createHash} from "crypto";
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "fs";
import {join, resolve} from "path";
import {loadEntries} from "../src/recap/menus";
import {renderStart, renderYear} from "../src/recap/page";
import {isReleased, upcomingYear} from "../src/recap/release";
import {computeYear} from "../src/recap/stats";
import type {YearStats} from "../src/recap/stats";
import {TRACKS} from "../src/recap/tracks";

const ROOT = resolve(import.meta.dir, "..");
const ASSETS = join(ROOT, "src/recap/assets");
const OUTPUT = join(ROOT, "site");
const SITE_URL = (process.env.SITE_URL ?? "https://dersoerrn95.github.io/rub-canteen-scraper").replace(/\/*$/, "/");

// --preview also builds a year that has not been released yet
const preview = process.argv.includes("--preview");
const today = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Berlin"}).format(new Date());

const entries = loadEntries(join(ROOT, "data/menus"));
const days = [...new Set(entries.map((entry) => entry.date))].sort();
const years = [...new Set(days.map((day) => Number(day.slice(0, 4))))];
const stats = new Map<number, YearStats>();
for (const year of years) {
  const result = computeYear(entries, year);
  if (result) stats.set(year, result);
}
const released = [...stats.values()].filter(({year}) => preview || isReleased(year, today));
if (!released.length) throw new Error("No year has enough data for a recap.");

const hash = createHash("sha256")
  .update(readFileSync(join(ASSETS, "recap.css"))).update(readFileSync(join(ASSETS, "recap.js")));
for (const {file} of TRACKS) hash.update(readFileSync(join(ASSETS, "music", file)));
const version = hash.digest("hex").slice(0, 10);
const options = {url: SITE_URL, version};

rmSync(OUTPUT, {recursive: true, force: true});
mkdirSync(OUTPUT, {recursive: true});
cpSync(ASSETS, join(OUTPUT, "assets"), {recursive: true});
for (const year of released) {
  mkdirSync(join(OUTPUT, String(year.year)));
  writeFileSync(join(OUTPUT, String(year.year), "index.html"), renderYear(year, stats.get(year.year - 1) ?? null, options, year === released[released.length - 1]));
  console.log(`Built ${year.year}: ${year.days.length} serving days, dish of the year: ${year.top.name} (${year.top.dates.length} days)`);
}
writeFileSync(join(OUTPUT, "index.html"), renderStart(released, days, preview ? null : upcomingYear(today), options));
