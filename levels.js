import { dealFrom, easeOf, randomFrom, replay, winningLine } from "./engine.js";

// Levels never run out. The first 30 are picked by hand; from 31 on, each one is computed from its number,
// so level 57 is the same deal on every phone. All of them can be won without help cards.
//
// The first 30 deals: every seed was checked by the solver in engine.js and can be won without help cards.
// [seed, goal type ("s" = streak of at least, "d" = at most this many draws), goal value, ro, en]
export const CHAPTERS = [
  {
    ro: ["Poiana Dimineții", "Ușor", "Leagă serii lungi. Asul prinde și Regele, și cartea 2."],
    en: ["Morning Glade", "Easy", "Build long runs. An ace links both the king and the 2."],
    sky: ["#f7b98b", "#fbe3bd"], hills: ["#d99a86", "#a9787f", "#6d8f6b", "#3f6b52"], sun: "#fff3d0",
    levels: [
      [1524, "s", 5, "Rouă", "Dew"],
      [1248, "s", 6, "Cărarea ierbii", "Grass path"],
      [1024, "s", 7, "Stâna veche", "Old sheepfold"],
      [2334, "d", 16, "Izvorul", "The spring"],
      [287, "s", 7, "Fânețe", "Hayfields"],
      [598, "d", 16, "Podul de lemn", "Wooden bridge"],
    ],
  },
  {
    ro: ["Pădurea de Brazi", "Mediu", "Când ai două variante, alege-o pe cea care întoarce o carte nouă."],
    en: ["Fir Forest", "Steady", "With two options, take the one that turns over a new card."],
    sky: ["#7fb7b0", "#d8ead2"], hills: ["#79a69c", "#4d8079", "#2f6059", "#1d443f"], sun: "#fffbe0",
    levels: [
      [636, "d", 20, "Umbra brazilor", "Fir shade"],
      [1674, "s", 7, "Ferigi", "Ferns"],
      [157, "d", 17, "Luminișul", "The clearing"],
      [1136, "s", 5, "Trunchiul despicat", "Split trunk"],
      [1900, "d", 14, "Cascada mică", "Little falls"],
      [2426, "s", 7, "Marginea pădurii", "Forest edge"],
    ],
  },
  {
    ro: ["Cheile Înguste", "Tactic", "Privește toate cele trei vârfuri: drumul trece des dintr-unul în altul."],
    en: ["Narrow Gorge", "Tactical", "Watch all three peaks: the way often crosses from one to another."],
    sky: ["#5d9fc4", "#f3dcc0"], hills: ["#c98d72", "#a9634f", "#7d4240", "#4f2b33"], sun: "#fff1d6",
    levels: [
      [1912, "s", 7, "Poarta de piatră", "Stone gate"],
      [628, "d", 17, "Ecoul", "The echo"],
      [450, "s", 7, "Puntea", "Footbridge"],
      [1915, "d", 17, "Peretele roșu", "Red wall"],
      [2360, "s", 7, "Grota", "The cave"],
      [46, "d", 21, "Ieșirea din chei", "Gorge exit"],
    ],
  },
  {
    ro: ["Amurg pe Creastă", "Greu", "O ramură greșită costă mai multe trageri. Verifică ce poate dezvălui."],
    en: ["Dusk on the Ridge", "Hard", "A wrong branch costs several draws. Check what it can reveal."],
    sky: ["#6b3f77", "#f08a62"], hills: ["#a8506d", "#74375f", "#4a2650", "#2c183a"], sun: "#ffd58c",
    levels: [
      [128, "d", 13, "Ultima rază", "Last ray"],
      [2484, "s", 7, "Șaua vântului", "Wind saddle"],
      [178, "d", 19, "Jarul", "Embers"],
      [1923, "s", 6, "Refugiul", "The hut"],
      [2254, "d", 14, "Creasta lungă", "Long ridge"],
      [719, "s", 7, "După apus", "After sunset"],
    ],
  },
  {
    ro: ["Vârful Stelelor", "Expert", "Compară următoarele două mutări și păstrează trageri pentru ultimul vârf."],
    en: ["Summit of Stars", "Expert", "Compare your next two moves and keep draws for the last peak."],
    sky: ["#101a45", "#4a5fa5"], stars: true, hills: ["#3d5191", "#2a3a74", "#1b2756", "#101838"], sun: "#f4f1dc",
    levels: [
      [880, "s", 7, "Prima stea", "First star"],
      [1071, "d", 21, "Zăpezi", "Snowfields"],
      [1731, "s", 6, "Carul Mare", "The Plough"],
      [1359, "d", 14, "Colțul umbrei", "Shadow notch"],
      [1789, "s", 7, "Calea Lactee", "Milky Way"],
      [615, "d", 20, "Cele trei vârfuri", "The three peaks"],
    ],
  },
];
const FIXED = CHAPTERS.flatMap((c, chapter) =>
  c.levels.map(([seed, goal, value, ro, en], n) => ({ seed, goal, value, ro, en, chapter, n })),
);

