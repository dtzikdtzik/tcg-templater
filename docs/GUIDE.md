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

## Step 3: The asset library and fields

### What you can do now

- **Assets tab:** sample icons (cost badge, gem, sword, shield, heart, elements…) and frames/backgrounds. Click one to add it to the card, or drag it to a spot on the card. Frames and backgrounds fill the whole card.
- **Upload** your own pictures (PNG, JPG, WebP, GIF, SVG) with the Upload button, by dropping files on the Assets tab, or by dropping them straight onto the card. Hover an upload to rename (✎) or delete (✕) it.
- **Swap pictures:** select an image element and pick another picture in Properties. **Fit** decides what happens when the shapes differ: *contain* shows it all, *cover* fills the box and crops, *stretch* distorts.
- **Fields:** select a text or image element and tick **Changes per card**. Give it a name (like “Casting Cost”) and, for text, a kind: *text* or *number*. Fields get a badge in Layers.
- **Fields tab:** every field in one place, with its sample value. Typing there updates the card preview, which is a first taste of filling in a card in step 4.
- The starter template's name, cost, art, type, rules, attack and defense are already set up as fields.

### The new files

| File | What it does |
| --- | --- |
| `src/library/types.ts` | What an asset is: an id, name, category and picture. |
| `src/library/builtins.ts` | Finds the sample pictures in `src/library/samples/` automatically. |
| `src/library/samples/` | The sample pictures themselves, as SVG files. Drop more in! |
| `src/library/storage.ts` | Saves your uploads in IndexedDB, and reads image files. |
| `src/library/AssetsContext.ts` | Shares the library with the canvas through React *context*. |
| `src/panels/AssetsPanel.tsx`, `AssetGrid.tsx` | The Assets tab and its thumbnail grid. |
| `src/panels/FieldsPanel.tsx` | The Fields tab. |

### Ideas worth knowing

**Point at things, don't copy them.** In step 2, an image element stored the whole picture inside itself. Now it only stores an `assetId`, like `"builtin:icons/sword"`, and the picture lives once in the library. Templates stay small, the same picture can be used many times, and later, cards can share artwork without copying it. This is called a *reference*, and it's one of the most common ideas in programming.

**Upgrading old data.** Because the format changed, templates now carry a `version` number. `upgrade()` in `src/editor/storage.ts` converts version 1 templates (with pictures inside) into version 2 (pictures moved to the library). Real apps do this all the time, so people's old files keep working.

**Asynchronous code.** Reading a file or the database takes a moment, so those functions return a *Promise*, a value that arrives later. `await` pauses that function until it arrives, without freezing the page. Look at `addAssetToCard` in `App.tsx`: it waits for `measureImage` before it can work out the right size.

**Context.** The canvas elements need to look up pictures by id. Instead of passing the library through every layer of components, `App` wraps everything in `<AssetsContext.Provider>`, and any component inside can call `useAsset(id)`.

**Fields are just a label on an element.** A field is the optional `field: { name, kind }` on an element (see `types.ts`). The element still decides *where* and *how* it's drawn; the field says *this part changes per card*. In step 4, each card will store one value per field.

### Try this yourself

1. Add your own icon: save any `.svg` or `.png` into `src/library/samples/icons/` and reload. It appears in the library with a name made from the file name.
2. In `src/panels/AssetsPanel.tsx`, swap the order of the `SECTIONS` so Icons come first.
3. In `App.tsx`, `addAssetToCard` places new icons at 20 mm. Make it 12 mm.
4. Harder: in `FieldsPanel.tsx`, show a count at the top, like “7 fields”.
