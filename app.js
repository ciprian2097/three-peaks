import * as G from "./engine.js";
import { PER_CHAPTER, PLACES, chapterAt, chapterOf, levelAt } from "./levels.js";
import { sceneSvg, stripSvg } from "./scene.js";
import { audio, play as sound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const KEY = "three-peaks";
const RANKS = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"];
const SUIT_NAMES = [["pică", "spades"], ["cupă", "hearts"], ["caro", "diamonds"], ["treflă", "clubs"]];
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

// ---------- saved progress ----------
// Every deal keeps its own unfinished game, so switching levels never loses anything.
// games: { "<level index>" | "free": { seed, moves } }, records: { "<level index>": { draws, streak, score, goal } }
const EMPTY = () => ({ last: "-1", games: {}, records: {}, wins: 0, freeWins: 0, helps: 0, streak: 0 });
const store = { ...EMPTY(), lang: "ro", sound: true };
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (isObject(old)) {
    if ("moves" in old) {
      // Saves from the first version held a single game.
      const id = old.at === -1 ? "free" : String(old.at);
      Object.assign(store, { last: id, records: old.records, freeWins: old.randomWins, lang: old.lang });
      store.wins = Object.keys(old.records || {}).length + (old.randomWins || 0);
      if (old.moves?.length) store.games = { [id]: { seed: old.seed, moves: old.moves } };
    } else Object.assign(store, old);
  }
} catch {
  /* private mode or damaged save: start fresh */
}
if (!isObject(store.games)) store.games = {};
if (!isObject(store.records)) store.records = {};
if (store.lang !== "en") store.lang = "ro";
for (const k of ["wins", "freeWins", "helps", "streak"]) if (!Number.isFinite(store[k])) store[k] = 0;
audio.on = store.sound !== false;

const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable: the game still works */
  }
};

// ---------- texts ----------
const t = (ro, en) => (store.lang === "en" ? en : ro);
const say = (text) => ($("say").textContent = text);
const plural = (n, one, few, many) => `${n} ${n === 1 ? one : n === 0 || (n % 100 > 0 && n % 100 < 20) ? few : many}`;
const drawsText = (n) => t(plural(n, "tragere", "trageri", "de trageri"), n === 1 ? "1 draw" : `${n} draws`);
const isLevel = (k) => /^\d{1,6}$/.test(k);
const nameOf = (k) => (isLevel(k) ? t(`Nivelul ${+k + 1}`, `Level ${+k + 1}`) : t("Partidă liberă", "Free deal"));
/** The first 30 levels have their own names; later ones carry the name of the place. */
const placeOf = (k) => (levelAt(+k).ro ? t(levelAt(+k).ro, levelAt(+k).en) : chapterAt(chapterOf(k))[store.lang][0]);
const goalText = (l) =>
  l.goal === "s"
    ? t(`Serie de minimum\u00a0${l.value}`, `Streak of ${l.value}+`)
    : t(`Cel mult ${drawsText(l.value)}`, `At most ${drawsText(l.value)}`);
const spoken = (card) => `${RANKS[card % 13]} ${t("de", "of")} ${t(...SUIT_NAMES[(card / 13) | 0])}`;

// ---------- current deal ----------
let id, seed, moves, deal, state;
let busy = false; // true while the winning animation plays
const level = () => (isLevel(id) ? levelAt(+id) : null);
const chapter = () => (level() ? chapterAt(level().chapter) : PLACES[seed % PLACES.length]);
const goalMet = (l) => !state.helps && (l.goal === "s" ? state.best >= l.value : state.drawn <= l.value);
const inProgress = (k) => Array.isArray(store.games[k]?.moves) && store.games[k].moves.length > 0 && (k !== "free" || store.games[k].seed > 0);
const doneCount = () => Object.keys(store.records).length;

/** The first level after the furthest one cleared. */
const reached = () => Math.max(-1, ...Object.keys(store.records).filter(isLevel).map(Number)) + 1;

/** What the main button on the home screen starts. */
function target() {
  if (inProgress(store.last)) return store.last;
  let i = isLevel(store.last) ? +store.last : reached();
  while (store.records[i]) i++;
  return String(i);
}

