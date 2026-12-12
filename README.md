# FOXUDOKU

**A Sudoku game with a little fox, a lot of ways to play, and room to make it yours.**

Play on your own, race a friend on the same puzzle, or solve a board together in real time. FOXUDOKU includes 6×6 and 9×9 boards, several difficulty levels, daily progress, fox accessories and 14 interface languages.

<p align="center">
  <a href="https://foxudoku.web.app"><strong>Play FOXUDOKU →</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/oyun-acik.png" alt="FOXUDOKU game board in the light theme" width="390">
  &nbsp;&nbsp;
  <img src="docs/screenshots/oyun-koyu.png" alt="FOXUDOKU game board in the dark theme" width="390">
</p>

## Play your way

### Solo Sudoku

- Start a randomly generated **6×6 board with 2×3 boxes** or a classic **9×9 board**.
- Play at **Easy, Medium or Hard** difficulty. The web build lets you choose a board and difficulty; quick-start can also choose a random combination.
- Use the timer, undo and erase controls, and up to three hints. Three mistakes end the round.
- Use the keyboard: `1–9` to enter a number, arrow keys to move, `Backspace` to erase, `U` to undo and `H` for a hint.
- Turn on Relax mode to hide the timer, Hardcore mode to hide the mistake count, or vibration on supported devices.

### Duel

Race a friend to solve the **same puzzle**. Create or join a room with a code or link; both players start together after a 3–2–1 countdown. The first correct finish wins. Three mistakes lose the round, and a round can also end in a draw or a forfeit if the opponent disconnects.

- Play multiple rounds in the same room and request a rematch.
- See your opponent's progress and mistake count update during the game.
- Duel results are recorded in game history and appear in the separate Duel Record section.
- A solved win earns normal points and counts toward a streak. A forfeit win does not award points or extend the streak.
- Duel requires Google sign-in so the two players can be matched by account.

### Co-op

Work together on one shared puzzle in real time. Join with a room code or link, coordinate on the same board and see each player's entries in their own colour. The shared session keeps mistakes, hints, time and score together and resolves conflicting moves.

## Keep a streak and make it yours

- Track games, scores, daily streaks and best streaks, with a recent-activity chart and game history.
- Earn badges for **Quick Thinker**, **Perfect Choice**, **Sudoku Master**, **Completed**, 3-, 7- and 30-day streak milestones, and failed attempts.
- Score uses `base score − time × 2 − hints × 15`, with a minimum of 100 for a solved round; losses receive negative points.
- Spend earned fox coins in the shop on hats, glasses and scarves. Accessories layer over the original fox illustration.
- Choose orange, cyan, emerald or purple accents, with light, dark or system appearance. The default is a black AMOLED-style background with fox-orange accents.
- Select from 14 languages: Turkish, English, German, Spanish, French, Italian, Portuguese, Russian, Arabic, Chinese, Japanese, Korean, Dutch and Polish. Arabic includes right-to-left layout support.

## Sign in and sync across devices

You can play without an account; progress and settings stay in that browser's `localStorage`. Sign in with Google to sync across devices through Firebase and Firestore:

- Game history and statistics sync through `users/{uid}/game_stats`.
- Fox wallet data, unlocked themes and items, power-up inventory and settings sync with the account.
- Wallet fields are merged so progress earned on either device is retained; preferences use the most recently updated value.
- Duel rooms use Firestore to coordinate the shared session. A seeded puzzle generator gives both devices the same board and solution; server timestamps decide who finished first, and a 30-second heartbeat timeout can award a forfeit. Rematch requests expire after 60 seconds.

If Firebase configuration is missing, the game remains playable locally and the sign-in flow points to setup. For a deployed domain, add it to Firebase Authentication's authorized domains.

## Technology

| Area | Technology |
| --- | --- |
| App | React 19, TypeScript, Vite |
| Accounts and sync | Firebase Authentication, Cloud Firestore |
| Localization | i18next, React i18next |
| Testing | Vitest, Playwright |
| Other | PWA tooling, Lucide React, canvas-confetti |

The web app is the React + Vite counterpart to the Android game. Solo play is separate from the duel module (`src/duel/`) and co-op module (`src/coop/`), so the online modes can evolve without coupling their room logic to the core board controls.

The interface adapts to mobile, uses touch targets of at least 44 px, supports reduced-motion preferences, and can disable animations in settings.

## Run locally

```bash
git clone https://github.com/caganaydinoglu/foxudokuforweb.git
cd foxudokuforweb
npm install
npm run dev
```

To build and preview the production bundle:

```bash
npm run build
npm run preview
```

To configure Google sign-in and cloud sync, copy `.env.example` to `.env`, add the Firebase web configuration and restart the dev server. Keep `.env` out of version control. See [the Turkish development and setup guide](docs/GELISTIRME.md) for Firebase setup, Firestore rules, duel implementation notes and deployment guidance.

## Checks

```bash
npm test             # Vitest unit tests
npm run test:e2e     # Playwright end-to-end tests
npm run i18n:check   # translation key checks
npm run build        # TypeScript check, tests and production build
```

## Privacy and safety

- No sign-in is required for solo play; local progress stays in the browser.
- With Google sign-in enabled, game history, wallet and settings sync to the signed-in user's Firestore records. Firestore rules are intended to let a user access only their own records.
- The game includes a PIN-gated admin panel with email authorization, plus a legal information page covering privacy, terms, disclaimer, cookies and contact.
- In Duel, the puzzle solution is generated on the client, so a determined player could cheat. This is a known limitation of the current mode.

## Credits and license

Created by Çağan Aydınoğlu. © 2026. All rights reserved. See [`LICENSE`](LICENSE) for permitted use.
