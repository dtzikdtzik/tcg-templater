# TCG Templater

A browser app for designing trading-card-game card templates, cards, and decks.

![Cards made from a template](docs/step-4.png)

## What it does

1. **Design** a card template on a 63 × 88 mm canvas: text, shapes, icons and pictures, with snap to grid, layers and undo.
2. Mark the parts that change per card as **fields** (name, cost, art, rules…).
3. Switch to **Cards** to fill in one row per card, or edit them all in a spreadsheet via CSV.
4. **Export** print-ready PNGs (300 dpi) or PDF sheets with crop marks.
5. Draw your own icons, badges and frames in the **Asset designer**, and save them to the asset library.
6. Write your game's **Rules**, keep a **keyword glossary** that links to every card using each keyword, and jot down quick **design notes** (press N) about any card, template part or rule.
7. Try your game on a virtual **Table** before printing: build decks, draw a hand, and lay cards out in zones you draw yourself.
8. Describe how your game is played on the **Game** tab (players, resources, turn phases, card abilities built from menus), and the Table runs setup and turns, pays costs, carries out abilities and warns you when a move breaks a rule.

Change the template at any time and every card follows.

New to the app? Click **📖 Instructions** in the top bar (or press F1) for a how-to and some card design advice.

## Run it on your computer

You need [Node.js](https://nodejs.org) (version 22 or newer). Then, in this folder:

```sh
npm install   # download the libraries the app uses (once, or after they change)
npm run dev   # start the app; open the link it prints
```

While `npm run dev` is running, saving any file updates the page instantly.

## Other commands

- `npm run build` checks the code for type errors and builds the finished site into `dist/`.
- `npm run lint` looks for common mistakes.

New to the code? Start with [docs/GUIDE.md](docs/GUIDE.md).
