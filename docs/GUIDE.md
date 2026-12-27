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

## Step 4: Cards and exports

### What you can do now

- Switch between **Design** and **Cards** at the top. Cards shows a table with one row per card and one column per field, and a live preview of the selected card.
- **+ New card** starts from the template's sample values. **Duplicate** and **Delete** work on the selected row. Undo works here too.
- **Change the template, and every card follows.** Recolour the name bar, move the cost, swap the frame: all cards update, because cards only store their field values.
- **Bulk editing with a spreadsheet:** *Export CSV*, edit in Excel, Google Sheets or LibreOffice, then *Import CSV*. Rows with a known `card id` update that card, and rows without one become new cards. Pictures are written by their library name (e.g. `Droplet`).
- **Export:** a single card or all cards as 300 dpi PNGs (all in one .zip), or **print sheets** as a PDF with 9 real-size cards per A4 or Letter page and crop marks for cutting.
- **Save as file** now saves the whole project (template + cards + the uploaded pictures they use) as a `.tcg.json` file. Older template files still open.

### The new files

| File | What it does |
| --- | --- |
| `src/project/types.ts` | A `Card` (just field values) and a `Project` (template + cards). |
| `src/project/cards.ts` | Creating cards, applying a card to the template, and CSV rows ⇄ cards. |
| `src/project/csv.ts` | Reading and writing CSV text. |
| `src/project/storage.ts` | Autosaving, opening and saving projects. |
| `src/render/shapes.ts` | Describes how each element is drawn. Used by both the editor and the exports. |
| `src/render/exportCards.ts` | Draws cards off-screen and builds the PNG, zip and PDF files. |
| `src/cards/CardsView.tsx` | The Cards screen. |

### Ideas worth knowing

**Separate the layout from the data.** A card is only `{ id, values: { [fieldId]: "Ember Drake", … } }`. To draw one, `applyCard()` takes the template and swaps each field's sample value for the card's value. That's why template changes reach every card. It's the same idea as a mail merge, or as HTML (structure) and CSS (looks).

**One source of truth for drawing.** In step 3, `ElementNode` decided how each shape looked. The exporter needs exactly the same pictures, but runs without React and off-screen. Rather than writing the drawing twice (and having the copies drift apart), `render/shapes.ts` now *describes* the shapes as plain data, and two small adapters turn those descriptions into react-konva components (editor) or Konva objects (export).

**Resolution.** On screen, a millimetre is a few pixels. For print, it's 300 dots per inch, about 11.8 pixels per mm. Because everything is stored in mm, exporting at print quality is just drawing with a bigger scale.

**Code splitting.** The PDF and zip libraries are big, and most visits never export. `CardsView` loads them with `import('../render/exportCards')` only when you first click an export button, so the app opens faster.

**Undo across everything.** The undo history now holds the whole project. Small helpers in `App.tsx` (`change` for the template, `changeCards` for cards) update just their part, so both screens share one undo button.

### Not in this step yet

- Bleed (artwork extending past the cut line) for professional printers.
- Tracking your cardbase across attributes (counts by type, cost curve, and so on). This is a natural next step now that cards are data.
- More than one template per project, decks, and the "testing ground".

### Try this yourself

1. In `src/render/draw.ts` (it was in `exportCards.ts` until step 6), change `PRINT_DPI` to 600 and export a PNG. Check the image size.
2. In `CardsView.tsx`, show the count of cards next to the “+ New card” button instead of under the table.
3. In `exportCards.ts`, the PDF uses 3 × 3 cards. On Letter landscape (279.4 × 215.9 mm) you could fit 4 × 2. Try adding a third paper option.
4. Harder: export a CSV, add a column called `Rarity`, and import it. You'll get a warning. Then add a *Rarity* text field to the template in Design, and import again.

## Step 5: Text styling and picture placeholders

### What you can do now

- **Style buttons** for text: **B**old, *I*talic, U̲nderline, S̶trike-through and **AA** (all capitals). A blue button means that style is on for the whole text box.
- **Style single words** by typing simple markers in the text: `**Flying**` becomes bold, `*flavour text*` becomes italic, and `__keyword__` is underlined. This works in card values too (in the Cards table and in CSV files), so rules text like `**Swift.** When this enters play, draw a card.` comes out right on every card. Type `\*` to show a real asterisk.
- **Vertical alignment** (top, middle, bottom), **line spacing** and **letter spacing**.
- **Effects:** an **outline** around the letters (great for text on top of artwork) and a soft **shadow**.
- More fonts, including a script font (*Brush Script MT*). Fonts come from your computer, so a font you don't have falls back to a default one.
- A warning appears in Properties when text doesn't fit its box.
- **+ Image now adds an empty picture box** instead of asking for a file. Until it has a picture, it shows its field name (or its element name), sized to fit the box. Pick a picture in Properties whenever you like, or press **No picture** to empty it again. Empty boxes are left blank in exports.

### The new file

| File | What it does |
| --- | --- |
| `src/render/textLayout.ts` | Reads the `**`/`*`/`__` markers and works out where every word goes. |

### Ideas worth knowing

**Doing the layout ourselves.** Until now, Konva wrapped text into lines for us. But a Konva text shape has one style for all of its letters, so it can't make one word bold. `layoutText()` now does the wrapping: it measures each word with the browser's canvas (`measureText`), fills each line until the next word wouldn't fit, then hands back a list of pieces like *"Swift." in bold at x = 0, y = 0*. `shapes.ts` turns each piece into its own small Konva text. Because the editor and the exporter both use `shapes.ts`, they still look identical.

**A tiny parser.** `parseInline()` walks through the text one character at a time and switches styles on and off when it meets a marker. Turning text into structured pieces like this is called *parsing*, and it's how every programming language, and Markdown, is read.

**Adding settings without breaking old files.** The new text settings are marked with `?` in `types.ts` (for example `underline?: boolean`), which means "may be missing". Old templates simply don't have them, and the drawing code uses a default (`el.lineHeight ?? 1` means "the line height, or 1 if there isn't one"). So no upgrade step was needed this time.

### Try this yourself

1. In the starter card, type `Gains __Flying__ and *Haste*.` into the rules text and watch the styles appear.
2. In `src/render/shapes.ts`, find `shadowOpacity: 0.6` and try `1`. Then try a bigger `shadowBlur`.
3. In `src/panels/PropertiesPanel.tsx`, add another font to the `FONTS` list (try `'Comic Sans MS'`).
4. Harder: in `textLayout.ts`, add a fourth marker, `~~strike~~`. You'll need a new style in `Run` and in `MARKERS`, and a small change in `textShapes()` in `shapes.ts`.

## Step 6: The asset designer

![The asset designer](asset-designer.png)

### What you can do now

- A third tab at the top, **Asset designer**, is where you draw your own icons, badges, banners and frames.
- Start from a size on the left: *Icon* (10 × 10 mm), *Badge* (20 × 20 mm), *Banner* (50 × 8 mm) or *Frame* (the whole card). You can change the size later.
- Draw with the same tools as the template designer: text, rectangles, ellipses, pictures from the library, layers, snap, undo and the keyboard shortcuts. Arrow keys nudge by 0.1 mm here, because designs are small.
- **New shape: + Polygon.** Triangles, diamonds, hexagons, and with *Star* ticked, stars with any number of points. It works in the template designer too.
- The background is **see-through** by default (shown as a checkerboard), so the card shows around your icon. Untick it for a solid colour.
- **Save to asset library** turns the design into a picture in the Icons or Frames section of the library. Change the design and click **Update in asset library**: every template and card using it updates, because they point at the picture's id, which stays the same.
- In the template designer's Assets tab, pictures you designed have a 🎨 button that takes you back to the design.
- **Download as PNG** saves the picture as a file.

### The new files

| File | What it does |
| --- | --- |
| `src/designer/types.ts` | What a design is: a name, a size, a background and elements. |
| `src/designer/presets.ts` | The starting sizes, and making or copying a design. |
| `src/designer/storage.ts` | Keeps designs in the browser's IndexedDB, next to the asset library. |
| `src/designer/useDesigns.ts` | Loads, autosaves and undoes your designs. |
| `src/designer/AssetDesigner.tsx` | The asset designer screen. |
| `src/designer/DesignsList.tsx` | The list of designs on the left. |
| `src/designer/DesignSettings.tsx` | Name, size, background and export on the right. |
| `src/render/draw.ts` | Draws elements into a picture. Moved out of `exportCards.ts` so both exports and the designer can use it. |

