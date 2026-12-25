<p align="center"><img src="docs/banner.png" alt="Pota Live: live basketball on Meta Ray-Ban Display" width="100%"></p>

# Pota Live

Live basketball scores for **Meta Ray-Ban Display** glasses: NBA, EuroLeague and EuroCup, on a 600×600 display you read while the game is on. NBA G League, NCAA, WNBA and Australia's NBL can be switched on too.

<p align="center">
  <a href="https://cankaragoz11.github.io/pota-live/"><img src="https://img.shields.io/badge/Open_the_app-cankaragoz11.github.io%2Fpota--live-e0592a?style=for-the-badge" alt="Open the app"></a>
</p>

<p align="center">
  <a href="https://github.com/cankaragoz11/pota-live/actions/workflows/pages.yml"><img src="https://github.com/cankaragoz11/pota-live/actions/workflows/pages.yml/badge.svg" alt="Deploy to GitHub Pages"></a>
  <a href="https://github.com/cankaragoz11/pota-live/releases/latest"><img src="https://img.shields.io/github/v/release/cankaragoz11/pota-live?color=2b6cb0" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/cankaragoz11/pota-live?color=555" alt="License: GPL-3.0"></a>
  <img src="https://img.shields.io/badge/Meta_Ray--Ban_Display-600%C3%97600-1877f2" alt="Meta Ray-Ban Display, 600×600">
  <img src="https://img.shields.io/badge/launch_bundle-%E2%89%88265_KB_gzip-2f855a" alt="Launch bundle about 265 KB gzip">
</p>

<p align="center"><img src="docs/demo.gif" alt="Opening a game, its stats and a player, adding him to favorites, all with the D-pad" width="400"></p>

> Built and tested in the browser at the glasses' 600×600 resolution. It has not been tried on a real pair of glasses yet. If you own one, I'd love to hear how it runs.

## Try it on your computer

No glasses needed. Opened as a plain web page, the app looks like a small dark square, so use Meta's simulator to see it the way the glasses show it:

