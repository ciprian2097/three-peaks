import * as G from "./engine.js";
import { CHAPTERS, LEVELS } from "./levels.js";

const $ = (id) => document.getElementById(id);
const KEY = "three-peaks";
const RANKS = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"].map((s) => s + "\ufe0e");
const SUIT_NAMES = [["pică", "spades"], ["cupă", "hearts"], ["caro", "diamonds"], ["treflă", "clubs"]];

// ---------- saved progress ----------
// at: level index, or -1 for a random deal with its own seed. records[index] = {draws, streak, goal}
const store = { at: 0, seed: 0, moves: [], records: {}, randomWins: 0, lang: "ro" };
try {
  Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  /* private mode or damaged save: start fresh */
}
if (!LEVELS[store.at] && !(store.at === -1 && store.seed > 0)) Object.assign(store, { at: 0, moves: [] });
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable: the game still works */
  }
};
const t = (ro, en) => (store.lang === "en" ? en : ro);
const say = (text) => ($("say").textContent = text);

// ---------- current deal ----------
let deal, state;
const level = () => LEVELS[store.at];
const chapter = () => CHAPTERS[level() ? level().chapter : store.seed % CHAPTERS.length];
const nameOf = (l) => (l ? t(l.ro, l.en) : t("Partidă liberă", "Free deal"));
const plural = (n, one, few, many) => n + " " + (n === 1 ? one : n % 100 > 0 && n % 100 < 20 ? few : many);
const drawsText = (n) => t(plural(n, "tragere", "trageri", "de trageri"), n === 1 ? "1 draw" : `${n} draws`);
const goalText = (l) =>
  l.goal === "s"
    ? t(`Serie de minimum ${l.value}`, `Streak of ${l.value}+`)
    : t(`Cel mult ${drawsText(l.value)}`, `At most ${drawsText(l.value)}`);
const goalMet = (l) => !state.helps && (l.goal === "s" ? state.best >= l.value : state.drawn <= l.value);

function load(at, seed = 0, moves = []) {
  Object.assign(store, { at, seed, moves });
  deal = G.dealFrom(LEVELS[at] ? LEVELS[at].seed : seed);
  state = G.replay(deal, moves);
  if (!state) {
    store.moves = [];
    state = G.replay(deal, []);
  }
  save();
  paintScene();
  render();
  const c = chapter();
  say(moves.length ? t("Continui de unde ai rămas.", "Picking up where you left off.") : c[store.lang][2]);
}

function apply(moves) {
  store.moves = moves;
  state = G.replay(deal, moves);
  save();
  render();
}

// ---------- drawing ----------
const BACK = `<svg viewBox="0 0 40 60" preserveAspectRatio="xMidYMid slice"><path fill="#a3222f" d="M0 60V38L12 22l8 10 9-16 11 18v26z"/><path fill="#ffe9c7" d="m12 22 5 6-3 2-3-2-3 1zM29 16l5 8-4 1-3-2-2 1z"/><circle cx="11" cy="11" r="4" fill="#ffcf4a"/></svg>`;
const face = (card) => `<b>${RANKS[card % 13]}</b><i>${SUITS[(card / 13) | 0]}</i>`;
const tint = (card) => ([1, 2].includes((card / 13) | 0) ? " red" : "");
const spoken = (card) => `${RANKS[card % 13]} ${t("de", "of")} ${t(...SUIT_NAMES[(card / 13) | 0])}`;