### Ideas worth knowing

**Reuse instead of rewrite.** The designer is mostly the template designer's parts (`CardCanvas`, `LayersPanel`, `PropertiesPanel`, `Toolbar`) pointed at different data. To make that work, `CardCanvas` learned to take an `area` (a size) instead of always drawing a 63 × 88 mm card, and `PropertiesPanel` got a `showFields` switch, since designs have no cards to fill in.

**The design and the picture are two things.** The design is the editable recipe (shapes and settings). The saved picture is a PNG in the library, which templates use. Each picture remembers which design it came from (`designId`), and that link is how "Update in asset library" knows which picture to replace.

**Pixels for small things.** At print quality (300 dpi), a 10 mm icon would only be 118 pixels wide, and blurry if you stretch it on a card. So designs are saved with at least 512 pixels on their longest side (see `sharpness()` in `AssetDesigner.tsx`).

**Drawing stars with maths.** `polygonPoints()` in `render/shapes.ts` walks around a circle and places a corner every `360° ÷ corners`. For a star, every other corner is pulled inwards by *Inner size*. Then the shape is stretched to fill its box.

**Portals.** The top bar belongs to `App`, but the designer's toolbar buttons need the designer's own functions. React's `createPortal` lets the designer draw its toolbar into a spot in the top bar while still being in charge of it.

### Not in this step yet

- Designs aren't included in **Save as file** yet. They stay in this browser; the saved pictures do travel with project files.
- Drawing free-form lines and curves (a pen tool), gradients, and see-through (opacity) settings for shapes.
- Saving designs as SVG, which stays sharp at any size.

### Try this yourself

1. In `src/designer/presets.ts`, add a preset for a 30 × 10 mm "Stat bar".
2. In `src/editor/elements.ts`, change the new polygon's default `sides` to 6 and `star` to `false`, so new polygons start as hexagons.
3. Design a mana symbol: a coloured circle, a white star on top, then save it and put it in your template's cost corner. Then change the circle's colour, click *Update in asset library*, and look at your cards.
4. Harder: add an *Opacity* setting to shapes. Konva shapes take an `opacity` from 0 to 1; you'll need to add it to the types, to `shapesFor()`, and to the Properties panel.

## Step 7: Keyboard shortcuts

### What you can do now

