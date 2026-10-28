# How this app fits together

This guide grows with the app. Each step adds a section.

## Step 1: The foundation

### The tools

- **HTML, CSS and JavaScript** are still what the browser runs. Everything below is a way of writing them more comfortably.
- **TypeScript** (`.ts` and `.tsx` files) is JavaScript plus *types*: you write down what shape your data has, and mistakes like passing text where a number belongs are caught before the app runs.
- **React** lets you build the page out of *components*: functions that return a piece of the page. `.tsx` files let you write HTML-like tags straight inside TypeScript (this is called JSX).
- **Konva** (through `react-konva`) draws shapes on an HTML `<canvas>`. A design editor needs this, because ordinary HTML can't easily do drag handles, rotation, or snapping.
- **Vite** is the dev server and build tool. `npm run dev` serves the app with instant reloads; `npm run build` produces the finished files in `dist/`.
- **npm** downloads libraries. `package.json` lists them, and `package-lock.json` pins their exact versions.

### The files

| File | What it does |
| --- | --- |
| `index.html` | The single HTML page. It contains an empty `<div id="root">` and loads `src/main.tsx`. |
| `src/main.tsx` | Starts React and tells it to draw `<App />` inside that `root` div. |
| `src/App.tsx` | The page layout: top bar, left panel, workspace, right panel. |
| `src/App.css` | The layout's styles. It uses a CSS grid with named areas. |
| `src/index.css` | Page-wide styles and the colour variables. |
| `src/editor/card.ts` | The card's physical size in millimetres. |
| `src/editor/CardCanvas.tsx` | The canvas that draws the card. |
| `.github/workflows/` | Instructions GitHub runs automatically: one checks every pull request, the other publishes the site when `main` changes. |

### One idea worth knowing now: millimetres, not pixels

Everything on a card will be stored in **millimetres**. Pixels depend on the screen and zoom level; millimetres are what gets printed. `CardCanvas` takes a `pixelsPerMm` value and multiplies, so zooming later just means changing that one number.

### Try this yourself

1. Run `npm run dev` and open the app.
2. In `src/App.tsx`, change `pixelsPerMm={6}` to `pixelsPerMm={4}` and save. The card shrinks: you've just zoomed out.
3. In `src/editor/CardCanvas.tsx`, change `fill="#ffffff"` to another colour, like `"#f3e9d2"`.
4. In `src/editor/card.ts`, change the card to 70 × 120 mm (tarot size) and watch everything follow. Then change it back.