function open(next, { fresh = false } = {}) {
  id = String(next);
  let kept = !fresh && inProgress(id) ? store.games[id] : null;
  if (id === "free") seed = kept?.seed ?? G.randomSeed();
  else {
    seed = level().seed;
    if (kept && kept.seed && kept.seed !== seed) kept = null;
  }
  startDeal(kept?.moves ?? []);
}

function startDeal(from) {
  deal = G.dealFrom(seed);
  state = G.replay(deal, from);
  moves = state ? from : [];
  state ??= G.replay(deal, []);
  busy = false;
  keep();
  show("game");
  render({ dealing: !moves.length });
  say(moves.length
    ? t("Continui de unde ai rămas.", "Picking up where you left off.")
    : level() ? chapter()[store.lang][2] : t("Partidă verificată: se poate câștiga.", "Checked deal: it can be won."));
}

function keep() {
  store.last = id;
  if (state.left && moves.length) store.games[id] = { seed, moves };
  else delete store.games[id];
  save();
}

function apply(next) {
  const before = state;
  moves = next;
  state = G.replay(deal, moves);
  keep();
  render({ before });
}

// ---------- screens ----------
let view = "home";
function show(next) {
  if (next !== view && view === "home") history.pushState({ inside: true }, "");
  view = next;
  for (const v of ["home", "levels", "game"]) $(v).hidden = v !== next;
  document.documentElement.lang = store.lang;
  const c = next === "game" ? chapter() : PLACES[3];
  $("scene").innerHTML = sceneSvg(c, next === "home" ? 130 : 0);
  $("scene").style.background = `linear-gradient(${c.sky[0]}, ${c.sky[1]} 58%)`;
  const top = next === "levels" ? "#fff8e8" : c.sky[0], ground = next === "levels" ? "#fff8e8" : c.hills[3];
  document.documentElement.style.setProperty("--sky", top);
  document.documentElement.style.setProperty("--ground", ground);
  document.querySelector("meta[name=theme-color]").content = top;
  if (next === "home") home();
  if (next === "levels") levels();
}
const goHome = () => (history.state?.inside ? history.back() : show("home"));
addEventListener("popstate", () => {
  busy = false;
  if ($("sheet").open) $("sheet").close();
  show("home");
});