function render() {
  const l = level();
  document.documentElement.lang = store.lang;
  $("chapter").textContent = l
    ? `${chapter()[store.lang][0]}, ${l.n + 1}/6`
    : `${t("Câștigate", "Won")}: ${store.randomWins}`;
  $("name").textContent = nameOf(l);
  $("open-map").setAttribute("aria-label", `${t("Harta nivelurilor", "Level map")}: ${nameOf(l)}`);
  $("open-menu").setAttribute("aria-label", t("Meniu", "Menu"));

  const left = G.cardsLeft(state);
  const peaks = [0, 1, 2].filter((i) => !((state.left >> i) & 1)).length;
  $("stats").innerHTML = [
    [t("Scor", "Score"), (28 - left) * 100],
    [t("Cărți", "Cards"), left],
    [t("Vârfuri", "Peaks"), `${peaks}/3`],
    [t("Serie", "Streak"), state.streak],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  $("goal").hidden = !l;
  if (l) {
    const met = store.records[store.at]?.goal;
    $("goal").className = met ? "met" : "";
    $("goal").textContent = met
      ? t(`Provocare reușită: ${goalText(l)}`, `Challenge met: ${goalText(l)}`)
      : state.helps
        ? t("Provocarea se joacă fără cărți de ajutor", "The challenge needs a run without help cards")
        : `${t("Provocare", "Challenge")}: ${goalText(l)} (${t("acum", "now")} ${l.goal === "s" ? state.best : state.drawn})`;
  }

  $("tableau").innerHTML = G.SLOTS.map((s, i) => {
    if (!((state.left >> i) & 1)) return "";
    const pos = `style="--x:${s.col};--y:${s.row}"`;
    if (!G.isOpen(state.left, i)) return `<div class="c back" ${pos}>${BACK}</div>`;
    const card = deal.table[i];
    return `<button class="c${tint(card)}" data-i="${i}" ${pos} aria-label="${spoken(card)}">${face(card)}</button>`;
  }).join("");

  const stock = deal.stock.length - state.drawn;
  $("piles").innerHTML =
    `<div><button id="draw" class="c ${stock ? "back" : "empty"}" ${stock ? "" : "disabled"} aria-label="${t("Trage o carte, rămase", "Draw a card, left")}: ${stock}">${stock ? BACK : ""}<span class="count">${stock}</span></button>${t("Pachet", "Stock")}</div>` +
    `<div><div id="top" class="c${tint(state.top)}${state.gift ? " gift" : ""}" role="img" aria-label="${t("Cartea curentă", "Current card")}: ${spoken(state.top)}">${face(state.top)}</div>${state.gift ? t("Carte de ajutor", "Help card") : t("Cartea curentă", "Current card")}</div>`;

  $("undo").disabled = !store.moves.length;
  $("hint").disabled = $("help").disabled = !state.left;
  $("undo").lastElementChild.textContent = t("Înapoi", "Undo");
  $("hint").lastElementChild.textContent = t("Indiciu", "Hint");
  $("help").lastElementChild.textContent = t("Dă-mi o carte", "Give me a card");
  $("help").classList.toggle("call", G.status(state) === "stuck");
}

function paintScene() {
  const c = chapter();
  // Three big peaks behind the table, softer ranges in front. Light comes from the left.
  const peak = (x, y, w, i) => {
    const b = y + w * 1.1; // foot of the mountain, hidden behind the ranges
    return `<path fill="${c.hills[i]}" d="M${x - w} ${b}Q${x - w * 0.4} ${y + w * 0.55} ${x} ${y}Q${x + w * 0.45} ${y + w * 0.5} ${x + w} ${b}V900H${x - w}z"/>
      <path fill="${c.hills[i + 1]}" opacity=".55" d="M${x} ${y}Q${x + w * 0.45} ${y + w * 0.5} ${x + w} ${b}V900H${x + w * 0.1}V${b}Q${x + w * 0.22} ${y + w * 0.6} ${x} ${y}z"/>
      <path fill="#fff8e8" opacity=".9" d="M${x} ${y}L${x + w * 0.22} ${y + w * 0.27}l-${w * 0.1} -${w * 0.03}l-${w * 0.08} ${w * 0.1}l-${w * 0.12} -${w * 0.09}l-${w * 0.12} ${w * 0.05}z"/>`;
  };
  const range = (y, amp, i) => {
    let d = `M0 900V${y}`;
    for (let x = 0; x < 400; x += 100) d += `Q${x + 25} ${y - amp * (1 + ((x / 100 + i) % 2))} ${x + 50} ${y}T${x + 100} ${y}`;
    return `<path fill="${c.hills[i]}" d="${d}V900z"/>`;
  };
  const night = c === CHAPTERS[4];
  const stars = night
    ? Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 61) % 380}" r="${0.7 + (i % 3) * 0.5}" fill="#fff"/>`).join("")
    : "";
  let trees = "";
  for (let i = 0; i < 17; i++) {
    const x = i * 26 - 8, h = 34 + ((i * 37) % 30), y = 716 + ((i * 13) % 16);
    trees += `<path d="M${x} ${y - h}l${h * 0.17} ${h * 0.38}h-${h * 0.06}l${h * 0.15} ${h * 0.35}h-${h * 0.07}l${h * 0.13} ${h * 0.4}h-${h * 0.64}l${h * 0.13} -${h * 0.4}h-${h * 0.07}l${h * 0.15} -${h * 0.35}h-${h * 0.06}z"/>`;
  }
  $("scene").innerHTML = `<svg viewBox="0 0 400 860" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset=".6" stop-color="${c.sky[1]}"/></linearGradient></defs><rect width="400" height="860" fill="url(#sky)"/>${stars}<circle cx="318" cy="205" r="38" fill="${c.sun}"/>${peak(70, 270, 190, 0)}${peak(335, 290, 180, 0)}${peak(205, 215, 230, 0)}${range(560, 34, 1)}${range(650, 26, 2)}<g fill="${c.hills[3]}">${trees}</g>${range(725, 12, 3)}</svg>`;
}

