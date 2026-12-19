# Pota Live

Live EuroLeague, EuroCup and Turkish Basketball Super League (BSL) scores for **Meta Ray-Ban Display** glasses.

Built with the official [UI Toolkit for Meta Ray-Ban Display](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web) and the data layer of [Pota](https://github.com/Cafu1107/pota).

- Today's games, live ones first (falls back to tomorrow when today is empty)
- Game card: score, clock, points per quarter
- **Follow** a game: the glasses speaker reads the score at every break and at the final buzzer
- D-pad navigation, system Back, polling only while the app is on screen
- ~232 KB first load (gzip), under Meta's 300 KB budget

## Run

```sh
npm install
npm run build
npm run preview   # http://localhost:4173
```

Open it in Chrome with the Meta Ray-Ban Display Simulator extension, or at 600×600. Arrow keys = D-pad, Enter = pinch.

## License

GPL-3.0 (shares code with Pota).