// Five more places. Chapters 6 to 10 use them, then all ten repeat with a number after the name.
const MORE = [
  {
    ro: ["Lacul Glaciar", "", "Înainte să tragi, caută o carte care descoperă două locuri deodată."],
    en: ["Glacier Lake", "", "Before drawing, look for a card that opens two places at once."],
    sky: ["#4fa3c7", "#dff3f0"], hills: ["#8fb9c9", "#5f93ad", "#3a7090", "#1e4a68"], sun: "#ffffff",
  },
  {
    ro: ["Pădurea de Aramă", "", "Curăță vârfurile pe rând sau împreună, dar nu lăsa unul întreg la final."],
    en: ["Copper Woods", "", "Clear the peaks one by one or together, but never leave a whole one for last."],
    sky: ["#e8a14f", "#fbe6b8"], hills: ["#cf8a52", "#b0603a", "#8a4029", "#57271f"], sun: "#fff6d2",
  },
  {
    ro: ["Creasta de Zăpadă", "", "Ține minte ce ai tras: cărțile rămase în pachet se pot ghici."],
    en: ["Snow Ridge", "", "Remember what you drew: the cards left in the stock can be guessed."],
    sky: ["#8c9bd0", "#f6d9dd"], hills: ["#b9b7d6", "#8f8fbd", "#66699c", "#3d4275"], sun: "#fff3e6",
  },
  {
    ro: ["Muntele de Foc", "", "O serie lungă nu e mereu cea mai bună. Contează ce rămâne pe masă."],
    en: ["Fire Mountain", "", "The longest run is not always best. What stays on the table matters."],
    sky: ["#5a1f3c", "#f0703f"], hills: ["#a83a35", "#7a2433", "#4f182c", "#2c0f20"], sun: "#ffd05c",
  },
  {
    ro: ["Aurora", "", "Când două cărți au aceeași valoare, joac-o pe cea care acoperă mai mult."],
    en: ["Aurora", "", "When two cards have the same rank, play the one that covers more."],
    sky: ["#0f2747", "#3fae9a"], hills: ["#2f7f85", "#215f70", "#164257", "#0c2438"], sun: "#e9fff4", stars: true,
  },
];
export const PLACES = [...CHAPTERS, ...MORE];
export const PER_CHAPTER = 6;
export const chapterOf = (i) => Math.floor(i / PER_CHAPTER);

export function chapterAt(k) {
  const place = PLACES[k % PLACES.length], lap = Math.floor(k / PLACES.length);
  if (k < CHAPTERS.length) return place;
  const named = (texts, label) => [lap ? `${texts[0]} ${lap + 1}` : texts[0], label, texts[2]];
  return { ...place, ro: named(place.ro, "De la mediu la greu"), en: named(place.en, "Medium to hard") };
}

// How easy each of the six levels of a chapter is, as a range for easeOf: a wave that ends with a hard one.
const WAVE = [[0.35, 0.65], [0.25, 0.45], [0.15, 0.35], [0.25, 0.5], [0.08, 0.25], [0.02, 0.12]];
const made = new Map();

/** Level by index (0 = level 1). Changing anything here would change levels people already played. */
export function levelAt(i) {
  if (i < FIXED.length) return FIXED[i];
  if (made.has(i)) return made.get(i);
  const n = i % PER_CHAPTER, [low, high] = WAVE[n];
  const random = randomFrom(Math.imul(i, 2654435761) ^ 0x3ea5);
  for (;;) {
    const seed = Math.floor(random() * 2 ** 31), deal = dealFrom(seed);
    const ease = easeOf(deal, random);
    if (ease < low || ease > high) continue;
    const start = replay(deal, []), line = winningLine(start, 40000);
    if (!line) continue;
    // The goal comes from a real winning line, so it can always be met.
    const end = replay(deal, line);
    const streak = end.best >= 5, draws = end.drawn <= 21;
    if (!streak && !draws) continue;
    const goal = streak && (i % 2 === 0 || !draws) ? "s" : "d";
    const level = { seed, goal, value: goal === "s" ? Math.min(end.best, 9) : end.drawn, chapter: chapterOf(i), n };
    made.set(i, level);
    return level;
  }
}
