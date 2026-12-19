# Pota Live

Live EuroLeague, EuroCup and Turkish Basketball Super League (BSL) scores for **Meta Ray-Ban Display** glasses.

Built with the official [UI Toolkit for Meta Ray-Ban Display](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web) and the data layer of [Pota](https://github.com/Cafu1107/pota).

- Tabs: **Today** (live first, falls back to tomorrow), **Results** (last two days), **Tables** (EuroLeague, EuroCup, BSL)
- Game screen: crests, big score, points per quarter, leaders, last play
- Box score with a tab per team (on-court players marked), player stat card, play-by-play, team card
- Game card: score, clock, points per quarter
- **Follow** a game: the glasses speaker reads the score at every break and at the final buzzer
- D-pad navigation, system Back, polling only while the app is on screen
- ~250 KB first load (gzip), under Meta's 300 KB budget

## Run

```sh
npm install
npm run build
npm run preview   # http://localhost:4173
```

Open it in Chrome with the Meta Ray-Ban Display Simulator extension, or at 600×600. Arrow keys = D-pad, Enter = pinch.

## License

GPL-3.0 (shares code with Pota).