const btn = (a, label, kind = "plain") => `<button class="btn ${kind}" data-a="${a}">${label}</button>`;
const nums = (list) => `<dl class="nums">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const suit = (n, cls = "suit") => `<svg class="${cls}" aria-hidden="true"><use href="#s${n}"/></svg>`;
const face = (card) => `<b>${RANKS[card % 13]}</b>${suit((card / 13) | 0)}`;
const tint = (card) => ([1, 2].includes((card / 13) | 0) ? " red" : "");

function home() {
  const next = target(), going = inProgress(next);
  const stars = Object.values(store.records).filter((r) => r.goal).length;
  $("home").innerHTML = `<h1>Three Peaks</h1>
    <p>${doneCount() ? t(`Niveluri terminate: ${doneCount()}. Stele: ${stars}`, `Levels cleared: ${doneCount()}. Stars: ${stars}`) : t("Solitaire TriPeaks cu niveluri nesfârșite", "TriPeaks solitaire with endless levels")}</p>
    <div class="fan" aria-hidden="true">${[[11, -24], [38, -8], [0, 8], [14, 24]].map(([card, r]) => `<div class="c${tint(card)}" style="--r:${r}deg">${face(card)}</div>`).join("")}</div>
    <div class="btns">
      <button class="btn main" data-a="play">${going ? t("Continuă", "Continue") : t("Joacă", "Play")}<small>${nameOf(next)}${isLevel(next) ? `: ${placeOf(next)}` : ""}</small></button>
      <button class="btn half" data-a="levels">${t("Niveluri", "Levels")}</button>
      <button class="btn half" data-a="free">${t("Partidă liberă", "Free deal")}</button>
      <button class="btn" data-a="stats">${t("Statistici", "Stats")}</button>
      <button class="btn" data-a="rules">${t("Reguli", "Rules")}</button>
      <button class="btn" data-a="settings">${t("Setări", "Settings")}</button>
    </div>`;
}

let firstShown = 0;
const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.800 5.800 6.200.9-4.500 4.400 1.100 6.300L12 17.400l-5.600 3 1.100-6.300L3 9.700l6.200-.9z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>`;
const RECENT = 5; // chapters listed at first; older ones on request
function levels(from = null, stay = null) {
  const last = Math.max(4, chapterOf(reached()), isLevel(target()) ? chapterOf(target()) : 0);
  const first = Math.max(0, from ?? last - RECENT + 1);
  const shown = Array.from({ length: last - first + 1 }, (_, n) => first + n);
  firstShown = first;
  $("levels").innerHTML = `<header><button class="round" data-a="home" aria-label="${t("Ecranul principal", "Home")}"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><h1>${t("Niveluri", "Levels")}</h1><i></i></header>
    <p>${t(`Terminate: ${doneCount()}. Steaua arată provocarea reușită.`, `Cleared: ${doneCount()}. The star marks a challenge met.`)}</p>
    ${first ? `<div class="stack">${btn("older", t("Arată capitolele anterioare", "Show earlier chapters"))}</div>` : ""}` +
    shown.map((k) => {
      const c = chapterAt(k), own = Array.from({ length: PER_CHAPTER }, (_, n) => k * PER_CHAPTER + n);
      return `<div class="strip">${stripSvg(c, `strip${k}`)}<h2>${c[store.lang][0]}</h2><b>${own.filter((i) => store.records[i]).length}/${PER_CHAPTER}</b></div><p>${c[store.lang][1]}. ${c[store.lang][2]}</p><div class="levels">${own.map((i) => {
      const r = store.records[i];
      const info = inProgress(i) ? t("Partidă începută", "In progress") : r?.score ? `${t("Record", "Best")}: ${r.score}` : goalText(levelAt(i));
      return `<button data-a="start:${i}" class="${r ? "done" : ""}${inProgress(i) ? " on" : ""}"><strong>${levelAt(i).ro ? `${i + 1}. ${placeOf(i)}` : nameOf(i)}</strong>${info}${r?.goal ? STAR : r ? CHECK : ""}</button>`;
    }).join("")}</div>`;
    }).join("") +
    `<p class="more">${t(`Urmează: ${chapterAt(last + 1).ro[0]}. Capitolele noi se deschid pe măsură ce avansezi, la nesfârșit.`, `Next: ${chapterAt(last + 1).en[0]}. New chapters keep opening as you advance, without end.`)}</p>`;
  if (stay !== null) {
    // Earlier chapters were added above: keep the same place in view.
    $("levels").scrollTop = $("levels").scrollHeight - stay;
    return;
  }
  const now = $("levels").querySelector(`[data-a="start:${target()}"]`);
  $("levels").scrollTop = 0;
  if (now && now.getBoundingClientRect().bottom > innerHeight) now.scrollIntoView({ block: "center" });
}

// ---------- the table ----------
const BACK = `<svg viewBox="0 0 40 60" preserveAspectRatio="xMidYMid slice"><path fill="#a3222f" d="M0 60V38L12 22l8 10 9-16 11 18v26z"/><path fill="#ffe9c7" d="m12 22 5 6-3 2-3-2-3 1zM29 16l5 8-4 1-3-2-2 1z"/><circle cx="11" cy="11" r="4" fill="#ffcf4a"/></svg>`;

