# RUB Mensa Scraper

Daily automation that mirrors the weekly menus of the three RUB cafeterias (Mensa, Q-West, Rote Beete) from the official AKAFÖ website into JSON snapshots kept in this repository.

Official AKAFÖ menu pages:
- Ruhr-Universität Bochum Mensa: https://www.akafoe.de/gastronomie/speiseplaene-der-mensen/ruhr-universitaet-bochum/
- Q-West: https://www.akafoe.de/gastronomie/speiseplaene-der-mensen/q-west/
- Rote Beete: https://www.akafoe.de/gastronomie/speiseplaene-der-mensen/rote-bete/

## Requirements
- [Bun](https://bun.sh/) ≥ 1.0 (includes TypeScript runtime and package manager)

Install dependencies once:
```bash
bun install
```

## Fetching Menus Locally
Run the scraper to grab the current data set:
```bash
bun run fetch:menus
```
The script scrapes akafoe.de, normalises meals, and writes two complementary outputs for each ISO week:
- `data/menus/<year>-W<week>.json` — grouped by canteen (`canteens` map).
- `data/menus/by-day/<year>-W<week>.json` — grouped by calendar day (`days` map).

Each entry contains meal categories, cleaned allergen lists, parsed price tiers, and the legend published on the source site (info, allergens, additives).

### Useful `jq` Snippets
Menu for today (all canteens) from a local checkout:
```bash
today=$(date +%F)
week=$(date +%G-W%V)
jq --arg day "$today" '.days[$day]' "data/menus/by-day/${week}.json"
```
or with `cat`
```bash
today=$(date +%F)
week=$(date +%G-W%V)
cat data/menus/by-day/${week}.json | jq --arg day "$today" '.days[$day]'
```
Menu for today pulled straight from the default branch on GitHub:
```bash
today=$(date +%F)
week=$(date +%G-W%V)
curl -s "https://raw.githubusercontent.com/derSoerrn95/rub-canteen-scraper/refs/heads/main/data/menus/by-day/${week}.json" \
  | jq --arg day "$today" '.days[$day]'
```
Menu for a specific canteen on a specific day:
```bash
curl -s "https://raw.githubusercontent.com/derSoerrn95/rub-canteen-scraper/refs/heads/main/data/menus/2025-W43.json" | jq '.canteens["main"].days["2025-10-20"]'
```

## CI Automation
A GitHub Action (`.github/workflows/fetch-menus.yml`) runs every morning, installs dependencies, executes the scraper, and commits any new or updated JSON snapshots back to the repository.

## Mensa Reheated
A year in review for the three canteens, in the style of a music app's yearly recap: https://dersoerrn95.github.io/rub-canteen-scraper/

It is built from `data/menus` alone and published by `.github/workflows/pages.yml` after every successful scrape. Each year gets its own page as soon as 1 December comes; until then the start page announces it. A card only appears if the data supports it, so a short year such as 2025 (records start on 20 October) tells a shorter story.

```bash
bun test
bun run build:site               # writes site/
bun run build:site --preview     # also builds the current year before December
python3 -m http.server -d site   # then open http://localhost:8000
```

- `src/recap/menus.ts` reads the weekly files and sorts out allergen codes, "sold out" notes and courses.
- `src/recap/stats.ts` computes the figures, `src/recap/cards.ts` turns them into cards.
- Dishes are matched by name, so a new side dish or spelling counts as a new dish.
- The fonts Anybody and Barlow are bundled under the SIL Open Font License.
- The newest recap asks whether its spelling winner will win again. The bet stays in the visitor's browser, and next year's spelling card settles it.
- Play starts music, and the ♫ menu switches between two CC0 tracks or silence: ["Funky Disco Beats"](https://opengameart.org/content/funky-disco-beats-to-boogiewoogie-to) by Fupi and ["Funked Up"](https://opengameart.org/content/funked-up) by Joth. Years take turns with the default track. Cards change on the beat, so a new track in `src/recap/tracks.ts` needs its exact tempo.
