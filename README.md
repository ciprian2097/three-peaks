# Three Peaks

Joc de solitaire TriPeaks pentru telefon, instalabil ca aplicație (PWA). Merge și fără internet.

- Niveluri nesfârșite: primele 30 alese de mână, restul calculate din numărul nivelului, toate verificate că se pot câștiga
- „Dă-mi o carte”: cartea de care ai nevoie când ești blocat, nelimitat
- Indiciu, anulare nelimitată, provocări, hartă, salvare automată
- Română și engleză

Fără build: sunt fișiere statice. Local: `python3 -m http.server`, apoi `http://localhost:8000`.

Teste: `npm install && npm test`

După orice modificare: `npm run stamp`, altfel telefoanele cu jocul instalat nu primesc versiunea nouă.
