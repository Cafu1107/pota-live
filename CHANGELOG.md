# Changelog

## 0.8.0 (2026-12-25)

- **Runs and comebacks, spoken:** in a game you follow, the glasses tell you when a team scores ten or more points in a row and when a team that was fifteen or more down ties the game or takes the lead. A short note shows the score as well.
- **Halftime is halftime again:** breaks in EuroLeague and EuroCup games could be named after the next quarter ("End of Q3" at halftime), on screen and in spoken updates.
- **Screen readers:** a new score is read with both team names, points per quarter and the latest games are real tables, and crests next to a club's name are skipped.
- The launch download is 8 KB smaller: the code of the Turkish league that left in 0.6.0 is gone.
- Development: runs and comebacks are checked against the play-by-play of five recorded games.

## 0.7.1 (2026-12-23)

- **EuroLeague and EuroCup games that would not open:** their feed sometimes answers in XML instead of JSON for up to 30 seconds. The app now notices and asks again.
- **EuroLeague and EuroCup are back:** their feed started refusing everything that comes through the proxy ("too many requests"). When that happens the app now asks the feed directly.
- **Overtime in EuroLeague and EuroCup:** plays of the first overtime were labelled as the second, and shots from every overtime were put in the first. Both now carry the right period, also in games with several overtimes.
- An NBA, WNBA, college or NBL game that went to overtime now says "Final OT" on its own page too, not only in the list.
- Development: the data providers are tested on seven real recorded games, including live ones and a triple overtime. `scripts/record-fixture.mjs` records more.

## 0.7.0 (2026-12-23)

- **"How is the Lakers game going?":** an eighth voice tool, `game_summary`, tells the current run, comebacks, big leads and each team's top scorer along with the score.

## 0.6.0 (2026-12-23)

- **Scores at once:** the last score list is kept on the glasses and shown the moment the app opens, marked "SAVED 4 MIN AGO · UPDATING" until the fresh one arrives. Lists older than six hours, from a past day or for another league choice are not shown.
- **Never stuck on a dead link:** every request now gives up after 12 seconds. Before, a request that got no answer could freeze a live score without any error.
- After a failed refresh the app retries in 5, 10, 20, 40, then every 60 seconds, and at once when the connection comes back. When nothing answers, the games already on screen stay instead of being cleared.
- Opening another game or player no longer shows the previous one's data for a moment. At most 40 screens are kept in memory.
- Development: Vitest tests for the clutch rule, display order, period names, spoken updates, retries and the saved list (`npm test`); `npm run budget` checks the 300 KB launch size; CI runs typecheck, tests, build and budget on every push, and Pages only deploys when they pass. Dependabot keeps npm and Actions current (the glasses UI toolkit is updated by hand).
- **Turkish Super League removed:** its federation feed now blocks automated requests, so the league could only show errors. Saved favorites from it are dropped.
- **Choose your leagues:** Tables → Choose leagues switches leagues on and off. NBA, EuroLeague and EuroCup stay on by default; NBA G League, NCAA Men, NCAA Women, WNBA and Australia's NBL can be added. College leagues show scores only (their standings have some thirty conferences).
- When a league's feed does not answer, Today ends with a note naming it, and table, game, player and team screens say the feed is down (and retry) instead of "not found".
- **Meta AI can switch leagues:** a seventh voice tool, `leagues_set` ("show the NBL too"). Asking for scores in a league that is off now says so and offers to switch it on. The tools also know the new leagues by name.
- Men's college games are played in halves: the period grid, flow chart, plays and spoken updates now say H1 and H2 instead of four quarters.

## 0.5.0 (2026-12-20)

- **Favorites:** star teams and players. Your teams' games lead the Today list, carry a star and get their own Favorites tab with live games, recent results, teams and players.
- **Player profiles:** season averages, bio and the latest five games for any player on a roster or in your favorites.
- **Tappable leaders and crests:** game leaders open the player, crests on the Shots tab open the team.
- **Close-game alerts:** in the last two minutes, with five points or fewer between the teams, the glasses speak a heads-up for followed games and favorite clubs.
- **Ask Meta AI:** six WebMCP tools (scores, open a game, follow it, standings, favorites, what's on screen). They load only on glasses that offer WebMCP.
- **Faster launch:** a boot screen inside the HTML, screens loaded on demand, a service worker for the app's own files, and a first render split into short tasks.
- Fixes from Meta's simulator QA: PNG favicon, no page overflow, fewer requests and DOM nodes.

## 0.4.0 (2026-12-20)

- NBA added and listed first (visitors first, NBA court markings, East/West tables).
- Standings with playoff and play-in zones and last-five form; team pages with roster and schedule.
- Club colors read from the crest and lifted to 3:1 contrast on the dark display.
- Taps during page transitions and through the sub-navigation scrim no longer open things unseen.
- README, screenshots, add-to-glasses QR code and GitHub Pages deploy.

## 0.3.0 (2026-12-19)

- Broadcast-style score cards grouped by league.
- Game screen with Stats, Shots (shot chart) and Flow (score margin over the game) tabs.

## 0.2.0 (2026-12-19)

- Today / Results / Tables tabs, game detail, box score, player and play-by-play screens.

## 0.1.0 (2026-12-19)

- First version: live EuroLeague, EuroCup and Turkish BSL scores on Meta Ray-Ban Display, with spoken score updates for followed games.
