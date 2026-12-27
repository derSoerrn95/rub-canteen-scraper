// Behaviour of a recap: swiping, tapping, playing with music, guessing, sharing. All content is already in the HTML.
const $ = (id) => document.getElementById(id);
const track = $("track");
const cards = [...track.children];
const last = cards.length - 1;
const progress = [...$("progress").children];
const themeColor = document.querySelector('meta[name="theme-color"]');
const touch = matchMedia("(pointer: coarse)");
const music = $("music");
/** Cards start to slide this much early (seconds), so that they land on the beat. */
const LEAD = 0.25;
const year = Number(document.body.dataset.year);
let current = 0;
let playing = false;
let guessed = false;
let timer;
let fading;
/** The chosen track, or null for silence */
let song = null;
/** Seconds per bar and bars per card. Cards change on the beat of the chosen track. */
let bar = 2;
let barsPerCard = 4;

// Storage can be blocked.
const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };

const go = (index) => track.scrollTo({left: cards[Math.max(0, Math.min(last, index))].offsetLeft});

/** Seconds until the music has played about `bars` more bars, rounded to a downbeat */
function untilDownbeat(bars) {
  if (music.paused) return bars * bar;
  const now = music.currentTime;
  return Math.max(bar / 2, Math.round(now / bar + bars) * bar - now - LEAD);
}

function arm(bars = barsPerCard) {
  clearTimeout(timer);
  // The guess waits for an answer.
  if (!playing || (cards[current].id === "guess" && !guessed)) return;
  timer = setTimeout(() => (current === last ? stop() : go(current + 1)), untilDownbeat(bars) * 1000);
}

function startMusic() {
  clearInterval(fading);
  if (!song) return;
  if (music.getAttribute("src") !== song) music.src = song;
  music.volume = 1;
  // Without sound (blocked, offline) the cards simply play in silence.
  music.play().then(() => playing && arm(), () => {});
}

function stopMusic() {
  clearInterval(fading);
  if (music.paused) return;
  // iPhones ignore the volume; there the music just ends after the fade.
  let level = 1;
  fading = setInterval(() => {
    level -= 0.1;
    if (level > 0) music.volume = level;
    else {
      clearInterval(fading);
      music.pause();
    }
  }, 60);
}

function setPlaying(value) {
  playing = value;
  $("play").textContent = playing ? "Pause" : "Play";
  document.body.classList.toggle("playing", playing);
  if (playing) return startMusic();
  clearTimeout(timer);
  stopMusic();
}
const stop = () => setPlaying(false);