// ---------- playing ----------
function flyTo(from) {
  const top = $("top");
  if (!from || !top || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const b = top.getBoundingClientRect();
  if (!b.width) return;
  top.animate(
    [{ transform: `translate(${from.left + from.width / 2 - b.left - b.width / 2}px,${from.top + from.height / 2 - b.top - b.height / 2}px) scale(${from.width / b.width})` }, { transform: "none" }],
    { duration: 220, easing: "cubic-bezier(.3,.7,.3,1)" },
  );
}

function after() {
  const s = G.status(state);
  if (s === "won") return won();
  if (s === "stuck") {
    say(t("Nu mai ai mutări. Apasă „Dă-mi o carte” și mergi mai departe.", "No moves left. Tap “Give me a card” and carry on."));
    stuck();
  }
}

function play(i, el) {
  if (!G.legal(state).includes(i)) {
    el.classList.remove("no");
    void el.offsetWidth;
    el.classList.add("no");
    const r = G.rankOf(state.top);
    return say(t(`Pe ${RANKS[r]} merge ${RANKS[(r + 12) % 13]} sau ${RANKS[(r + 1) % 13]}.`, `${RANKS[r]} takes ${RANKS[(r + 12) % 13]} or ${RANKS[(r + 1) % 13]}.`));
  }
  const box = el.getBoundingClientRect();
  apply([...store.moves, i]);
  flyTo(box);
  say(state.streak > 1 ? t(`+100, ${state.streak} la rând!`, `+100, ${state.streak} in a row!`) : "+100");
  after();
}

function draw() {
  if (!state.left || state.drawn >= deal.stock.length) return;
  const box = $("draw").getBoundingClientRect();
  apply([...store.moves, "d"]);
  flyTo(box);
  say(G.legal(state).length ? t("Ai o mutare pe masă.", "There is a move on the table.") : t("Nicio potrivire. Mai trage o carte.", "No match. Draw again."));
  after();
}

function undo() {
  if (!store.moves.length) return;
  apply(store.moves.slice(0, -1));
  say(t("Mutare anulată.", "Move undone."));
}

function glow(i) {
  document.querySelectorAll(".go").forEach((e) => e.classList.remove("go"));
  (i === "d" ? $("draw") : document.querySelector(`[data-i="${i}"]`))?.classList.add("go");
}

function hint() {
  const m = G.hintMove(state);
  if (m === null) return say(t("Nicio mutare. Apasă „Dă-mi o carte”.", "No moves. Tap “Give me a card”."));
  glow(m);
  say(m === "d" ? t("Cel mai bine: trage o carte.", "Best: draw a card.") : t(`Joacă ${spoken(deal.table[m])}.`, `Play the ${spoken(deal.table[m])}.`));
}

function help() {
  if (!state.left) return;
  // A help card is already waiting to be used: point at the move instead of stacking another one.
  if (!state.gift) {
    const card = G.helpCard(state);
    if (card === null) return;
    apply([...store.moves, `g${card}`]);
  }
  const run = G.longestRun(deal, state.left, state.top);
  glow(run[0]);
  say(t(
    `Ai primit ${spoken(state.top)}. Poți lua ${run.length === 1 ? "o carte" : plural(run.length, "carte", "cărți", "de cărți") + " la rând"}.`,
    `You got the ${spoken(state.top)}. It clears ${run.length === 1 ? "1 card" : `${run.length} cards in a row`}.`,
  ));
}

// ---------- sheets ----------
const actions = {};
function sheet(title, html, handlers = {}) {
  for (const k in actions) delete actions[k];
  Object.assign(actions, handlers);
  $("sheet-body").innerHTML = `<div class="top"><h2 id="sheet-title">${title}</h2><button data-a="close" aria-label="${t("Închide", "Close")}">×</button></div>${html}`;
  if (!$("sheet").open) $("sheet").showModal();
  $("sheet").scrollTop = 0;
}
const btn = (a, label, kind = "plain") => `<button class="btn ${kind}" data-a="${a}">${label}</button>`;
const nums = (list) => `<dl class="nums">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;

$("sheet").addEventListener("click", (e) => {
  if (e.target === $("sheet")) return $("sheet").close();
  const a = e.target.closest("[data-a]")?.dataset.a;
  if (!a) return;
  if (a === "close") return $("sheet").close();
  const [name, arg] = a.split(":");
  if (!["map", "rules", "lang", "install"].includes(name) && name !== "start") $("sheet").close();
  actions[name]?.(arg);
});

function stuck() {
  const fork = G.lastFork(deal, store.moves);
  sheet(
    t("Drum închis", "Dead end"),
    `<p>${t("Pachetul s-a terminat și nicio carte nu se potrivește. Primești cartea de care ai nevoie ori de câte ori vrei.", "The stock is empty and nothing matches. You can get the card you need as often as you like.")}</p>
    <div class="stack">${btn("help", t("Dă-mi o carte", "Give me a card"), "main")}${fork ? btn("fork", t("Înapoi la ultima alegere", "Back to the last choice")) : ""}${btn("undo", t("Anulează o mutare", "Undo one move"))}${btn("restart", t("Ia de la capăt", "Start over"))}</div>`,
    { help, undo, restart: () => load(store.at, store.seed), fork: () => { apply(fork); say(t("Aici aveai mai multe variante.", "You had more than one option here.")); } },
  );
}

function won() {
  const l = level();
  const old = store.records[store.at];
  let note = "";
  if (l) {
    const met = goalMet(l);
    const rec = { draws: old?.draws ?? null, streak: Math.max(old?.streak ?? 0, state.best), goal: !!old?.goal || met };
    // Draw records only count for runs without help cards.
    if (!state.helps) rec.draws = Math.min(rec.draws ?? 99, state.drawn);
    store.records[store.at] = rec;
    note = met
      ? t(`Provocare reușită: ${goalText(l)}.`, `Challenge met: ${goalText(l)}.`)
      : t(`Provocare pentru data viitoare: ${goalText(l)}, fără cărți de ajutor.`, `Challenge for next time: ${goalText(l)}, without help cards.`);
  } else store.randomWins++;
  save();
  render();
  say(t("Ai curățat cele trei vârfuri!", "You cleared all three peaks!"));
  const done = Object.keys(store.records).length;
  const next = LEVELS.findIndex((_, i) => i > store.at && !store.records[i]);
  const target = next >= 0 ? next : LEVELS.findIndex((_, i) => !store.records[i]);
  const goNext = l && target >= 0;
  sheet(
    t("Vârf cucerit!", "Summit reached!"),
    nums([[t("Trageri", "Draws"), state.drawn], [t("Cea mai lungă serie", "Longest streak"), state.best], [t("Ajutoare", "Help cards"), state.helps]]) +
      (note ? `<p>${note}</p>` : "") +
      (l ? `<p>${t(`Niveluri terminate: ${done} din 30.`, `Levels cleared: ${done} of 30.`)}</p>` : "") +
      `<div class="stack">${goNext ? btn("next", `${t("Mai departe", "Next")}: ${nameOf(LEVELS[target])}`, "main") : btn("free", t("Altă partidă liberă", "Another free deal"), "main")}${btn("restart", t("Joacă din nou", "Play again"))}${btn("map", t("Harta nivelurilor", "Level map"))}</div>`,
    { next: () => load(target), free, restart: () => load(store.at, store.seed), map },
  );
}

function free() {
  load(-1, G.randomSeed());
  say(t("Partidă nouă, verificată: se poate câștiga.", "New deal, checked: it can be won."));
}

/** Leaving a game in progress asks first, because the active deal is replaced. */
function leave(go) {
  if (!store.moves.length || !state.left) {
    $("sheet").close();
    return go();
  }
  sheet(
    t("Renunți la partida asta?", "Leave this game?"),
    `<p>${t("Mutările din partida începută se pierd. Nivelurile terminate rămân salvate.", "Moves in the current game are lost. Cleared levels stay saved.")}</p><div class="stack">${btn("close", t("Continui partida", "Keep playing"), "main")}${btn("yes", t("Renunț", "Leave it"))}</div>`,
    { yes: go },
  );
}

function map() {
  const done = Object.keys(store.records).length;
  sheet(
    t("Harta nivelurilor", "Level map"),
    `<p>${t(`${done} din 30 terminate`, `${done} of 30 cleared`)}</p><div class="bar"><span style="width:${(done / 30) * 100}%"></span></div>
    <div class="stack">${btn("free", t("Partidă liberă, la întâmplare", "Random free deal"), "main")}</div>` +
      CHAPTERS.map((c, k) => `<h3>${c[store.lang][0]}</h3><p>${c[store.lang][1]}. ${c[store.lang][2]}</p><div class="levels">${LEVELS.map((l, i) => {
        if (l.chapter !== k) return "";
        const r = store.records[i];
        const info = r
          ? `${r.goal ? "★ " : ""}${r.draws === null ? t("terminat cu ajutor", "cleared with help") : `${t("record", "best")}: ${drawsText(r.draws)}`}`
          : goalText(l);
        return `<button data-a="start:${i}" class="${r ? "done" : ""}${i === store.at ? " now" : ""}"><strong>${l.n + 1}. ${nameOf(l)}</strong>${info}</button>`;
      }).join("")}</div>`).join(""),
    { start: (i) => leave(() => load(+i)), free: () => leave(free) },
  );
}

function rules() {
  sheet(
    t("Cum se joacă", "How to play"),
    store.lang === "en"
      ? `<ul><li>Tap an open card one rank above or below the current card. Suits do not matter.</li><li>The king and the ace connect.</li><li>A card turns over once both cards covering it are gone.</li><li>With no match, tap the stock. There are 23 draws, and each one resets your streak.</li><li>Clear all 28 cards to win.</li></ul><h3>When you are stuck</h3><p><b>Give me a card</b> hands you the card that clears the most from where you are. It is unlimited and leaves the stock alone.</p><p><b>Hint</b> shows the best next move. <b>Undo</b> takes back any number of moves.</p><p>Hints and undo keep the challenge open. Help cards do not count towards it.</p><h3>Saving</h3><p>Progress stays in this browser, on this device. Clearing site data removes it.</p>`
      : `<ul><li>Atinge o carte descoperită cu o treaptă mai mare sau mai mică decât cartea curentă. Culoarea nu contează.</li><li>Regele și Asul se leagă între ei.</li><li>O carte se întoarce când dispar ambele cărți care o acoperă.</li><li>Dacă nimic nu se potrivește, atinge pachetul. Ai 23 de trageri, iar fiecare întrerupe seria.</li><li>Câștigi când cureți toate cele 28 de cărți.</li></ul><h3>Când te blochezi</h3><p><b>Dă-mi o carte</b> îți dă cartea cu care poți lua cele mai multe cărți din poziția ta. E nelimitat și nu consumă pachetul.</p><p><b>Indiciu</b> îți arată cea mai bună mutare. <b>Înapoi</b> anulează oricâte mutări.</p><p>Indiciile și anulările nu strică provocarea. Cu cărți de ajutor, ea nu se mai pune.</p><h3>Salvare</h3><p>Progresul rămâne în acest browser, pe acest telefon. Se pierde dacă ștergi datele site-ului.</p>`,
  );
}

let installer = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installer = e;
});
const installed = matchMedia("(display-mode:standalone)").matches || navigator.standalone;
const framed = self !== top;

async function install() {
  if (installer) {
    installer.prompt();
    await installer.userChoice;
    installer = null;
    return $("sheet").close();
  }
  sheet(
    t("Pune jocul pe telefon", "Install the game"),
    `<h3>iPhone</h3><p>${t("În Safari apasă Partajare, apoi „Adaugă pe ecranul principal”.", "In Safari tap Share, then “Add to Home Screen”.")}</p><h3>Android</h3><p>${t("În Chrome deschide meniul ⋮, apoi „Instalează aplicația” sau „Adaugă pe ecranul de pornire”.", "In Chrome open the ⋮ menu, then “Install app” or “Add to Home screen”.")}</p><p>${t("După prima deschidere merge și fără internet.", "After the first visit it also works offline.")}</p>`,
  );
}

function menu() {
  sheet(
    t("Meniu", "Menu"),
    `<div class="stack">${btn("map", t("Harta nivelurilor", "Level map"), "main")}${btn("free", t("Partidă liberă", "Free deal"))}${btn("restart", t("Ia nivelul de la capăt", "Restart this deal"))}${btn("rules", t("Cum se joacă", "How to play"))}${installed || framed ? "" : btn("install", t("Pune jocul pe telefon", "Install the game"))}${btn("lang", store.lang === "en" ? "Română" : "English")}</div>`,
    {
      map, rules, install,
      free: () => leave(free),
      restart: () => leave(() => load(store.at, store.seed)),
      lang: () => {
        store.lang = store.lang === "en" ? "ro" : "en";
        save();
        render();
        say(chapter()[store.lang][2]);
        menu();
      },
    },
  );
}

$("table").addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  if (el.id === "draw") draw();
  else if (el.dataset.i) play(+el.dataset.i, el);
});
$("undo").onclick = undo;
$("hint").onclick = hint;
$("help").onclick = help;
$("open-map").onclick = map;
$("open-menu").onclick = menu;

load(store.at, store.seed, store.moves);
if (G.status(state) === "won") {
  const next = LEVELS.findIndex((_, i) => !store.records[i]);
  if (next >= 0) load(next);
  else free();
}
if (!framed && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
