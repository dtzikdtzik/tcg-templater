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

## Step 2: The template designer

### What you can do now

- Add **text, rectangles, ellipses and images** from the toolbar. Drag to move; use the handles to resize and rotate.
- **Snap to grid:** positions and edges jump to the grid (0.5, 1, 2 or 5 mm). Untick *Snap* to move freely. The dashed red line is the **print-safe area**: keep important things inside it.
- **Layers** (left): click to select, ↑/↓ to restack, ● to hide, 🔒 to lock. Locked elements ignore clicks on the canvas, which is handy for backgrounds and frames.
- **Properties** (right): exact numbers for position and size, plus colours, outlines and text settings. With nothing selected, it edits the template's name and background.
- **Undo/redo** (Ctrl+Z, Ctrl+Shift+Z), **duplicate** (Ctrl+D), **delete** (Delete), **nudge** (arrow keys, Shift for bigger steps).
- **Autosave** to the browser, plus **Save as file** / **Open…** for `.template.json` files you can keep or share.

### The new files

| File | What it does |
| --- | --- |
| `src/editor/types.ts` | Describes what a template and each kind of element look like, as TypeScript types. Start here. |
| `src/editor/elements.ts` | Creates new elements with default settings, and the starter template. |
| `src/editor/history.ts` | Undo and redo. |
| `src/editor/storage.ts` | Autosave, saving/opening files, and reading images. |
| `src/editor/snap.ts` | The one-line maths behind snapping. |
| `src/editor/ElementNode.tsx` | Draws one element and handles dragging and resizing it. |
| `src/editor/CardCanvas.tsx` | The card, its grid, and the selection handles. |
| `src/panels/` | The toolbar, Layers panel, Properties panel and their form fields. |
| `src/App.tsx` | Holds the template and connects everything together. Also the keyboard shortcuts. |

### Ideas worth knowing

**A template is just data.** Open a saved `.template.json` file in a text editor and you'll see a name, a background colour and a list of elements, each with numbers like `"x": 5, "width": 53`. Everything on screen is *drawn from* that data. To change the card, the app never edits the picture; it changes the data and React redraws. This is what will make bulk editing possible later: change the template, and every card made from it follows.

**State flows down, changes flow up.** `App.tsx` owns the template. It passes the data *down* to the panels and canvas as props, along with functions like `onChange`. When you drag something, the canvas calls `onChange`, App updates the data, and everything re-renders with the new values. No component secretly keeps its own copy.

**Never modify, always replace.** Notice code like `{ ...el, ...patch }`. The `...` ("spread") copies an object, and then the patch overrides some fields. We create a *new* template rather than editing the old one. That's what makes undo cheap: `history.ts` just keeps the old versions in a list.

**Millimetres, thanks to scaling.** The Konva stage is scaled by the zoom level, so inside the canvas, `1` means 1 mm. That's why `ElementNode` can use `el.x` and `el.width` directly with no conversions.

**Resizing is really stretching.** While you drag a handle, Konva stretches the element (`scaleX`, `scaleY`). When you let go, `handleTransformEnd` turns the stretch into a real width and height and resets the stretch to 1.

### Not in this step yet

- Editing text by double-clicking it on the card (use the Properties panel for now).
- Selecting several elements at once.
- The asset library and named fields, which are step 3.

### Try this yourself

1. In `src/editor/elements.ts`, change the default colours in `createElement`, then add a rectangle and see your colour.
2. In `src/panels/PropertiesPanel.tsx`, add a font to the `FONTS` list (try `'Palatino Linotype'` or `'Garamond'`).
3. In `src/panels/Toolbar.tsx`, add `0.25` to `GRID_STEPS`.
4. Harder: in `src/editor/CardCanvas.tsx`, `SAFE_MARGIN_MM` comes from `card.ts`. Add a second dashed line for a 5 mm "text-safe" margin.