function show(index) {
  current = index;
  cards.forEach((card, i) => card.classList.toggle("on", i === index));
  progress.forEach((button, i) => {
    button.classList.toggle("done", i < index);
    if (i === index) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  const card = cards[index];
  document.body.classList.toggle("dark", card.matches(".mustard, .white"));
  themeColor.content = getComputedStyle(card).backgroundColor;
  if (!index && document.activeElement === $("back")) $("next").focus();
  $("back").disabled = !index;
  $("next").textContent = index === last ? "Start again" : "Next";
  $("live").textContent = card.getAttribute("aria-label");
  arm();
}

const observer = new IntersectionObserver((changes) => {
  for (const change of changes) {
    const index = cards.indexOf(change.target);
    if (change.isIntersecting && index !== current) show(index);
  }
}, {root: track, threshold: 0.6});
show(0);
cards.forEach((card) => observer.observe(card));

// Links such as #loop open that card at once; only later moves are animated.
addEventListener("load", () => {
  const linked = cards.find((card) => `#${card.id}` === location.hash);
  if (linked) track.scrollLeft = linked.offsetLeft;
  setTimeout(() => track.classList.add("smooth"), 400);
});

// Moving by hand keeps the show running, as in any story. Only Pause stops it.
$("next").onclick = () => go(current === last ? 0 : current + 1);
$("back").onclick = () => go(current - 1);
$("play").onclick = () => {
  if (playing) return stop();
  if (current === 0 || current === last) music.currentTime = 0;
  setPlaying(true);
  if (current === last) go(0);
  else if (current === 0) go(1);
  else arm();
};
progress.forEach((button, i) => { button.onclick = () => go(i); });

// Music menu
const menu = $("music-menu");
const choices = [...menu.querySelectorAll("input")];

function choose(choice) {
  choice.checked = true;
  const {src, bar: seconds, bars} = choice.dataset;
  song = src ?? null;
  if (song) [bar, barsPerCard] = [Number(seconds), Number(bars)];
  document.body.style.setProperty("--hold", `${bar * barsPerCard}s`);
  $("music-button").classList.toggle("off", !song);
  $("music-button").setAttribute("aria-label", `Music: ${choice.parentNode.querySelector("b").textContent}`);
}

// Silence is remembered for all years, a track only for its own: every year has its own default.
const SILENCE = "mensa-music";
const PICKED = `mensa-music-${year}`;
const stored = recall(SILENCE) === "off" ? "off" : recall(PICKED);
choose(choices.find((choice) => choice.value === stored) ?? choices.find((choice) => choice.defaultChecked));
menu.addEventListener("change", (event) => {
  choose(event.target);
  remember(SILENCE, song ? "on" : "off");
  if (song) remember(PICKED, event.target.value);
  if (!song) stopMusic();
  else if (playing) startMusic();
});
// Browsers without popovers step through the choices instead.
if (!("popover" in HTMLElement.prototype)) {
  $("music-button").onclick = () => choices[(choices.findIndex((choice) => choice.checked) + 1) % choices.length].click();
}
let menuClosed = -Infinity;
menu.addEventListener("beforetoggle", (event) => { if (event.newState === "closed") menuClosed = performance.now(); });

// Headphones pulled out, a call coming in, or the phone put away
music.addEventListener("pause", () => { if (playing && song && music.paused) stop(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && playing) stop(); });

addEventListener("keydown", (event) => {
  const step = {ArrowRight: 1, ArrowLeft: -1}[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey || event.target.matches("textarea, input")) return;
  event.preventDefault();
  go(current + step);
});
// A finger on the card holds it
track.addEventListener("touchstart", () => clearTimeout(timer), {passive: true});
for (const end of ["touchend", "touchcancel"]) track.addEventListener(end, () => arm(), {passive: true});

// Like any story: tap the right side for the next card, the left third to go back.
track.addEventListener("click", (event) => {
  if (!touch.matches || event.target.closest("button, a, textarea, #options, #bets, #calendar") || String(getSelection())) return;
  // This tap only closed the music menu.
  if (performance.now() - menuClosed < 500) return;
  go(event.clientX < innerWidth / 3 ? current - 1 : current + 1);
});

// Guess
$("options").onclick = (event) => {
  const picked = event.target.closest("button");
  if (!picked || guessed) return;
  guessed = true;
  for (const option of $("options").children) {
    const win = "win" in option.dataset;
    option.disabled = true;
    option.querySelector("b").hidden = false;
    option.classList.toggle("win", win);
    option.classList.toggle("miss", option === picked && !win);
  }
  $("verdict").textContent = "win" in picked.dataset ? $("verdict").dataset.right : $("verdict").dataset.wrong;
  $("next").focus({preventScroll: true});
  // About 4.5 seconds to read the verdict, whatever the tempo
  arm(4.5 / bar);
};

// Bet on next year's spelling, answered on the spelling card of that recap
const bets = [...document.querySelectorAll("#bets button")];
function showBet(value, noted = true) {
  bets.forEach((button) => button.setAttribute("aria-pressed", String(button.value === value)));
  $("bet-note").textContent = noted ? $("bet-note").dataset.noted : $("bet-note").dataset.blocked;
}
bets.forEach((button) => { button.onclick = () => showBet(button.value, remember(`mensa-bet-${year + 1}`, button.value)); });
const placed = recall(`mensa-bet-${year + 1}`);
if (bets.length && placed) showBet(placed);

const result = $("bet-result");
const lastBet = recall(`mensa-bet-${year}`);
if (result && lastBet) {
  result.textContent = lastBet === result.dataset.again ? result.dataset.right : result.dataset.wrong;
  result.hidden = false;
}

// Calendar: point at or drag across the boxes
const caption = $("caption");
const captionText = caption.textContent;
const nameDay = (event) => {
  const box = document.elementFromPoint(event.clientX, event.clientY);
  caption.textContent = box?.dataset?.day ?? captionText;
};
$("calendar").onpointermove = nameDay;
$("calendar").onpointerdown = nameDay;
$("calendar").onpointerleave = (event) => { if (event.pointerType === "mouse") caption.textContent = captionText; };

// Top mains
const tabs = [...document.querySelectorAll("[data-list]")];
tabs.forEach((tab) => {
  tab.onclick = () => {
    tabs.forEach((other) => other.setAttribute("aria-pressed", String(other === tab)));
    document.querySelectorAll("[data-canteen]").forEach((list) => { list.hidden = list.dataset.canteen !== tab.dataset.list; });
  };
});

// Share sheet on phones, clipboard elsewhere
const share = $("share");
const canShare = touch.matches && typeof navigator.share === "function";
if (canShare) share.textContent = "Share";
share.onclick = async () => {
  const text = share.dataset.text;
  const url = location.href.split("#")[0];
  if (canShare) {
    try { await navigator.share({title: document.title, text, url}); } catch { /* closed without sharing */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    share.textContent = "Copied";
    setTimeout(() => { share.textContent = "Copy as text"; }, 2500);
  } catch {
    if ($("copytext")) return;
    const area = Object.assign(document.createElement("textarea"), {id: "copytext", readOnly: true, value: text});
    area.setAttribute("aria-label", "Summary text");
    share.parentNode.after(area);
    area.select();
  }
};