- Press **?** (or the **⌨** button at the top right) to see every shortcut. The list is always up to date, because it's made from the same list that runs them.
- Shortcuts work the same in the template designer and the asset designer. The only difference is that arrow keys nudge in smaller steps in the asset designer (0.1 mm, or 1 mm with Shift), because designs are small.
- **Add things** with a single letter: **T** text, **R** rectangle, **E** ellipse, **P** polygon or star, **I** picture.
- **Work on the selected element:** **Tab** / **Shift+Tab** to step through elements, arrow keys to nudge (hold **Shift** for 5 mm steps), **Ctrl+C / X / V** to copy, cut and paste (each paste lands a bit further down, so copies don't stack, and you can copy in one designer and paste in the other), **Ctrl+D** to duplicate, **Delete** to delete, **Ctrl+Shift+H** to hide, **Ctrl+Shift+L** to lock.
- **Layers:** **Ctrl+]** brings the element forward and **Ctrl+[** sends it backward. Add **Shift** to go all the way to the front or back.
- **Text:** **Ctrl+B / I / U** turn bold, italic and underline on or off for the whole text box. **Enter** jumps into the text box. Inside the box, select some words and press **Ctrl+B / I / U** to wrap just those words in `**`, `*` or `__`.
- **View:** **Ctrl+=** and **Ctrl+−** zoom, **Ctrl+0** fits the card to the window, **G** shows or hides the grid and **S** turns snapping on or off.
- **Anywhere:** **Ctrl+Z** undo, **Ctrl+Shift+Z** (or **Ctrl+Y**) redo, **Ctrl+S** save as file, **Ctrl+O** open, **Alt+1** / **Alt+2** / **Alt+3** to switch between Design, Cards and the Asset designer. (Save and Open don't apply in the asset designer, same as their buttons.)
- Buttons show their shortcut when you hover over them.

On a Mac, use **⌘ Cmd** wherever this says Ctrl, and **⌥ Option** for Alt. The app shows the Mac symbols for you.

Shortcuts pause while you type in a text box, so typing "Tree" doesn't add a text, a rectangle and two ellipses. Press **Esc** to leave the box, and they work again.

### The new files

| File | What it does |
| --- | --- |
| `src/shortcuts.ts` | Reads shortcuts written like `'Mod+Shift+Z'`, checks key presses against them, and turns them into labels like "Ctrl+Shift+Z" or "⌘⇧Z". |
| `src/editor/editorShortcuts.ts` | The shortcuts both designers share: adding, selecting, nudging, copy and paste, layers, text and view. |
| `src/panels/ShortcutsDialog.tsx` | The pop-up list of shortcuts. |

The app-wide ones (undo, save, switching tabs) are in `src/App.tsx`, under `// ----- Keyboard shortcuts -----`.

### Ideas worth knowing

**Describe it once, use it twice.** Each shortcut is a small object: which keys, what it's called, which heading it goes under, and a `run` function. The key listener and the pop-up list both read the same array. Before this, the shortcuts were a long chain of `if`s, and the button tooltips were typed by hand, so the two could easily drift apart. Keeping information in one place is often called a *single source of truth*.

**`e.key` versus `e.code`.** When you press a key, the browser tells you two things: `e.key` is the character it types (`'z'`, `'?'`), and `e.code` is the physical key (`'KeyZ'`, `'Digit1'`). Letters use `e.key`, so Ctrl+Z follows your keyboard layout. Digits and brackets use `e.code`, because holding Shift or Alt changes what they type (on a Mac, Alt+1 types `¡`).

**`preventDefault()`.** Many shortcuts already mean something to the browser: Ctrl+S saves the web page and Ctrl+O opens a file. Calling `e.preventDefault()` tells the browser "we've handled this one". A few keys, such as Ctrl+W (close tab) and Ctrl+T (new tab), belong to the browser and can't be taken over, which is why the app doesn't use them.

**One list, two designers.** `useEditorShortcuts()` doesn't know whether it's working on the card template or on a design. Each designer hands it an `Editor` object: its elements, what's selected, and functions like `changeElements` and `zoom`. That's the same trick the asset designer used to reuse `CardCanvas` and `PropertiesPanel`: write the code against a small description of what it needs, not against one particular screen.

**A ref to always see the latest list.** `useShortcuts` adds one key listener when the app starts. But the list of shortcuts changes on every render (for example, `enabled` depends on what's selected). The hook keeps the newest list in a *ref* (`useRef`), a box React lets you change without redrawing anything, and the listener always reads from that box.

### Try this yourself

1. In `src/editor/editorShortcuts.ts`, find the **Zoom to fit** shortcut and add a second way to press it: change `keys: ['Mod+0']` to `keys: ['Mod+0', 'F']`. Open the list with **?** and see it appear.
2. Add a shortcut of your own: **H** to hide or show the selected element. Copy the "Hide / show" line, and change its keys to `['H']`.
3. The template designer's nudge steps are 0.5 mm and 5 mm. Find `nudgeSteps: [0.5, 5]` in `src/App.tsx` and try `[1, 10]`.
4. Harder: add **Ctrl+Shift+V**, "paste in place", which puts the copy exactly on top of the original. (Hint: in `editorShortcuts.ts`, look at how `paste()` uses `offset`, and give `paste` a parameter.)

## Step 8: Icons inside text

![A rules text with flame, bolt and coin icons, and the icon picker open](inline-icons.png)

### What you can do now

- **Write a picture into text** by putting its name in curly brackets: `{Flame}{Flame}, {Bolt}: Deal 2 damage.` Any picture in the asset library works, built-in or your own, including ones you drew in the asset designer. The icon is as tall as the letters and sits in the line like a word, so it wraps along with the text.
- Names are forgiving: capitals, spaces and dashes don't matter, so `{Cost Badge}`, `{cost-badge}` and `{costbadge}` are all the same picture.
- **The ◆ Insert icon button** (under the text box in Properties, and above the table in Cards) opens a small window of pictures. Click one and its `{name}` is written where your cursor is. In Cards, click into a text cell first, so the app knows where to write.
- **Short codes:** hover over one of your own pictures in the asset library and click **#** to give it a short code, like `R`. Then `{R}` works too, which keeps rules text short. The code shows next to the name on the tile. (Built-in samples can't have codes, but you can use their names.)
- It works everywhere text does: per-card values in the Cards table, CSV files, the preview, and all exports. Saved project files now also bring along the pictures used as icons.
- Brackets that don't match any picture stay as ordinary text, so `{nope}` just shows `{nope}`. To show a real bracket in front of a name, type `\{Coin}`.

### The new files

| File | What it does |
| --- | --- |
| `src/render/icons.ts` | Finds the asset for a `{name}`, and works out which pictures a text needs. |
| `src/panels/IconPicker.tsx` | The ◆ Insert icon button and its window of pictures. |
| `src/panels/insertAtCursor.ts` | Writes text into a text box where the cursor is. |

### Ideas worth knowing

**One more kind of piece.** In Step 5, `parseInline()` turned text into *runs*: pieces of text with one style. An icon is now just another run, with an `icon` field holding the asset's id. The line-filling code in `layoutText()` barely had to change: it already placed pieces one after another, and now some of those pieces are 1 em wide pictures instead of words. `shapes.ts` then draws an image for those runs instead of letters. Giving the layout code a general idea (a "piece") instead of a specific one (a "word") is what made this small.

**Passing a function in.** `parseInline()` doesn't know about the asset library, and it shouldn't have to. Instead, it accepts an optional `findIcon` function: "give me a name, I'll give you an asset id, or nothing". `icons.ts` builds that function from the library. This keeps the text code simple, and it's why the same parser can still run without any library at all (for card titles, for example).

**Words made of several pieces.** Before, a line could break between any two pieces. That was fine for words, but `{Coin}.` would sometimes leave the full stop alone at the start of the next line. Now lines only break at spaces, and `wordWidth()` measures the whole "word" (icon, full stop and all) before deciding whether it fits.

**Loading pictures once.** The editor has to wait for each picture to load before it can draw it. `useImages()` in `src/editor/useImage.ts` keeps one shared `Map` of finished pictures, so an icon used fifty times across your cards is only loaded once. It stores the loaded pictures *outside* any component, which is why it survives when components are redrawn.

**Remembering a value without redrawing.** In the Cards view, "Insert icon" needs to know which text cell you were last typing in. That's kept in a *ref* (`useRef`), the same box from Step 7: changing it doesn't redraw the screen, which we don't need here.

### Try this yourself

1. In the starter card, type `{Heart}{Heart}{Heart}` into the rules text. Then make the text box narrower and watch the hearts wrap.
2. Icons are as tall as the font size. In `src/render/textLayout.ts`, change `ICON_SCALE = 1` to `1.3` and see them grow.
3. Upload or draw a small symbol, give it the short code `T` with the **#** button, and write `{T}: Draw a card.`
4. Harder: icons are drawn centred on the middle of the capital letters. In `textShapes()` in `src/render/shapes.ts`, find `iconTop` and change it so the bottom of each icon sits exactly on the baseline instead. (Hint: `baseline` is where the bottom of the letters is, measured from the top of the line.)

## Step 9: Drawing in the asset designer

### What you can do now

- The asset designer's top bar has three tools: **↖ Select** (V), **✎ Pen** (B) and **⌫ Eraser** (X). Esc goes back to Select.
- **Pen:** press and drag to draw. Choose the colour, size and smoothing on the right. Hold **Shift** for a straight line. Tick *Close and fill each stroke* to draw filled blobs, like a quick gem or flame.
- Every stroke becomes its own **Drawing** in Layers. Switch to Select and you can move it, resize it (the line stretches with its box), rotate it, recolour it, change its thickness, or delete it, like any other element.
- **Eraser:** drag across drawings to remove them. It removes whole strokes and leaves shapes and text alone. One drag is one undo step.

This is meant for quick drafts and small fixes. For detailed art, a real drawing app is still the better tool; upload the result as usual.

### The new files

| File | What it does |
| --- | --- |
| `src/designer/drawTools.tsx` | The pen and eraser: turning mouse movements into Drawing elements. |
| `src/designer/PenSettings.tsx` | The pen's settings in the right panel. |

`CardCanvas` learned about **tools** (`CanvasTool`): while one is active, pressing and dragging on the canvas goes to the tool instead of selecting and moving. There's a new element type, `path`, in `editor/types.ts`, drawn in `render/shapes.ts`.

### Ideas worth knowing

**Vector, not pixels.** A drawing isn't painted onto a picture. It's stored as the list of points your pen went through, and redrawn from those every time. That's why you can still change its colour or thickness after drawing it, and why it stays sharp when you zoom.

**Points as fractions.** Each point is stored as a fraction of the drawing's box: 0 is the left (or top) edge, 1 the right (or bottom). Resizing the box just changes what those fractions are multiplied by, so the drawing stretches without any extra work.

**Fewer points.** The mouse reports its position dozens of times a second. Points closer than about 2 screen pixels to the previous one are skipped, which keeps designs small without making lines look different.

**Smoothing.** Konva can draw a curve through the points instead of straight lines between them (its `tension` setting). That hides the wobble of a hand-drawn line.

### Try this yourself

1. In `src/designer/drawTools.tsx`, change `DEFAULT_PEN` so the pen starts red and 1 mm thick.
2. Draw a wobbly line with smoothing 0, then select it and raise *Smoothing* to 1. Compare.
3. In `drawTools.tsx`, change `2 / pixelsPerMm` to `10 / pixelsPerMm` and draw a circle. What happens, and why?
4. Harder: make the eraser also remove rectangles and ellipses. Look at the `erase()` function.

## Step 10: Sample styles, sample projects and landscape cards

### What you can do now

- The asset library has four new art styles, each with six icons, a card frame and a piece of sample art: **Gilded Arcana**, **Neon Circuit**, **Ink & Woodcut** and **Storybook Pastel**. Inside each library section they sit under small headings, after the original **Basic** samples. There's a new **Sample art** section too.
- The new icons work in text like the others: type `{Sun}`, `{Chip}`, `{Candle}` or `{Teacup}`.
- **New…** now opens a picker. Start from a blank card, the old starter frame, or one of four sample projects. Each sample comes with a finished template and three or four example cards. It replaces what you have open, but Ctrl+Z brings it back.
- With nothing selected, Properties has a new **Card** setting: *Portrait* (63 × 88 mm) or *Landscape* (88 × 63 mm). Exports and print sheets follow it; a landscape A4 sheet holds 8 cards.

### The new files

| File | What it does |
| --- | --- |
| `src/library/samples/<section>/<style>/` | The new SVG files, one folder per style. |
| `src/project/samples.ts` | The sample projects, written as code. |
| `src/panels/NewProjectDialog.tsx` | The "Start a new project" picker. |

`cardSize()` in `editor/card.ts` is now the one place that knows how big a card is. The canvas, exports and "add picture" all ask it instead of using 63 × 88 directly.

### Ideas worth knowing

**Frames with windows.** Each sample frame is one picture that covers the whole card, with see-through holes (the art window). The art goes in the layer *under* the frame, so the frame trims it to whatever shape the window is: an arch, a circle, a whole card. That's why the Storybook art looks round even though picture boxes are always rectangles.

**The frame can be a field.** In the Gilded sample, the frame is an image field. Each card picks the sapphire or crimson frame in the Cards table, so one template covers two card types.

**SVG is text.** Open any file in `src/library/samples/` in a text editor. The shapes are written out as `<path>`, `<circle>` and `<rect>` tags, with colours as `#rrggbb`. You can change a colour there and reload the app.

### Try this yourself

1. In `src/library/samples/icons/gilded/sun.svg`, change the gold `#e8b84a` to `#e85a4a`. What changes in the library?
2. Start from the Neon Circuit sample, open the Cards tab, and add a card. Write `{Energy}{Energy}` in its rules.
3. In `src/project/samples.ts`, add a fifth card to the Storybook sample. Then pick it from **New…**.
4. Harder: make your own style folder (say `samples/icons/pixel/`) and give it a nice name in `STYLES` in `src/library/builtins.ts`.

### Round two: five more styles

Five more styles joined the library and the **New…** picker: **Gazette** (a 1930s newspaper front page), **Comic** (classic superheroes), **Cozy Anime**, **Cartoon** and **Minimalist** (with a light and a dark frame). Each has six icons, a frame, a piece of sample art and a sample project.

A few tricks worth spotting in `src/project/samples.ts`:

- **Two columns of text** (Gazette) are just two text fields side by side.
- **A tilted title** (Comic) is a text element with a small `rotation`.
- **Text on notebook lines** (Cozy Anime): the rules text's `lineHeight` is picked so each line lands on a printed line of the frame.

Try this: start from the Minimalist sample, then swap its frame for *Dark Frame* from the library. Which text colours do you need to change so it stays readable?

## Step 11: Importing from Card Conjurer

### What you can do now

- **Import…** (top bar) brings in cards made with Card Conjurer and turns them into a project: a template plus one card per Card Conjurer card.
- From the Magic card maker (cardconjurer.app, or a copy running on your own computer): use "Download all saved cards" there, then import the `.cardconjurer` file. Pick several files at once to combine them; a card that's identical in two files is only kept once.
- From the newer cardconjurer.com: import the `.json` cards ("Save JSON"), plus the `.cct` template ("Save As Template") if you have it. Several cards from the same template become one project.
- Text boxes have a new **Shrink to fit** setting (under Line spacing). Text that's too long for its box gets smaller until it fits, the way Card Conjurer does it. Imported text boxes have it switched on.

### The new files

| File | What it does |
| --- | --- |
| `src/importers/cardconjurer/index.ts` | Looks at the files you picked and hands them to the right importer. |
| `src/importers/cardconjurer/legacy.ts` | Reads `.cardconjurer` files (the Magic card maker). |
| `src/importers/cardconjurer/modern.ts` | Reads cardconjurer.com cards. |
| `src/importers/cardconjurer/cct.ts` | Unpacks `.cct` template files. |
| `src/importers/cardconjurer/textCodes.ts` | Translates `{i}`, `{bold}`, `{line}`, `{u}` and friends into this app's text style. |
| `src/importers/cardconjurer/pictures.ts` | Downloads the pictures and draws with them. |
| `src/panels/ImportDialog.tsx` | The Import pop-up. |

### Ideas worth knowing

**Two apps, two ways of thinking.** In Card Conjurer, every card carries its whole look: which frame pictures are stacked up, where each text box sits. Here, cards share one template and only store their values. So the importer has to *split* each card into "the same on every card" (the template) and "different per card" (fields).

**Flattening.** A Magic frame in Card Conjurer is a stack of pictures: a frame, a crown, a power/toughness box, sometimes half of one colour and half of another (using "masks"). The importer draws each card's stack onto a canvas, once, and saves the result as one picture. Cards with the same stack share that picture. Look at `drawFrames()` in `legacy.ts`: it follows Card Conjurer's own drawing code step by step.

**Art stays where you put it.** Card Conjurer stores your art's zoom and position. Rather than recreating that with this app's fit modes, the importer draws the art onto a card-sized picture at exactly that zoom and position.

**Pictures come from the internet.** A `.cardconjurer` file only *names* its frames ("/img/frames/m15/regular/m15FrameU.png"). The Card Conjurer websites don't let other apps download them, but a public copy of Card Conjurer on GitHub does, so that's where they come from. Art you added by link is downloaded from that link; if the link is dead, the card gets an empty Art spot and the import tells you which ones.

**Some pictures ship with the app.** cardconjurer.com doesn't let other apps download anything, and there's no public copy of it. Its free (CC BY) templates are the exception: the Angular template's frames, stat boxes and mana symbols are saved inside the app, in `src/importers/cardconjurer/symbols/` and `templates/`. `builtinTemplates.ts` maps Card Conjurer's file names to those copies, so cards made with Angular (or High Fantasy, which uses the same symbols) import complete. The frames are saved at half size to keep the app small; they still print fine at normal card size.

**Binary files.** A `.cct` file isn't text: it's a "chunked" file, the same idea as WAV or AIFF audio files. `cct.ts` reads it byte by byte: a 4-letter name, a length, the data, repeat. It's a nice small example of reading a file format by hand.

### Try this yourself

1. Import a `.cardconjurer` file, then open the **Fields** tab. Which fields came from Card Conjurer's text boxes, and which are hidden?
2. In the Cards table, find a card whose rules text got smaller to fit. Turn off **Shrink to fit** on the Rules Text element in Design and see what happens.
3. In `textCodes.ts`, Card Conjurer's `{-}` becomes a long dash. Add a translation for `{bullet}` that turns into `•`.
4. Harder: imported text uses Georgia and Palatino because most computers don't have Magic's fonts. Find `fontFor()` in `legacy.ts` and try other fonts from the Font list in Properties.

## Step 12: Using the app on a phone

### What you can do now

- Open the app on a phone (or make your browser window narrow) and it rearranges itself for a small screen. Bigger screens look exactly as before.
- The card fills the screen. A bar along the bottom picks what slides up underneath it: **Layers**, **Assets**, **Fields** or **Properties** in Design, **Table** or **Preview & export** in Cards, and **Designs & layers** or **Properties** in the Asset designer. Tap the lit-up button again (or **Card**) to put the panel away.
- The card zooms to fit the space that's left whenever a panel slides up or down. **Pinch with two fingers** on the card to zoom in and out yourself.
- The toolbar is one row that scrolls sideways. **New… / Open… / Import… / Save as file** are folded behind the **☰** button.
- On touch screens the resize handles are bigger, buttons that used to appear only when you hover (like the layer arrows and the asset rename/delete buttons) are always shown, and the keyboard shortcuts button is hidden.
- A phone turned sideways shows the panel on the right instead of underneath.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/mobile.ts` | `usePhone()` (is this a phone-sized screen?), `usePinchZoom()` and `useFitWhen()`. |
| `src/App.css` | The "Phones" section at the end: the whole phone layout. |
| `src/App.tsx` | Remembers which panel is up, and draws the bottom bar and the ☰ menu. |
| `src/editor/CardCanvas.tsx` | Bigger resize handles on touch screens. |

### Ideas worth knowing

**Same panels, different places.** Nothing was copied to make a "phone version". The Layers, Assets and Properties panels are the very same ones; only CSS moves them. On a computer, CSS grid puts them in three columns. On a phone, a **media query** (`@media (max-width: 760px)`) switches the grid to one column, puts both panels into the same spot under the card, and hides whichever one isn't chosen. App.tsx only adds a class like `sheet-left` to say which one that is.

**Media queries can ask about more than width.** `(pointer: coarse)` means "a finger, not a mouse", and `(hover: none)` means "nothing can hover". That's how a big tablet gets bigger handles without getting the phone layout.

**`dvh` instead of `vh`.** On phones, `100vh` is the screen height *without* the browser's address bar, so the bottom of the page would hide behind it. `100dvh` ("dynamic") follows the bar as it appears and disappears.

**`minmax(0, 1fr)`.** A grid column normally refuses to get narrower than its widest content. The toolbar is wider than a phone, so the whole page got wider than the screen. `minmax(0, 1fr)` lets the column shrink, and the toolbar scrolls inside it instead.

**Pinch to zoom.** A pinch is two touches. `usePinchZoom` measures the distance between the fingers each time they move, and zooms by how much it changed. It calls `preventDefault()` so the browser doesn't zoom the whole page as well.

### Try this yourself

1. In your browser, press F12 and click the phone icon ("device toolbar") to try the app as different phones, including turned sideways.
2. In App.css, find `height: 48dvh` and change how tall the panels are when they slide up.
3. In `phoneNavItems()` in App.tsx, change the icons or labels of the bottom bar.
4. Harder: the phone layout starts at 760 pixels wide. Change it in **both** places (`PHONE_QUERY` in mobile.ts and the `@media` line in App.css) and see why they have to match.

## Step 13: Instructions inside the app

### What you can do now

- Click **📖 Instructions** in the top bar (or press **F1**) for a guide to using the app, with a page per topic: a ten-minute first set, templates, fields, text, the asset library, the asset designer, cards and spreadsheets, exporting and printing, files, and phones.
- A **Design advice** section has short pages on layout, colour (including how to choose a colour scheme for factions) and a design routine, each with links to tools and books.
- The Instructions remember the page you read last. On phones, a drop-down at the top picks the page.

This guide (GUIDE.md) is about how the code works. The in-app Instructions are about using the app, so the two don't repeat each other.

### The new files

| File | What it does |
| --- | --- |
| `src/help/topics.tsx` | Every page of the Instructions, written as JSX. |
| `src/help/HelpDialog.tsx` | The pop-up: the topic list, the page, and the ← / → buttons. |
| `src/help/HelpBits.tsx` | Small pieces for the pages: links that open in a new tab, and rows of colour swatches. |

### Ideas worth knowing

**Content as data.** Each page is an object in the `HELP_TOPICS` list with an `id`, a `title`, a `section` and a `body`. The dialog doesn't know anything about the pages themselves; it just lists them and shows the chosen one. Adding a page means adding one object, and it shows up in the list, the phone drop-down and the ← / → buttons automatically.

**JSX is just values.** `body` holds a piece of JSX (`<>…</>`), stored in a list like any other value, and only drawn when the dialog puts it on screen.

**Why two components in their own file?** React's "fast refresh" (the instant update while `npm run dev` runs) only works when a file exports either components or other things, not both. `topics.tsx` exports a list, so the little `Ref` and `Swatches` components live in `HelpBits.tsx`.

### Try this yourself

1. Add a new page to `HELP_TOPICS`, for example "House rules for my set", and open it in the app.
2. In the Colour page, change one of the `<Swatches colors={…}>` rows to the colours of your own factions.
3. In App.css, find `max-width: 1499px` and see when the "Instructions" label hides itself as you resize the window.

## Step 14: Rulebook, keywords and design notes

### What you can do now

- A fourth tab, **Rules** (Alt+4), holds your game's rulebook. The sections are listed on the left; **Start with an outline** gives you the chapters most card games have (Overview, Components, Setup, Turn structure, Card types, Winning). Add, rename, reorder and delete sections as you like.
- You write on the left and see the result on the right. The writing uses a small piece of **Markdown**: `# Heading`, `- bullet`, `1. step`, `> example box`, plus the same `**bold**`, `*italic*`, `__underline__` and `{Icon}` codes your cards use. **Formatting help** above the text lists them all.
- **Keywords** (under Glossary) explain words like "Flying" once. Wherever a keyword's name appears in your rules it becomes a link, **Used on N cards** lists every card that has it, and on the Cards tab the preview shows the reminder text of each keyword on the selected card. **Maybe keywords?** suggests words that are bold on your cards but not in the glossary yet.
- **✎ Note** in the top bar (or the **N** key, on any tab) opens a quick note. It's attached to what you're looking at: the selected element in Design, the selected card in Cards, or the open section or keyword in Rules. Tag notes (balance, wording, art, playtest, idea, or your own), and find them all on the right of the Rules tab. From there you can mark a note done, jump to what it's about, or copy it into the open rules section with **→ Rules**.
- **Download as Markdown** saves the rulebook as a text file that Word, Google Docs and note apps can open. **Print or save as PDF** prints only the rulebook, with icons; pick "Save as PDF" as the printer.
- Rules, keywords and notes are saved with the project (autosave and **Save as file**), and undo works for them too.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/project/types.ts` | The new `RuleSection`, `Keyword` and `Note` types, and three optional lists on `Project`. |
| `src/rules/model.ts` | Plain functions: finding keywords in text, which cards use which keyword, suggestions, note labels, Markdown export. |
| `src/rules/RichText.tsx` | Turns rules text into formatted text with icons and keyword links. |
| `src/rules/RulesView.tsx` | The Rules tab: sections, editor, glossary, notes panel and the print-only version. |
| `src/rules/QuickNoteDialog.tsx` | The quick note pop-up. |
| `src/rules/NotesList.tsx` | A list of notes, used on the Rules tab and under the card preview. |
| `src/rules/CardInfo.tsx` | The keywords and notes shown under the card preview on the Cards tab. |
| `src/project/storage.ts` | Saves and reads the three new lists, and packs icons used in the rules into the file. |
| `src/App.tsx` | The Rules tab, the ✎ Note button, the N and Alt+4 shortcuts, and jumping to what a note is about. |
| `src/help/topics.tsx` | A new Instructions page, "Rulebook, keywords and notes". |
| `src/App.css` | The "Rules tab" styles, print styles, and shorter tab names on phones (where ⌨ is now hidden to make room). |

### Ideas worth knowing

**Optional fields keep old files working.** `rules?: RuleSection[]` means "may be missing". Files saved before this step simply don't have it, and the code reads it as `project.rules ?? []` ("or an empty list"). No version number had to change.

**One source of truth, many views.** A keyword is stored once. The links in the rules, the "Used on N cards" list and the reminder text on the Cards tab are all *computed* from it every time, so they can never disagree. Rename a keyword and all of them follow.

**Regular expressions.** To find keywords, `keywordPattern()` builds one search pattern out of all their names, like `(Flying|First Strike)`. The `(?<!...)` and `(?!...)` parts say "no letter right before or after", so "Fly" doesn't match inside "Flying". The `i` flag ignores capitals.

**Print styles.** The rulebook for printing is always on the page, just hidden. A `@media print` rule in App.css hides everything else and shows it, only while printing. That's why printing gets real icons and fonts without a PDF library.

**Focus inside a pop-up.** A `<dialog>` puts the cursor on its first button when it opens. For the quick note that was the ✕ button, so typing a space closed it! The fix is to move focus to the text box ourselves right after `showModal()`.

### Try this yourself

1. Click **Start with an outline**, then write a turn structure that uses an icon code from your cards.
2. Add a keyword that appears on some of your cards and check **Used on N cards**. Click a card name to jump to it.
3. In Cards, select a card and press N. Write a note, tag it "balance", then find it on the Rules tab.
4. In `STARTER_TAGS` in `src/rules/model.ts`, change the tags every note offers.
5. Harder: in `readLine()` in RichText.tsx, add a new kind of line, for example `! text` for a warning box, and give it a style in App.css.

## Step 15: A new look ("Gallery") and the card strip

### What you can do now

- The app has a new look: warm paper colours, a deep teal accent, and two typefaces: **Inter** for everything you read and type, and **Fraunces**, a soft serif, for the app's name and big headings.
- In **Design** on a computer, the card is the star. The workspace fills the screen, and the panels and tools float over it as see-through "sheets". The tools sit in a pill above the card.
- The **card strip** along the bottom shows your cards drawn with the template you're editing. Click one to see the template with that card's words and pictures on the big canvas, step through with ‹ and ›, or click **Template** to go back. **Edit card** (or a double-click) opens the card in the Cards tab.
- Coming to Design now zooms the card to fit the space between the panels.
- Phones keep their own layout (from Step 12), with the new colours and fonts.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/index.css` | The new colours, sizes and fonts, all as variables in `:root`. |
| `src/App.css` | The "Gallery look" and "Card strip" sections, plus the restyled tabs, buttons and headings. |
| `src/panels/CardStrip.tsx` | The card strip. |
| `src/editor/CardCanvas.tsx` | A new `paddingMm` setting, so small previews can leave out the empty space around the card. |
| `src/App.tsx` | Remembers which card is previewed, adds the `gallery` class, and moves the tools into the floating pill on bigger screens. |
| `src/mobile.ts` | `useFitWhen` now works on any screen, not just phones. |
| `package.json` | Two new packages with the font files: `@fontsource-variable/inter` and `@fontsource-variable/fraunces`. |

### Ideas worth knowing

**Restyling with variables.** Almost every colour in App.css is written as `var(--accent)`, `var(--paper)` and so on. Changing the look mostly meant changing those values once in index.css. Try it: set `--accent` to `#b4381f` and the whole app turns brick red.

**Overlapping grid items.** The page is still a CSS grid with three columns. In the Gallery look the workspace is told to span all three (`grid-column: 1 / -1`), and the panels sit in the first and third columns of the *same* row, so they float on top of it. `z-index` decides what's in front. No `position: absolute` needed.

**Padding as a safe zone.** The workspace gets wide padding on the left, right and bottom, exactly where the panels and strip float. The card centres itself in what's left, and "Fit" measures that space with `getComputedStyle()`.

**Bundled fonts.** The font files come from npm packages instead of Google's servers, so the app looks the same offline and doesn't contact anyone when it starts. `@import '@fontsource-variable/inter'` at the top of index.css is all it takes; Vite copies the files into the build.

**The same card, many sizes.** Each little card in the strip is a normal `CardCanvas`, just at 1.1 pixels per millimetre and with `readOnly`. `applyCard()` (from Step 4) fills in the card's values, exactly like the Cards preview and the exports.

### Try this yourself

1. In `src/index.css`, change `--accent` and `--workspace` and watch the whole app follow.
2. In `CardStrip.tsx`, change `VISIBLE` to show more or fewer cards at once.
3. In `App.css`, find `.app.gallery .panel` and change `--radius-sheet` or the blur to make the sheets look different.
4. Harder: add a keyboard shortcut that steps to the next card in the strip (look at how `generalShortcuts` in App.tsx is built).

## Step 16: Switching themes (Gallery or Riso Print)

### What you can do now

- **Theme** in the top bar (in the ☰ menu on phones) switches the whole app between two looks:
  - **Gallery** (Step 15): calm warm whites, soft see-through panels, Inter and Fraunces.
  - **Riso Print**: like a print from a risograph machine. Cream paper with halftone dots, thick black outlines, solid offset shadows, teal and hot pink ink, Space Grotesk for text and chunky Archivo Black capitals for headings.
- Your choice is remembered in this browser. It's a preference, not part of the project, so it isn't saved in project files and doesn't change your cards or exports.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/theme.ts` | The list of themes and `useTheme()`, which remembers the choice and puts `data-theme="riso"` on the page's `<html>` tag. |
| `src/panels/ThemePicker.tsx` | The Theme drop-down. |
| `src/index.css` | The Riso colours and fonts, as a second set of the same variables. |
| `src/App.css` | "Riso Print theme: shapes" at the end: thick borders, offset shadows, stamped tabs, highlighter headings. Also the Theme picker's place in the top bar and the ☰ menu. |
| `src/App.tsx` | Uses `useTheme()` and shows the picker. |
| `package.json` | Two more font packages: `@fontsource-variable/space-grotesk` and `@fontsource/archivo-black`. |

### Ideas worth knowing

**One attribute switches everything.** `:root[data-theme='riso'] { --accent: …; }` only applies while `<html>` has `data-theme="riso"`. Since every rule in App.css reads colours from variables, changing that one attribute recolours the whole app at once. React never has to touch the styles of individual buttons.

**Specificity, and `:where()`.** When two CSS rules disagree, the more *specific* one wins: an id beats a class, a class beats a tag name, and on a tie the later rule wins. `[data-theme='riso'] button` would beat `.layers button` (an attribute counts like a class), giving the borderless layer rows thick borders. Wrapping it as `:where([data-theme='riso']) button` makes the attribute part count for nothing, so it only beats the plain `button` rule, and every button with its own look keeps it.

**Looks only, not layout.** The Riso rules change colours, borders, shadows and fonts, never sizes or positions. That keeps the phone layout (Step 12) working in both themes without a second copy of it. The one exception, smaller tabs on phones, sits in its own small media rule.

**Painting before the first frame.** `useTheme()` uses `useLayoutEffect`, which runs after React updates the page but *before* the browser draws it. A plain `useEffect` would run after the first frame, so for a split second the app would flash up in Gallery.

### Try this yourself

1. In index.css, change `--accent-2` (the pink) under the Riso section to yellow, `#ffd23f`.
2. Make the offset shadows bigger: change `--sheet-shadow` to `8px 8px 0 #1c1b19`.
3. Add a third theme: add `{ id: 'night', name: 'Night' }` to `THEMES` in theme.ts, then a `:root[data-theme='night']` block in index.css with dark colours. The picker shows it automatically.

## Step 17: The Table tab (a virtual prototyping table)

![The Table tab](table-tab.png)

### What you can do now

- A fifth tab, **Table** (<kbd>Alt</kbd>+<kbd>5</kbd>), is a card table to try your game on before printing anything.
- **Decks** are built from your cards with a number of copies each. On the table a deck is a face-down pile: click it to draw, drag its top card onto the table, shuffle it, or reset it. A deck with no cards in its list is an empty pile, like a discard pile, and can lie face up.
- **Zones** are named, coloured areas you draw on the table, such as "Battlefield" or "Graveyard".
- **Cards** on the table can be dragged, flipped face down, tapped (turned sideways) and put back into your hand or onto a pile. Your **hand** sits along the bottom.
- Everything is measured in millimetres, so cards and zones have their real sizes compared to each other.
- Undo works on the table, and the table is saved in the project (and in project files).

### The new and changed files

| File | What it does |
| --- | --- |
| `src/table/model.ts` | The table's data (zones, decks, cards lying on the table, your hand) and every change to it: `moveCard`, `draw`, `resetDeck`, `shuffled`… No React in here. |
| `src/table/TableView.tsx` | The tab itself: the panels, the hand, and turning presses into clicks, drags and drops. |
| `src/table/TableCanvas.tsx` | Draws the tabletop with Konva: zones, piles and cards. |
| `src/table/useCardImages.ts` | Draws each card once into a picture, so the table stays quick. |
| `src/table/shortcuts.ts` | The table's keys (D, S, F, T, H). |
| `src/project/types.ts`, `storage.ts` | The project gets an optional `table`, which is saved and loaded with the rest. |
| `src/App.tsx`, `App.css` | The new tab, its layout, and its phone buttons. |
| `src/help/topics.tsx` | A new Instructions page, "Trying your game on a table". |

### Ideas worth knowing

**Copies, not cards.** A card in the Cards tab is a *design*. A deck with "Goblin × 3" needs three physical copies that can be in three places at once. So each copy gets its own id (`CardCopy`) and points at its design with `cardId`. Change the design and every copy on the table changes with it.

**One move to rule them all.** Drawing, playing, discarding and picking a card back up are all the same thing: take a card from somewhere, put it somewhere else. `moveCard(table, from, to)` does exactly that, with three kinds of "from" (table, hand, top of a pile) and three kinds of "to". Every button and every drag ends up calling it.

**A fair shuffle.** `shuffled()` is the Fisher–Yates shuffle. The well-known shortcut `list.sort(() => Math.random() - 0.5)` looks random but isn't: some orders come up far more often than others. It's also why shuffling happens *before* the change is handed to Undo: redo then brings back the very same order.

**Clicks vs. drags.** Pressing a card doesn't move it straight away. The press is remembered as a "gesture"; if the pointer moves more than 4 pixels it becomes a drag, and if you let go before that it's a click (or a double-click, if it's the second click within 350 ms). That's how one card can be clicked, double-clicked and dragged without the three getting mixed up.

**Drawing once, showing many times.** A card has dozens of elements. Drawing all of them for 60 cards on every mouse move would be slow, so `useCardImages` draws each card once into a picture with the exporter's `renderDrawing`, and the table only moves pictures around. A cache keyed by the card's whole filled-in template means only cards that really changed are drawn again.

**The floating card.** While you drag, the card is a plain HTML element that follows the pointer above everything else (`position: fixed`). That lets it travel from the Konva tabletop into the HTML hand and back, which a Konva shape couldn't do.

### Try this yourself

1. In `model.ts`, change `ZONE_COLORS` to add your own colour to the zone colour buttons.
2. In `TableCanvas.tsx`, give `CardBack` a different colour or put a symbol in the middle.
3. In `starterTable()`, make the starter table also include a "Hand" zone.
4. Harder: add a "Draw 7" button next to Draw in the left panel. (Hint: call `draw()` seven times inside one `changeTable`, so it's a single Undo step.)

## Step 18: The Game tab (rules the table can follow)

![A game running on the Table](game-tab.png)

### What you can do now

- A sixth tab, **Game** (<kbd>Alt</kbd>+<kbd>6</kbd>), describes how your game is played, with menus instead of sentences: players and their decks, resources (Life, Mana…), which fields hold a card's cost and stats, limits, what everyone does when a game starts, and the phases of a turn.
- Cards and keywords get **abilities** built from 13 building blocks: draw, discard, gain / lose / set a resource, deal damage, change a stat, destroy, return to hand, tap, untap, untap all, shuffle. Each ability has a trigger: when played, when you use it, at the start of your turn, or when destroyed. A sentence under each one reads it back.
- On the **Table**, **▶ Start a game** shuffles, deals the starting hands and runs the turns. Playing a card pays its cost and sets off its abilities; effects that need a card ask you to click one; stats show on a tag under each card; a log lists everything.
- Breaking a rule (not enough Mana, too many cards in hand, an extra draw) shows a **warning**. Nothing is ever blocked.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/game/types.ts` | The shapes of a game setup (`GameSetup`), an effect, an ability, and a game in progress (`PlayState`). |
| `src/game/engine.ts` | The rules engine: starting a game, phases and turns, paying costs and running effects. Plain functions, no React. |
| `src/game/describe.ts` | Turns effects and abilities into sentences, for the editor and the log. |
| `src/game/defaults.ts` | The starter game, a new effect or ability with sensible settings, and reading a setup from a file. |
| `src/game/GameView.tsx` | The Game tab: the Setup and Turns pages and the abilities of each card and keyword. |
| `src/game/EffectsEditor.tsx` | A list of effects built from menus, used for abilities, phases and setup. |
| `src/table/GameBar.tsx` | The bar above the table while you play: turn, phases, resources, warnings, choices, log. |
| `src/table/model.ts` | Cards on the table can remember their owner and stat changes; waiting players' hands; the running game. |
| `src/table/TableView.tsx`, `TableCanvas.tsx` | Drawing and playing tell the engine; clicks answer "choose a card"; stat tags; abilities in the right panel. |
| `src/project/types.ts`, `storage.ts` | The project gets an optional `game`, saved with the rest. |
| `src/App.tsx`, `App.css`, `src/help/topics.tsx` | The new tab, its styles, and a new Instructions page, "Letting the table run your game". |

### Ideas worth knowing

**Data, not code.** An ability isn't a piece of program, it's data: `{ trigger: 'play', effects: [{ kind: 'draw', count: 2, who: 'you' }] }`. The engine has one bit of code per *kind* of effect, and any number of cards can combine them. That's why a card designer can make new abilities without programming, and also the limit: an ability that needs a new kind of effect needs new code in `apply()`.

**A union type with a `kind`.** `Effect` is written as "one of these shapes", each with its own `kind`. In a `switch (effect.kind)`, TypeScript knows which shape you're in, so inside `case 'damage':` it knows there's an `amount` and a `stat`. Add a new kind to the type and forget it in a `switch`, and TypeScript complains.

**A queue that can wait.** Effects run one by one from a queue (`runJobs`). When the next one needs you to pick a card, the engine simply stops and leaves the queue in the game state. Your click calls `choose()`, which does that effect and carries on with the rest. Because the queue is saved in the table, Undo works in the middle of an ability too.

**Warn, don't block.** A prototype changes all the time, and a strict referee would get in the way. So `pay()` either pays or adds a warning, and never refuses the move itself. You stay in charge; the engine only does the bookkeeping.

**Passing the table around.** There's still one hand tray. When the turn passes, `switchHand()` parks the current hand in `otherHands` and brings in the next player's, like handing the device to the next person.

### Try this yourself

1. In `starterGame()` in `defaults.ts`, change the starting Life to 30, or add a third player.
2. In `describe.ts`, change the wording of a trigger in `TRIGGER_LABELS`.
3. On the Game tab, give a keyword like "Haste" the ability "When played: untap this card", then play a card with that keyword.
4. Harder: add a new effect kind, `mill` ("put the top N cards of your deck into your discard pile"). Add it to `Effect` in `types.ts`, then follow TypeScript's complaints: `EFFECT_LABELS` and `describeEffect` in `describe.ts`, `defaultEffect` in `defaults.ts`, the settings and `OTHER_KINDS` in `EffectsEditor.tsx`, and a `case` in `apply()` in `engine.ts`.

## Step 19: Bot opponents (the groundwork)

![A bot's turn on the Table](bots.png)

### What you can do now

- On the Game tab, each player has a **Played by** menu: a person, or a bot.
- On the Table, a bot plays its turn on its own a moment after the turn passes to it (untick **Plays on its own** to stop that), or when you press **Play its turn**. Its cards go into its own strip of the first zone. One Undo takes the whole bot turn back.
- Two bots: **Simple** tries every move and keeps the best one; **Random** makes any move the rules allow. Two bots can play each other, which is handy for watching how your game flows.
- Bots follow your rules strictly (a person only gets warnings): they only play cards they can pay for, stay within the plays-per-turn limit and use each ability once a turn.

This is groundwork on purpose. A really good bot needs to know what *winning* means in your game and what's worth more than what, and that's best decided with a concrete game in hand.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/game/bots.ts` | Everything about bots: the list of moves a player may make (`legalActions`), doing one (`applyAction`), playing a whole turn (`playBotTurn`), scoring a position (`score`) and the two bots. |
| `src/game/types.ts` | A player can have a `bot`; the running game remembers which abilities were used this turn (`used`). |
| `src/game/engine.ts` | `activate()` records the ability in `used`; `endTurn()` clears it. |
| `src/game/GameView.tsx` | The **Played by** menu. |
| `src/table/GameBar.tsx` | The bot's row in the bar, and starting a bot's turn on its own. |
| `src/App.css`, `src/help/topics.tsx` | Styles for the bot row, and a "Bots" part on the Instructions page about the Game tab. |

### Ideas worth knowing

**The referee and the player are different code.** The engine (`engine.ts`) knows the rules and does the bookkeeping; a bot only *decides*. `legalActions()` hands the bot a menu of moves, the bot's `pick()` returns one, and `applyAction()` carries it out with the very same functions your clicks use. So a bot can't do anything a person couldn't, and a new bot is just a new `pick`.

**Trying moves for free.** The engine's functions never change the table they're given; they return a changed copy. That's what makes the Simple bot possible: it plays every move on a copy, looks at the result, and throws the copies away. If an effect then asks for a card ("deal 2 damage to a card you choose"), `settle()` picks the best card too, so the bot sees the whole result of the move.

**A score is an opinion.** `score()` turns a table into one number: your resources, cards and stats minus your opponents'. The `Weights` say what each thing is worth (a card in hand is half a point, each point of Mana half a point...). Those numbers are guesses that suit "typical" games. A real game will want its own, and probably a sense of winning: that's the first thing to add once there's a concrete game.

**Effects keyed on the turn, not on renders.** `GameBar` starts a bot when the turn number goes *up*, not whenever the bar re-draws. That way an Undo back into the bot's turn doesn't make it play again straight away, and you can keep undoing your own moves.

### Try this yourself

1. In `DEFAULT_WEIGHTS` in `bots.ts`, make `cardInHand` worth 2 and watch the Simple bot hold on to its cards.
2. In `randomBot`, change how often it passes (the `0.25`).
3. Set both players to bots, start a game and watch them play each other. Untick **Plays on its own** to pause.
4. Harder: write a third bot, "Big spender", that always plays the most expensive card it can (look at `costOf` in `engine.ts`), and add it to `BOTS`. It appears in the menu by itself.

## Step 20: Credits and licences for your pictures

![The Credits list](credits.png)

### What you can do now

- Every uploaded picture has a **©** button (hover it in Design › Assets). It opens a small form: who made the picture, the link where you found it, its **licence** (CC0, CC BY, CC BY-SA, CC BY-ND, CC BY-NC, Open Font License, bought, permission, your own work, or "not known yet"), the Creative Commons version, and a note. Under the licence, one line says what it asks of you, with a link to the official text.
- **Credits…** in the top bar (or © next to Upload…) lists the pictures this project uses, or the whole library, in three groups: "check before you sell or share", "must be credited" and "no credit needed".
- **Copy** gives the credit lines as text; **Put in rulebook** writes them into a *Credits* chapter on the Rules tab.
- Two new Instructions pages: "Credits and licences for your pictures" (how to use it) and, under Design advice, "Finding assets, and what licences mean" (where to find free art, and what CC0, BY, SA, ND and NC mean, with links to the official sources).

### The new and changed files

| File | What it does |
| --- | --- |
| `src/library/licenses.ts` | The list of licences: a label, a one-line summary, whether credit is needed, whether selling is fine, and the official link. |
| `src/library/credits.ts` | Sorts pictures into the three groups and writes a credit line for each. |
| `src/library/types.ts` | `Asset` gets an optional `credit` (author, source link, licence, version, note). |
| `src/project/usedAssets.ts` | Finds every picture a project uses. Moved out of `storage.ts`, which uses it to pack pictures into saved files. |
| `src/panels/CreditDialog.tsx` | The © form for one picture. |
| `src/panels/CreditsDialog.tsx` | The Credits list. |
| `src/panels/AssetGrid.tsx`, `AssetsPanel.tsx` | The © buttons. A dashed © means nothing is filled in yet. |
| `src/library/builtins.ts`, `src/designer/AssetDesigner.tsx`, `src/importers/cardconjurer/pictures.ts` | Built-in samples and your own drawings start as "my own work"; Card Conjurer imports start as "not known yet". |
| `src/App.tsx`, `App.css`, `src/help/topics.tsx` | Wiring, styles and the two Instructions pages. |

### Ideas worth knowing

**Optional fields keep old files working.** `credit` is optional (`credit?:`), and so is everything inside it. Libraries and project files from before this step simply have no credit, and the app treats that as "not known yet". No version bump, no conversion.

**One list, many uses.** The licence facts live in one array, `LICENSES`. The form's drop-down, the summaries, the grouping and the credit lines all read from it, so adding a licence means adding one entry.

**Two dialogs at once.** Clicking ✎ in the Credits list opens the © form on top of it. Both are `<dialog>`s opened with `showModal()`, and the browser stacks the newer one on top, so this needs no extra code.

### Try this yourself

1. In `licenses.ts`, change the summary of CC BY-ND to your own words, and see it in the © form.
2. In `credits.ts`, change `creditLine()` so the licence comes before the source.
3. Add a licence: Apache 2.0, used by a few Google Fonts. Add `'apache'` to `LicenseId` and an entry to `LICENSES` with the link `https://www.apache.org/licenses/LICENSE-2.0`.

## Step 21: Ember & Tide, a small playable example game

![Ember & Tide on the Table, two bots mid-game](ember-and-tide.png)

### What you can do now

- **New… › Ember & Tide (playable game)** gives you a complete little card game built on the Gilded Arcana cards: 24 cards in two decks (fiery **Ember** in crimson, defensive **Tide** in sapphire), a 7-chapter rulebook and three keywords on the Rules tab, the whole game set up on the Game tab, and both decks laid out on the Table. Press **Start a game** and play Ember against the Simple bot.
- The rules are a stripped-down mix of what most fantasy card games share: 20 Life, Crystals that grow by one a turn and fill your Mana, creatures with Attack and Defense, spells, relics, and the keywords **Guard**, **Flying** and **Swift**. Ember goes first; to make up for that, Ember starts with 25 Life and one more card, and Tide with 1 Crystal.
- **Cards can attack.** On the Game tab, *Attacking and winning* turns it on for any game: pick the attack stat, the stat that takes damage and the resource a hit on a player takes. A selected card on the Table gets **⚔ Attack** buttons (hit the opponent, or fight one of their cards). It taps, and can't attack the turn it was played unless it's Swift.
- **Games can be won.** Pick the resource that loses at 0 (Life), and whether drawing from an empty deck loses too. The bar shows the winner and a **Play again** button.
- **Bots are better opponents:** they attack (following Guard and Flying), discard down to the hand limit, play to win, and keep their hand hidden in the tray. **Worth to bots** on each resource tells them what matters.
- Smaller things: a **Fight a card** effect; **Set a resource** can copy another resource ("set your Mana to your Crystals"); each player can get **extra setup** of their own; damage can't destroy a card that has no Defense printed (spells and relics).

### The new and changed files

| File | What it does |
| --- | --- |
| `src/project/emberAndTide.ts` | The whole example game: the cards, their abilities, the rulebook, the glossary, the game setup and the table. A good file to read to see how the tabs fit together. |
| `src/project/samples.ts` | Adds it to the New… picker (it reuses the Gilded Arcana template). |
| `src/game/types.ts` | `Combat`, `loseAtZero`, `loseOnEmptyDeck`, `Resource.worth`, `Player.setup`, the `fight` effect, `set … from`, and `lost`/`winner` in the running game. |
| `src/game/engine.ts` | Attacking (`cantAttack`, `attackTargets`, `attackPlayer`, `attackCard`), fights, losing and winning (`lose`, `checkLosers`, `isOver`), `discardFromHand`. |
| `src/game/bots.ts` | Attack and discard moves, winning is worth everything, resource worth. |
| `src/game/GameView.tsx`, `EffectsEditor.tsx`, `describe.ts`, `defaults.ts` | The *Attacking and winning* section, *Worth to bots*, per-player extras, and the new effect settings. |
| `src/table/TableView.tsx`, `GameBar.tsx`, `model.ts` | Attack buttons, the hidden bot hand, the winner banner; a card remembers the turn it was played. |

### Ideas worth knowing

**Balancing with bots.** Two Simple bots played thousands of games against each other while this was built. At first the player going first won about 8 games in 10: with Mana that grows each turn, going first means always being one Crystal ahead. A bonus for each seat brought both seats and both decks to about 50/50. That's the "testing ground" idea in action: bots can't tell you if a game is *fun*, but they find lopsided rules fast.

**The attacker picks.** Real fantasy games let the defender block, which means asking the other player a question in the middle of your turn. Here the attacker chooses what to hit, and Guard gives the defender a say ahead of time. It keeps turns simple for the table and for bots.

**Spells are cards that destroy themselves.** A spell's ability starts with "destroy this card", so it goes to the discard pile before you pick its target.

### Try this yourself

1. On the Game tab, set Ember's *Played by* to the Simple bot as well and watch two bots play.
2. Give Shieldbearer 1 more Defense (Cards tab) and play a few games. Is Tide better now?
3. Add a new keyword to the glossary, like "Rally" ("when played, draw a card"), give it that ability on the Game tab's keyword page, and write it on a few cards.
4. Harder: design a third deck with the Gilded frames and add it to the Table as a new deck. Pick it for one player on the Game tab.

## Step 22: Public domain art (the Naturalist sample)

A new sample project, **Naturalist**, shows what a game can look like with no art budget: a field guide of creatures and plants, illustrated with plates from Ernst Haeckel's *Kunstformen der Natur* (Art Forms in Nature, 1904). Haeckel died in 1919, so the plates are **public domain**: copyright has run out, and anyone may use, crop and sell them. The frame and the habitat icons were drawn for the app.

- Pick **New… → Naturalist** to try it. Ten cards, each with a cropped plate, a Latin name and a small "after E. Haeckel, 1904 · plate 99" line.
- The art's © form already says where each picture came from: Ernst Haeckel, the Wikimedia Commons page, and the new licence **Public domain (copyright expired)**. **Credits…** lists them under "No credit needed", though crediting old artists is a nice gesture.

### The new and changed files

| File | What it does |
| --- | --- |
| `src/library/samples/art/naturalist/` | Ten crops of Haeckel plates, as JPGs (photos and scans compress far better as JPG than PNG). |
| `src/library/samples/frames/naturalist/`, `icons/naturalist/` | The specimen-card frame and six habitat icons ({Wave}, {Leaf}, {Feather}, {Moon}, {Spore}, {Shell}). |
| `src/library/sampleCredits.ts` | Credit details for the few built-in samples the app didn't draw, by asset id. |
| `src/library/builtins.ts` | Looks each sample up in `SAMPLE_CREDITS`, and falls back to "my own work". |
| `src/library/licenses.ts` | The new `public-domain` licence. |
| `src/project/samples.ts` | The Naturalist project. |

### Ideas worth knowing

**CC0 and public domain are not the same thing.** CC0 is a creator *giving up* their rights. Public domain by age means the rights *ran out*. Both let you do anything, but the dates differ by country: in the US, works published over 95 years ago; in the EU and UK, 70 years after the artist died. Haeckel passes both.

**Check every file, even on a good site.** One of the Haeckel files on Wikimedia Commons, "Haeckel Discomedusae.jpg", is a modern *photo* of a print, shared under CC BY 2.0, not the public domain scan. The page for each file says which it is.

### Try this yourself

1. In `samples.ts`, change a card's `plate` line, or swap two cards' `art`, and open the sample again.
2. Find another Haeckel plate on Wikimedia Commons, crop it to a 4:3 shape, drop it into `samples/art/naturalist/`, and add its credit to `sampleCredits.ts`.
