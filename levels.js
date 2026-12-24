// 30 fixed deals. Every seed was checked by the solver in engine.js and can be won without help cards.
// Level: [seed, goal type ("s" = streak of at least, "d" = at most this many draws), goal value, ro, en]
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
export const LEVELS = CHAPTERS.flatMap((c, chapter) =>
  c.levels.map(([seed, goal, value, ro, en], n) => ({ seed, goal, value, ro, en, chapter, n })),
);
