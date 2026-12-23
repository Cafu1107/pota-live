# Contributing

Thanks for taking a look. Pota Live is a small one-person project, so issues and short pull requests are both welcome.

## The most useful thing you can send

**A report from real glasses.** The app is built and tested in the browser at 600×600 and in Meta's Ray-Ban Display simulator, but not yet on a real pair. If you own Meta Ray-Ban Display, open an issue with the [glasses report](https://github.com/cankaragoz11/pota-live/issues/new?template=glasses-report.yml) template: what felt slow, what was hard to read, what the D-pad or pinch did that you didn't expect.

## Bugs and ideas

- Wrong score, missing game, broken screen: use the [bug report](https://github.com/cankaragoz11/pota-live/issues/new?template=bug-report.yml) template and say which league and game.
- New league or feature: open an issue first so we can agree on it before you write code.

## Working on the code

```sh
npm install
npm run dev       # http://localhost:4173
npm run build     # type check + production build
```

Open the app in Chrome at 600×600 (or in Meta's simulator). Arrow keys are the D-pad, Enter is a pinch, Escape is Back.

A few rules the app keeps:

- Use the [UI Toolkit for Meta Ray-Ban Display](https://github.com/meta/meta-ray-ban-display-ui-toolkit-web) components and tokens. No custom back button: Back is the system gesture.
- Everything sits on black (the display is additive, black is transparent). Text and team colors need at least 3:1 contrast.
- Keep the launch bundle under Meta's 300 KB gzip limit. New screens go in their own lazy chunk (see `src/routes.tsx`).
- Every screen must be reachable and usable with the D-pad alone.

Scores come through the [Pota](https://github.com/cankaragoz11/pota) proxy, which only accepts requests from `localhost:4173` and the GitHub Pages site, so run the dev server on that port.

By contributing you agree that your work is released under the project's [GPL-3.0](LICENSE) license.