1. Open the app in Chrome on a computer: **[cankaragoz11.github.io/pota-live](https://cankaragoz11.github.io/pota-live/)**
2. Install Meta's **[Ray-Ban Display Simulator](https://chromewebstore.google.com/detail/meta-ray-ban-display-simu/jpjlmmodokemlepklkdbimceggpbjcll)** extension from the Chrome Web Store. To keep its button in view, click the puzzle-piece icon in Chrome's toolbar and pin it.
3. Go back to the Pota Live tab and click the simulator's button to turn it on. The page becomes the glasses' 600×600 display, see-through where the app is black, over a background you can change.
4. Move around with the keyboard:

   | Key | On the glasses |
   |---|---|
   | Arrow keys | Thumb swipes (D-pad) |
   | Enter | Pinch (select) |
   | Escape | Back |

## Add it to your glasses

1. Open the **Meta AI** app on your phone, signed in with the account your glasses use.
2. Scan this code with the phone camera:

   <img src="docs/add-to-glasses-qr.png" alt="QR code that adds Pota Live to Meta Ray-Ban Display" width="180">

   Or add a web app by URL: `https://cankaragoz11.github.io/pota-live/`
3. Open **Pota Live** from the apps list on the glasses.

No store, account or sign-in needed. The app keeps only the games you follow, your favorites and a cache of team colors, on the device.

## What it does

| | |
|---|---|
| <img src="docs/screens/01-today.png" width="300"> | **Today:** every game, grouped by league, NBA first. Live games show the clock; finished ones dim the losing side. |
| <img src="docs/screens/02-game.png" width="300"> | **Game:** broadcast-style scoreboard, points per quarter, the last play. **Follow** a live game and the glasses speaker reads the score at every break. Close finishes (last two minutes, five points or fewer) get a spoken heads-up for followed games and favorite teams; a run of ten points or more and a comeback from fifteen down are announced for followed games. |
| <img src="docs/screens/03-stats.png" width="300"> | **Stats:** team comparison bars and game leaders with player photos. Pick a leader to open their page. |
| <img src="docs/screens/04-shots.png" width="300"> | **Shots:** shot charts on the right court (NBA or FIBA markings) with paint, mid-range and three-point splits. Pick a crest to open the team. |
| <img src="docs/screens/05-flow.png" width="300"> | **Flow:** score margin over the game, lead changes, ties and the latest plays. |
| <img src="docs/screens/06-player.png" width="300"> | **Player:** this game's line, shooting, season averages and bio, with Favorite and a link to the full profile. |
| <img src="docs/screens/07-table.png" width="300"> | **Tables:** standings with playoff and play-in zones, last-five form, or East/West tabs with games behind and streaks for the NBA. |
| | **Choose leagues** (at the end of Tables): switch leagues on and off. The four above are on by default; NBA G League, NCAA Men and Women, WNBA and NBL can be added. College leagues show scores only. |
| <img src="docs/screens/08-team.png" width="300"> | **Team:** record, form, next game, season averages, roster and schedule. |
| <img src="docs/screens/09-favorites.png" width="300"> | **Favorites:** star teams and players. Your teams' games lead the Today list and get their own tab with recent results. |
| <img src="docs/screens/10-profile.png" width="300"> | **Profile:** any player from a roster or your favorites: season averages, bio and the latest five games. |

## Ask Meta AI

On glasses with WebMCP turned on, Pota Live hands Meta AI eight tools, so you can ask instead of scrolling:

- *"Hey Meta, what's the Lakers score?"*
- *"How is the Lakers game going?"*: the run, comebacks and top scorers, not just the score
- *"Who's playing in the EuroLeague tonight?"*
- *"Show me the Fenerbahçe game"* and *"follow it"*
- *"Where are the Celtics in the standings?"*
- *"Add Real Madrid to my favorites."*

Each answer goes through the same screens and buttons as the D-pad, so what you hear is what the display shows. Clubs that play two competitions (Fenerbahçe, Anadolu Efes, Beşiktaş) are answered for both. The tools are a separate 5 KB file that only loads when the glasses offer WebMCP, so the first load stays the same for everyone else.

## Built for the glasses

- **[UI Toolkit for Meta Ray-Ban Display](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web)** components and tokens only, D-pad focus, system Back (no in-app back button, per Meta's guidelines).
- **Additive display:** black is transparent, so everything sits on black. Team colors come from the feed or are read from the club crest, then lifted until they pass 3:1 contrast on the dark surface.
- **Fast on a slow link:** a loading screen is in the HTML itself, so something shows within a fraction of a second: the app's styles and script never hold up that first frame, and the first render is split into short tasks. The launch script is about 265 KB gzip with styles (Meta's limit is 300 KB, and CI fails the build above it); every other screen is a 1–6 KB chunk fetched in idle time. A service worker keeps the app's own files on the device, so later launches load nothing but the scores. Measured on a simulated 500 Kbps / 150 ms link: first launch paints in 0.2 s and shows scores in about 6 s; later launches show the app in 0.1 s and the last saved scores at once, with fresh ones in about 1.3 s. A request that gets no answer gives up after 12 s and is retried, so a live score never freezes silently. Data is polled only while the app is on screen.
- **Input quirks handled:** taps during page transitions and taps through the sub-navigation scrim no longer open whatever is underneath, unseen. On scrolling pages the D-pad steps into links once they are on screen, after reading past the text above them.
- **Local conventions:** NBA games list the visitors first (BOS @ LAL); European games lead with the hosts.

## FAQ

<details>
<summary><b>I don't have the glasses. Can I still try it?</b></summary>

Yes. Follow [Try it on your computer](#try-it-on-your-computer): open the app in Chrome and turn on Meta's Ray-Ban Display Simulator extension. Without the extension it still works in any browser window of about 600×600, but you won't see how it looks over the real world.
</details>

<details>
<summary><b>Is it in Meta's app store?</b></summary>

Not yet. Glasses owners can already add any web app by URL or QR code in the Meta AI app, which is how Pota Live is installed today (see above).
</details>

<details>
<summary><b>Does it collect any data?</b></summary>

No. There is no account, no analytics and no server of its own. Followed games, favorites and team colors are stored on the device. Scores are fetched from public sports feeds through the Pota proxy.
</details>

<details>
<summary><b>A game or score is missing or wrong.</b></summary>

During live games the list refreshes every 15 seconds and an open game every 10 seconds, while the app is on screen; the feeds themselves can lag a little. If something stays wrong, please [open a bug report](https://github.com/cankaragoz11/pota-live/issues/new?template=bug-report.yml) with the league and the game.
</details>

<details>
<summary><b>Can I add another league?</b></summary>

Open an issue first. A league needs a public feed with live scores and box scores, and it has to fit the 300 KB launch budget.
</details>

## Run it locally

<details>
<summary>For developers</summary>

```sh
npm install
npm run build
npm run preview   # http://localhost:4173
```

Open it in Chrome at 600×600, or with Meta's Ray-Ban Display simulator. Arrow keys are the D-pad, Enter is a pinch, Escape is Back. See [CONTRIBUTING.md](CONTRIBUTING.md) for the rules the app keeps and [CHANGELOG.md](CHANGELOG.md) for what changed.
</details>

## Contributing

Tried it on real glasses? A [glasses report](https://github.com/cankaragoz11/pota-live/issues/new?template=glasses-report.yml) is the most useful thing you can send. Bugs and ideas are welcome too: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Data

Scores come from public sports feeds (ESPN, EuroLeague) through the proxy of [Pota](https://github.com/cankaragoz11/pota), the basketball site this app shares its data layer with. Pota Live is an independent project, not affiliated with or endorsed by Meta, the NBA, or Euroleague Basketball. Team names and logos belong to their owners.

## License

[GPL-3.0](LICENSE), as it shares code with Pota.
