<p align="center"><img src="docs/banner.png" alt="Pota Live: live basketball on Meta Ray-Ban Display" width="100%"></p>

# Pota Live

Live basketball scores for **Meta Ray-Ban Display** glasses: NBA, EuroLeague, EuroCup and the Turkish Basketball Super League, on a 600×600 display you read while the game is on.

**Live app:** https://cafu1107.github.io/pota-live/

<p align="center"><img src="docs/demo.gif" alt="Opening a game, its stats and a player, adding him to favorites, all with the D-pad" width="400"></p>

> Built and tested in the browser at the glasses' 600×600 resolution. It has not been tried on a real pair of glasses yet. If you own one, I'd love to hear how it runs.

## Add it to your glasses

1. Open the **Meta AI** app on your phone, signed in with the account your glasses use.
2. Scan this code with the phone camera:

   <img src="docs/add-to-glasses-qr.png" alt="QR code that adds Pota Live to Meta Ray-Ban Display" width="180">

   Or add a web app by URL: `https://cafu1107.github.io/pota-live/`
3. Open **Pota Live** from the apps list on the glasses.

No store, account or sign-in needed. The app keeps only the games you follow, your favorites and a cache of team colors, on the device.

## What it does

| | |
|---|---|
| <img src="docs/screens/01-today.png" width="300"> | **Today:** every game, grouped by league, NBA first. Live games show the clock; finished ones dim the losing side. |
| <img src="docs/screens/02-game.png" width="300"> | **Game:** broadcast-style scoreboard, points per quarter, the last play. **Follow** a live game and the glasses speaker reads the score at every break. Close finishes (last two minutes, five points or fewer) get a spoken heads-up for followed games and favorite teams. |
| <img src="docs/screens/03-stats.png" width="300"> | **Stats:** team comparison bars and game leaders with player photos. Pick a leader to open their page. |
| <img src="docs/screens/04-shots.png" width="300"> | **Shots:** shot charts on the right court (NBA or FIBA markings) with paint, mid-range and three-point splits. Pick a crest to open the team. |
| <img src="docs/screens/05-flow.png" width="300"> | **Flow:** score margin over the game, lead changes, ties and the latest plays. |
| <img src="docs/screens/06-player.png" width="300"> | **Player:** this game's line, shooting, season averages and bio, with Favorite and a link to the full profile. |
| <img src="docs/screens/07-table.png" width="300"> | **Tables:** standings with playoff and play-in zones, last-five form, or East/West tabs with games behind and streaks for the NBA. |
| <img src="docs/screens/08-team.png" width="300"> | **Team:** record, form, next game, season averages, roster and schedule. |
| <img src="docs/screens/09-favorites.png" width="300"> | **Favorites:** star teams and players. Your teams' games lead the Today list and get their own tab with recent results. |
| <img src="docs/screens/10-profile.png" width="300"> | **Profile:** any player from a roster or your favorites: season averages, bio and the latest five games. |

## Ask Meta AI

On glasses with WebMCP turned on, Pota Live hands Meta AI six tools, so you can ask instead of scrolling:

- *"Hey Meta, what's the Lakers score?"*
- *"Who's playing in the EuroLeague tonight?"*
- *"Show me the Fenerbahçe game"* and *"follow it"*
- *"Where are the Celtics in the standings?"*
- *"Add Real Madrid to my favorites."*

Each answer goes through the same screens and buttons as the D-pad, so what you hear is what the display shows. Clubs that play two competitions (Fenerbahçe, Anadolu Efes, Beşiktaş) are answered for both. The tools are a separate 5 KB file that only loads when the glasses offer WebMCP, so the first load stays the same for everyone else.

## Built for the glasses

- **[UI Toolkit for Meta Ray-Ban Display](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web)** components and tokens only, D-pad focus, system Back (no in-app back button, per Meta's guidelines).
- **Additive display:** black is transparent, so everything sits on black. Team colors come from the feed or are read from the club crest, then lifted until they pass 3:1 contrast on the dark surface.
- **Fast on a slow link:** a loading screen is in the HTML itself, so something shows within a fraction of a second: the app's styles and script never hold up that first frame, and the first render is split into short tasks. The launch script is about 250 KB gzip with styles (Meta's limit is 300 KB); every other screen is a 1–6 KB chunk fetched in idle time. A service worker keeps the app's own files on the device, so later launches load nothing but the scores. Measured on a simulated 500 Kbps / 150 ms link: first launch paints in 0.2 s and shows scores in about 6 s; later launches show the app in 0.1 s and scores in about 1.3 s. Data is polled only while the app is on screen.
- **Input quirks handled:** taps during page transitions and taps through the sub-navigation scrim no longer open whatever is underneath, unseen. On scrolling pages the D-pad steps into links once they are on screen, after reading past the text above them.
- **Local conventions:** NBA games list the visitors first (BOS @ LAL); European games lead with the hosts.

## Run it locally

```sh
npm install
npm run build
npm run preview   # http://localhost:4173
```

Open it in Chrome at 600×600, or with Meta's Ray-Ban Display simulator. Arrow keys are the D-pad, Enter is a pinch, Escape is Back.

## Data

Scores come from public sports feeds (ESPN, EuroLeague, the Turkish Basketball Federation) through the proxy of [Pota](https://github.com/Cafu1107/pota), the basketball site this app shares its data layer with. Pota Live is an independent project, not affiliated with or endorsed by Meta, the NBA, Euroleague Basketball or the TBF. Team names and logos belong to their owners.

## License

[GPL-3.0](LICENSE), as it shares code with Pota.