function render({ before = null, dealing = false } = {}) {
  const l = level();
  $("chapter").textContent = l ? placeOf(id) : `${t("Câștigate", "Won")}: ${store.freeWins}`;
  $("name").textContent = nameOf(id);
  $("go-home").setAttribute("aria-label", t("Ecranul principal", "Home"));
  $("open-menu").setAttribute("aria-label", t("Meniu", "Menu"));

  const left = G.cardsLeft(state);
  const peaks = [0, 1, 2].filter((i) => !((state.left >> i) & 1)).length;
  $("stats").innerHTML = [
    [t("Scor", "Score"), state.score],
    [t("Cărți", "Cards"), left],
    [t("Vârfuri", "Peaks"), `${peaks}/3`],
    [t("Serie", "Streak"), state.streak],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  $("goal").hidden = !l;
  if (l) {
    const met = store.records[id]?.goal;
    $("goal").className = met ? "met" : "";
    $("goal").textContent = met
      ? t(`Provocare reușită: ${goalText(l)}`, `Challenge met: ${goalText(l)}`)
      : state.helps
        ? t("Provocarea se joacă fără cărți de ajutor", "The challenge needs a run without help cards")
        : `${t("Provocare", "Challenge")}: ${goalText(l)} (${t("acum", "now")} ${l.goal === "s" ? state.best : state.drawn})`;
  }

  $("tableau").innerHTML = G.SLOTS.map((s, i) => {
    if (!((state.left >> i) & 1)) return "";
    const isOpen = G.isOpen(state.left, i);
    const motion = dealing ? " deal" : before && isOpen && (before.left >> i) & 1 && !G.isOpen(before.left, i) ? " flip" : "";
    const pos = `style="--x:${s.col};--y:${s.row};--n:${i}"`;
    if (!isOpen) return `<div class="c back${motion}" ${pos}>${BACK}</div>`;
    const card = deal.table[i];
    return `<button class="c${tint(card)}${motion}" data-i="${i}" ${pos} aria-label="${spoken(card)}">${face(card)}</button>`;
  }).join("");

  const stock = deal.stock.length - state.drawn;
  const under = before ? `<div class="c under${tint(before.top)}" aria-hidden="true">${face(before.top)}</div>` : "";
  $("piles").innerHTML =
    `<div><button id="draw" class="c ${stock ? "back" : "empty"}" ${stock ? "" : "disabled"} aria-label="${t("Trage o carte, rămase", "Draw a card, left")}: ${stock}">${stock ? BACK : ""}<span class="count">${stock}</span></button>${t("Pachet", "Stock")}</div>` +
    `<div>${under}<div id="top" class="c${tint(state.top)}${state.gift ? " gift" : ""}" role="img" aria-label="${t("Cartea curentă", "Current card")}: ${spoken(state.top)}">${face(state.top)}</div>${state.gift ? t("Carte de ajutor", "Help card") : t("Cartea curentă", "Current card")}</div>`;

  $("undo").disabled = !moves.length || !state.left;
  $("hint").disabled = $("help").disabled = !state.left;
  $("undo").lastElementChild.textContent = t("Înapoi", "Undo");
  $("hint").lastElementChild.textContent = t("Indiciu", "Hint");
  $("help").lastElementChild.textContent = t("Dă-mi o carte", "Give me a card");
  $("help").classList.toggle("call", G.status(state) === "stuck");
}

function flyFrom(from) {
  const top = $("top"), b = top.getBoundingClientRect();
  if (calm.matches || !b.width) return;
  top.animate(
    [{ transform: `translate(${from.left + from.width / 2 - b.left - b.width / 2}px,${from.top + from.height / 2 - b.top - b.height / 2}px) scale(${from.width / b.width})` }, { transform: "none" }],
    { duration: 220, easing: "cubic-bezier(.3,.7,.3,1)" },
  );
}

function celebrate() {
  if (calm.matches) return;
  const colors = ["#ffcf4a", "#c8323c", "#fff8e8", "#241a3a"];
  for (let i = 0; i < 36; i++) {
    document.body.insertAdjacentHTML("beforeend", suit(i % 4, "bit"));
    const el = document.body.lastElementChild;
    el.style.cssText = `left:${(i * 37) % 100}vw;top:-30px;fill:${colors[(i * 7 + (i >> 2)) % 4]}`;
    el.animate(
      [{ transform: "none" }, { transform: `translate(${((i * 53) % 120) - 60}px,110vh) rotate(${((i * 97) % 720) - 360}deg)` }],
      { duration: 1500 + ((i * 131) % 1100), delay: (i * 23) % 400, easing: "cubic-bezier(.3,.1,.7,1)", fill: "both" },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}

// ---------- playing ----------
function after() {
  const s = G.status(state);
  if (s === "won") won();
  if (s === "stuck") {
    say(t("Nu mai ai mutări. Apasă „Dă-mi o carte” și mergi mai departe.", "No moves left. Tap “Give me a card” and carry on."));
    stuck();
  }
}

function play(i, el) {
  if (!G.legal(state).includes(i)) {
    el.classList.remove("no", "deal", "flip", "go");
    void el.offsetWidth;
    el.classList.add("no");
    sound("no");
    const r = G.rankOf(state.top);
    return say(t(`Pe ${RANKS[r]} merge ${RANKS[(r + 12) % 13]} sau ${RANKS[(r + 1) % 13]}.`, `${RANKS[r]} takes ${RANKS[(r + 12) % 13]} or ${RANKS[(r + 1) % 13]}.`));
  }
  const box = el.getBoundingClientRect();
  apply([...moves, i]);
  flyFrom(box);
  sound("card", state.streak);
  const points = `+${G.cardPoints(state.streak)}`;
  say(i < 3 ? t(`${points}. Ai cucerit un vârf!`, `${points}. Peak cleared!`) : state.streak > 1 ? t(`${points}, ${state.streak} la rând!`, `${points}, ${state.streak} in a row!`) : points);
  after();
}

function draw() {
  if (busy || !state.left || state.drawn >= deal.stock.length) return;
  const box = $("draw").getBoundingClientRect();
  apply([...moves, "d"]);
  flyFrom(box);
  sound("draw");
  say(G.legal(state).length ? t("Ai o mutare pe masă.", "There is a move on the table.") : t("Nicio potrivire. Mai trage o carte.", "No match. Draw again."));
  after();
}

function undo() {
  if (!moves.length || !state.left) return;
  apply(moves.slice(0, -1));
  sound("draw");
  say(t("Mutare anulată.", "Move undone."));
}

function glow(i) {
  document.querySelectorAll(".go").forEach((e) => e.classList.remove("go"));
  const el = i === "d" ? $("draw") : document.querySelector(`[data-i="${i}"]`);
  el?.classList.remove("deal", "flip", "no");
  void el?.offsetWidth;
  el?.classList.add("go");
}

function hint() {
  const { move, lost } = G.hint(state);
  if (move === null) return say(t("Nicio mutare. Apasă „Dă-mi o carte”.", "No moves. Tap “Give me a card”."));
  glow(move);
  const best = move === "d" ? t("Trage o carte.", "Draw a card.") : t(`Joacă ${spoken(deal.table[move])}.`, `Play the ${spoken(deal.table[move])}.`);
  say(best + (lost ? t(" De aici îți va trebui o carte de ajutor.", " From here you will need a help card.") : ""));
}

function help() {
  if (busy || !state.left) return;
  // A help card is already waiting to be used: point at the move instead of stacking another one.
  if (!state.gift) {
    const card = G.helpCard(state);
    if (card === null) return;
    apply([...moves, `g${card}`]);
    store.helps++;
    save();
    sound("gift");
  }
  const run = G.longestRun(deal, state.left, state.top);
  glow(run[0]);
  say(t(
    `Ai primit ${spoken(state.top)}. Poți lua ${run.length === 1 ? "o carte" : `${plural(run.length, "carte", "cărți", "de cărți")} la rând`}.`,
    `You got the ${spoken(state.top)}. It clears ${run.length === 1 ? "1 card" : `${run.length} cards in a row`}.`,
  ));
}

// ---------- sheets ----------
let handlers = {}, locked = false;
function sheet(title, html, on = {}, lock = false) {
  handlers = on;
  locked = lock;
  $("sheet-body").innerHTML = `<div class="top"><h2 id="sheet-title">${title}</h2>${lock ? "" : `<button data-a="close" aria-label="${t("Închide", "Close")}">×</button>`}</div>${html}`;
  if (!$("sheet").open) $("sheet").showModal();
  $("sheet").scrollTop = 0;
}

function stuck() {
  const fork = G.lastFork(deal, moves);
  sheet(
    t("Drum închis", "Dead end"),
    `<p>${t("Pachetul s-a terminat și nicio carte nu se potrivește. Primești cartea de care ai nevoie ori de câte ori vrei.", "The stock is empty and nothing matches. You can get the card you need as often as you like.")}</p>
    <div class="stack">${btn("help", t("Dă-mi o carte", "Give me a card"), "main")}${fork ? btn("fork", t("Înapoi la ultima alegere", "Back to the last choice")) : ""}${btn("undo", t("Anulează o mutare", "Undo one move"))}${btn("restart", t("Ia de la capăt", "Start over"))}</div>`,
    { help, undo, restart: again, fork: () => { apply(fork); say(t("Aici aveai mai multe variante.", "You had more than one option here.")); } },
  );
}

function won() {
  const l = level(), old = store.records[id];
  const record = l && (old?.score ?? 0) > 0 && state.score > old.score;
  let note = "";
  store.wins++;
  store.streak = Math.max(store.streak, state.best);
  if (l) {
    const met = goalMet(l);
    store.records[id] = {
      // Draw records only count for runs without help cards.
      draws: state.helps ? (old?.draws ?? null) : Math.min(old?.draws ?? 99, state.drawn),
      streak: Math.max(old?.streak ?? 0, state.best),
      score: Math.max(old?.score ?? 0, state.score),
      goal: !!old?.goal || met,
    };
    note = met
      ? t(`Provocare reușită: ${goalText(l)}.`, `Challenge met: ${goalText(l)}.`)
      : old?.goal ? "" : t(`Provocare pentru data viitoare: ${goalText(l)}, fără cărți de ajutor.`, `Challenge for next time: ${goalText(l)}, without help cards.`);
  } else store.freeWins++;
  save();
  say(t("Ai curățat cele trei vârfuri!", "You cleared all three peaks!"));
  sound("win");
  celebrate();
  busy = true;
  const next = l ? target() : "free";
  const last = l && l.n === PER_CHAPTER - 1;
  setTimeout(() => {
    if (!busy) return; // the player already left this screen
    busy = false;
    sheet(
      t("Vârf cucerit!", "Summit reached!"),
      `<p class="big">${state.score}</p><p style="text-align:center">${record ? t("Record nou!", "New best!") : l && old?.score ? `${t("Recordul tău", "Your best")}: ${store.records[id].score}` : t("puncte", "points")}</p>` +
        nums([[t("Trageri", "Draws"), state.drawn], [t("Seria maximă", "Top streak"), state.best], [t("Ajutoare", "Help cards"), state.helps]]) +
        (note ? `<p>${note}</p>` : "") +
        (l ? `<p>${last ? t(`Ai trecut de ${chapter().ro[0]}. Urmează ${chapterAt(l.chapter + 1).ro[0]}.`, `You made it through ${chapter().en[0]}. Next: ${chapterAt(l.chapter + 1).en[0]}.`) : t(`Niveluri terminate: ${doneCount()}.`, `Levels cleared: ${doneCount()}.`)}</p>` : "") +
        `<div class="stack">${btn("next", next === "free" ? t("Altă partidă liberă", "Another free deal") : `${t("Mai departe", "Next")}: ${nameOf(next)}`, "main")}${btn("restart", t("Joacă din nou", "Play again"))}${btn("home", t("Ecranul principal", "Home"))}</div>`,
      { next: () => open(next), restart: again, home: goHome },
      true,
    );
  }, calm.matches ? 0 : 1300);
}
/** Replays the same deal; a free deal keeps its seed. */
function again() {
  startDeal([]);
}

function confirmRestart() {
  if (moves.length < 3) return again();
  sheet(
    t("O iei de la capăt?", "Start over?"),
    `<p>${t("Mutările din partida asta se pierd.", "The moves in this game are lost.")}</p><div class="stack">${btn("close", t("Continui partida", "Keep playing"), "main")}${btn("yes", t("Iau de la capăt", "Start over"))}</div>`,
    { yes: again },
  );
}

function free() {
  if (!inProgress("free")) return open("free");
  sheet(
    t("Partidă liberă", "Free deal"),
    `<p>${t("Ai o partidă liberă neterminată.", "You have an unfinished free deal.")}</p><div class="stack">${btn("go", t("O continui", "Continue it"), "main")}${btn("fresh", t("Una nouă", "Start a new one"))}</div>`,
    { go: () => open("free"), fresh: () => open("free", { fresh: true }) },
  );
}

function rules() {
  sheet(
    t("Cum se joacă", "How to play"),
    t(
      `<ul><li>Atinge o carte descoperită cu o treaptă mai mare sau mai mică decât cartea curentă. Culoarea nu contează.</li><li>Regele și Asul se leagă între ei.</li><li>O carte se întoarce când dispar ambele cărți care o acoperă.</li><li>Dacă nimic nu se potrivește, atinge pachetul. Ai 23 de trageri, iar fiecare întrerupe seria.</li><li>Câștigi când cureți toate cele 28 de cărți.</li></ul><h3>Când te blochezi</h3><p><b>Dă-mi o carte</b> îți dă cartea cu care poți lua cele mai multe cărți din poziția ta. E nelimitat și nu consumă pachetul.</p><p><b>Indiciu</b> îți arată o mutare bună. <b>Înapoi</b> anulează oricâte mutări.</p><h3>Punctaj</h3><p>Prima carte dintr-o serie aduce 100 de puncte, iar fiecare carte la rând aduce cu 25 mai mult. La final primești ${G.DRAW_BONUS} de puncte pentru fiecare tragere nefolosită. O carte de ajutor costă ${G.HELP_COST} de puncte.</p><h3>Provocări</h3><p>Fiecare nivel are o provocare opțională, pentru o stea. Indiciile și anulările sunt permise, cărțile de ajutor nu.</p><h3>Salvare</h3><p>Fiecare partidă începută se salvează singură, pe acest telefon.</p>`,
      `<ul><li>Tap an open card one rank above or below the current card. Suits do not matter.</li><li>The king and the ace connect.</li><li>A card turns over once both cards covering it are gone.</li><li>With no match, tap the stock. There are 23 draws, and each one resets your streak.</li><li>Clear all 28 cards to win.</li></ul><h3>When you are stuck</h3><p><b>Give me a card</b> hands you the card that clears the most from where you are. It is unlimited and leaves the stock alone.</p><p><b>Hint</b> shows a good move. <b>Undo</b> takes back any number of moves.</p><h3>Scoring</h3><p>The first card of a streak earns 100 points and each one after it earns 25 more. At the end every unused draw adds ${G.DRAW_BONUS} points. A help card costs ${G.HELP_COST} points.</p><h3>Challenges</h3><p>Each level has an optional challenge worth a star. Hints and undo are allowed, help cards are not.</p><h3>Saving</h3><p>Every game you start is saved automatically on this device.</p>`,
    ),
  );
}

function stats() {
  const r = Object.values(store.records), best = Math.max(0, ...r.map((x) => x.score || 0));
  sheet(
    t("Statistici", "Stats"),
    nums([[t("Victorii", "Wins"), store.wins], [t("Niveluri", "Levels"), doneCount()], [t("Stele", "Stars"), r.filter((x) => x.goal).length]]) +
      nums([[t("Scor maxim", "Top score"), best], [t("Seria maximă", "Top streak"), Math.max(store.streak, 0, ...r.map((x) => x.streak || 0))], [t("Ajutoare", "Help cards"), store.helps]]),
  );
}

let installer = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installer = e;
});
const installed = matchMedia("(display-mode:standalone)").matches || navigator.standalone === true;

function settings() {
  sheet(
    t("Setări", "Settings"),
    `<button class="row" data-a="sound" aria-pressed="${audio.on}">${t("Sunete", "Sounds")}<em class="${audio.on ? "" : "off"}">${audio.on ? t("Pornite", "On") : t("Oprite", "Off")}</em></button>
    <button class="row" data-a="lang">${t("Limba", "Language")}<em>${t("Română", "English")}</em></button>
    ${installed ? "" : `<button class="row" data-a="install">${t("Pune jocul pe telefon", "Install the game")}<em>${t("Cum?", "How?")}</em></button>`}
    <button class="row" data-a="reset">${t("Șterge tot progresul", "Erase all progress")}<em class="off">${t("Șterge", "Erase")}</em></button>`,
    {
      sound: () => {
        store.sound = audio.on = !audio.on;
        save();
        sound("gift");
        settings();
      },
      lang: () => {
        store.lang = store.lang === "en" ? "ro" : "en";
        save();
        document.documentElement.lang = store.lang;
        if (view === "home") home();
        if (view === "game") {
          render();
          say("");
        }
        settings();
      },
      install,
      reset: () => sheet(
        t("Ștergi tot progresul?", "Erase all progress?"),
        `<p>${t("Se pierd nivelurile terminate, recordurile și partidele începute. Nu se pot recupera.", "Cleared levels, records and unfinished games are lost for good.")}</p><div class="stack">${btn("close", t("Le păstrez", "Keep them"), "main")}${btn("yes", t("Șterge tot", "Erase everything"))}</div>`,
        {
          yes: () => {
            Object.assign(store, EMPTY());
            save();
            if (view === "home") home();
            else goHome();
          },
        },
      ),
    },
  );
}

async function install() {
  if (installer) {
    const prompt = installer;
    installer = null;
    $("sheet").close();
    return prompt.prompt();
  }
  sheet(
    t("Pune jocul pe telefon", "Install the game"),
    `<h3>iPhone</h3><p>${t("În Safari deschide Partajare, apoi alege „Adaugă pe ecranul principal”.", "In Safari open Share, then choose “Add to Home Screen”.")}</p><h3>Android</h3><p>${t("În Chrome deschide meniul ⋮, apoi „Instalează aplicația” sau „Adaugă pe ecranul de pornire”.", "In Chrome open the ⋮ menu, then “Install app” or “Add to Home screen”.")}</p><p>${t("După prima deschidere merge și fără internet.", "After the first visit it also works offline.")}</p>`,
  );
}

function menu() {
  if (busy) return;
  sheet(
    t("Pauză", "Paused"),
    `<div class="stack">${btn("close", t("Continuă", "Continue"), "main")}${btn("confirmRestart", t("Ia de la capăt", "Start over"))}${btn("levels", t("Alt nivel", "Another level"))}${btn("rules", t("Cum se joacă", "How to play"))}${btn("settings", t("Setări", "Settings"))}${btn("home", t("Ecranul principal", "Home"))}</div>`,
  );
}

// ---------- events ----------
const common = {
  play: () => open(target()),
  start: (i) => open(i),
  levels: () => show("levels"),
  older: () => levels(firstShown - 10, $("levels").scrollHeight - $("levels").scrollTop),
  home: goHome,
  free, stats, rules, settings, confirmRestart,
};
document.addEventListener("click", (e) => {
  if (e.target === $("sheet") && !locked) return $("sheet").close();
  const a = e.target.closest("[data-a]")?.dataset.a;
  if (!a) return;
  const [name, arg] = a.split(":");
  const run = $("sheet").open ? (handlers[name] ?? common[name]) : common[name];
  // Actions that open another sheet replace the content; everything else closes the current one first.
  if ($("sheet").open && !["rules", "settings", "sound", "lang", "install", "reset", "confirmRestart"].includes(name)) $("sheet").close();
  run?.(arg);
});
$("sheet").addEventListener("cancel", (e) => {
  if (!locked) return;
  e.preventDefault();
  $("sheet").close();
  goHome();
});
$("table").addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el || busy) return;
  if (el.id === "draw") draw();
  else if (el.dataset.i) play(+el.dataset.i, el);
});
$("undo").onclick = undo;
$("hint").onclick = hint;
$("help").onclick = help;
$("go-home").onclick = goHome;
$("open-menu").onclick = menu;
document.addEventListener("touchstart", () => {}, { passive: true }); // lets iOS show pressed buttons

history.replaceState(null, "");
show("home");

if (self === top && "serviceWorker" in navigator) {
  const hadOne = !!navigator.serviceWorker.controller;
  // A new version is ready: load it right away, unless a game or a dialog is on screen.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadOne && view === "home" && !$("sheet").open) location.reload();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
}
