import type { ReactNode } from 'react'
import { Ref, Swatches } from './HelpBits'

// The pages of the in-app Instructions. Each topic is a title plus some
// ordinary JSX, so writing a page is like writing a bit of HTML.
//
// This is about *using* the app. How the code works is in docs/GUIDE.md.

export type HelpTopic = {
  id: string
  title: string
  // Which part of the list it sits in.
  section: 'Using the app' | 'Design advice'
  body: ReactNode
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'start',
    title: 'Your first set in ten minutes',
    section: 'Using the app',
    body: (
      <>
        <p>
          The app works in three steps: you design <strong>a template</strong>, you mark the parts that differ
          between cards (e.g. names, cost, rules, etc.) as <strong>fields</strong>, and then you fill in <strong>the individual cards</strong>. Changing the template later changes every card at once.
        </p>
        <ol>
          <li>Click <strong>New…</strong> in the top bar and pick a sample project, or <em>Starter frame</em> for a
            plain one.</li>
          <li>In <strong>Design</strong>, click things on the card and change them in <strong>Properties</strong> on
            the right. Try a new colour for the name bar.</li>
          <li>Open the <strong>Fields</strong> tab on the left. These are the parts that change per card: name, cost,
            art, rules and so on.</li>
          <li>Switch to <strong>Cards</strong> at the top. Click <strong>+ New card</strong> and type into its row.
            The preview on the right updates as you type.</li>
          <li>Go back to Design, move the cost somewhere else, and look at Cards again. Every card moved with it.</li>
          <li>Export from the right side of Cards: PNGs, or a PDF of print sheets.</li>
        </ol>
        <p>
          Don't like the look? <strong>Theme</strong> in the top bar (in the ☰ menu on phones) switches between
          <em> Gallery</em>, calm and light, and <em>Riso Print</em>, bold black outlines with teal and pink. It only
          changes the app around your cards, never the cards themselves.
        </p>
        <p className="help-note">
          Your work is saved in this browser automatically. That is handy but not a backup: use <strong>Save as
          file</strong> before clearing your browser data or switching computers.
        </p>
      </>
    ),
  },
  {
    id: 'template',
    title: 'Designing a template',
    section: 'Using the app',
    body: (
      <>
        <p>
          The template is the card's layout. Everything on it is an <strong>element</strong>: a text box, a shape
          (rectangle, ellipse, polygon or star) or a picture.
        </p>
        <h3>Moving things around</h3>
        <ul>
          <li>Drag to move, and use the handles to resize and rotate. Arrow keys nudge the selected element
            (hold <kbd>Shift</kbd> for bigger steps).</li>
          <li><strong>Snap</strong> makes edges jump to the grid. Pick the grid size next to it, or untick Snap to
            place things freely.</li>
          <li>The dashed red line is the <strong>safe area</strong>, 3 mm in from the edge. Printers and scissors
            aren't perfectly accurate, so keep text and icons inside it. Backgrounds and frames can run to the
            edge.</li>
          <li>For exact positions, type numbers in Properties. Everything is in millimetres, like the real card.</li>
        </ul>
        <h3>Layers</h3>
        <p>
          Elements lower in the <strong>Layers</strong> list are drawn first, so they sit behind the ones above.
          Use the arrows to restack, ● to hide something while you work, and 🔒 to lock it. A locked element ignores
          clicks on the card, which stops you from grabbing the background when you meant to grab the text on top.
        </p>
        <h3>Seeing your real cards while you design</h3>
        <p>
          Once a project has cards, the <strong>card strip</strong> along the bottom of Design shows them, drawn with
          the template you're working on. Click one to put it on the big canvas: you keep editing the template, but
          you see it with that card's name, art and text, so you can spot a name that's too long or rules that
          don't fit. Use ‹ and › to step through, <strong>Template</strong> to go back to the placeholder text, and
          <strong> Edit card</strong> (or double-click a card) to change its words in the Cards tab.
        </p>
        <p className="help-note">
          Moving, resizing and styling while previewing a card still changes the template, so every card follows.
          The card strip only shows on bigger screens.
        </p>
        <h3>The card itself</h3>
        <p>
          Click an empty spot (so nothing is selected) and Properties shows the template's own settings: its name,
          background colour, and <strong>Portrait</strong> (63 × 88 mm) or <strong>Landscape</strong> (88 × 63 mm).
        </p>
        <p className="help-note">
          Tip: build the frame first, lock it, and then add the text on top. Copy and paste (<kbd>Ctrl</kbd>+<kbd>C</kbd>
          / <kbd>V</kbd>) works between the template and the asset designer.
        </p>
      </>
    ),
  },
  {
    id: 'fields',
    title: 'Fields: what changes per card',
    section: 'Using the app',
    body: (
      <>
        <p>
          A field is a text or picture element whose content is different on every card. Select the element and tick
          <strong> Changes per card</strong> in Properties. The name becomes the
          column heading in the Cards table and in spreadsheets.
        </p>
        <ul>
          <li>For text, pick the kind: <em>text</em> or <em>number</em>. Numbers make it easier to keep stats tidy.</li>
          <li>What you type on the template becomes the <strong>sample value</strong>. New cards start with it, so
            make it something typical, like <code>2</code> for a cost.</li>
          <li>Picture fields can start empty. Empty picture boxes show their name while you work and are left blank
            in exports.</li>
          <li>The <strong>Fields</strong> tab on the left lists every field in one place.</li>
        </ul>
        <p>
          Everything that isn't a field is the same on all cards: the frame, labels like "ATK", fixed icons.
        </p>
        <p className="help-note">
          Think about fields the way you think about a card's stats: one field per thing a player reads. "Type
          line" as one field is simpler to fill in than separate fields for supertype, type and subtype, unless you
          want to sort or style them separately.
        </p>
      </>
    ),
  },
  {
    id: 'text',
    title: 'Text, keywords and icons in text',
    section: 'Using the app',
    body: (
      <>
        <p>
          Text boxes have the usual settings in Properties: font, size (in points), colour, alignment, line and
          letter spacing, an <strong>outline</strong> (good for text on top of art) and a <strong>shadow</strong>.
          The style buttons (<strong>B</strong>, <em>I</em>, U, S, AA) apply to the whole box.
        </p>
        <h3>Styling single words</h3>
        <p>Type simple markers around words, anywhere you type card text, including the Cards table and CSV files:</p>
        <ul>
          <li><code>**Flying**</code> becomes <strong>Flying</strong></li>
          <li><code>*flavour text*</code> becomes <em>flavour text</em></li>
          <li><code>__keyword__</code> is underlined</li>
          <li><code>\*</code> shows a real asterisk</li>
        </ul>
        <h3>Icons inside text</h3>
        <p>
          Put any picture's name in curly brackets and it appears inline, as tall as the letters:
          <code> {'{Flame}{Flame}, {Bolt}: Deal 2 damage.'}</code> Capitals, spaces and dashes don't matter. The
          <strong> ◆ Insert icon</strong> button writes the name for you at the cursor.
        </p>
        <p>
          For your own pictures you can set a <strong>short code</strong> (hover the picture in the asset library and
          click <strong>#</strong>). With code <code>R</code>, typing <code>{'{R}'}</code> is enough.
        </p>
        <h3>When text doesn't fit</h3>
        <p>
          Properties warns you when text overflows its box. Tick <strong>Shrink to fit</strong> and long text gets
          smaller until it fits, which is handy for rules boxes.
        </p>
      </>
    ),
  },
  {
    id: 'assets',
    title: 'The asset library',
    section: 'Using the app',
    body: (
      <>
        <p>
          The <strong>Assets</strong> tab in Design holds built-in icons, frames and sample
          art in several styles, plus your own uploads and designs. Click a picture to add it to the card, or drag it
          to the spot you want. Frames and backgrounds fill the whole card.
        </p>
        <ul>
          <li><strong>Upload…</strong>, or drop image files onto the Assets tab or straight onto the card. PNG, JPG,
            WebP, GIF and SVG work. Transparent PNG or SVG is best for icons.</li>
          <li>Hover one of your pictures to rename it (✎), give it a short code (#) or delete it (✕). Pictures you
            drew have a 🎨 button that opens them in the asset designer.</li>
          <li>To <strong>swap a picture</strong>, select the element and pick another one in Properties.
            <strong> Fit</strong> decides what happens when the shapes differ: <em>contain</em> shows all of it,
            <em> cover</em> fills the box and crops, <em>stretch</em> squashes it.</li>
          <li>Sections and style groups fold up; click a heading to open or close it.</li>
        </ul>
        <p className="help-note">
          Templates and cards point at a picture rather than copying it. Replace the picture, and every card
          that uses it changes too.
        </p>
      </>
    ),
  },
  {
    id: 'designer',
    title: 'Drawing your own icons and frames',
    section: 'Using the app',
    body: (
      <>
        <p>
          The <strong>Asset designer</strong> tab is a small drawing board for icons, badges, banners and frames.
        </p>
        <ul>
          <li>The background is see-through by default (the checkerboard), so your icon sits nicely on any card.</li>
          <li><strong>✎ Pen</strong> (<kbd>B</kbd>) draws freehand; hold <kbd>Shift</kbd> for a straight line.
            <strong> ⌫ Eraser</strong> (<kbd>X</kbd>) removes whole strokes. <strong>↖ Select</strong>
            (<kbd>V</kbd>) goes back to moving things.</li>
          <li><strong>Save to asset library</strong> turns the design into a picture. After changes, click
            <strong> Update in asset library</strong> and every card using it updates.</li>
          <li><strong>Download as PNG</strong> saves it as a file.</li>
        </ul>
        <p className="help-note">
          This is meant for symbols, badges, quick drafts and small fixes. For real card art, use a proper drawing or
          painting app and upload the result.
        </p>
      </>
    ),
  },
  {
    id: 'cards',
    title: 'Filling in cards and bulk editing',
    section: 'Using the app',
    body: (
      <>
        <p>
          <strong>Cards</strong> shows a table with one row per card and one column per field. Click a row to see
          it in the preview. <strong>+ New card</strong>, <strong>Duplicate</strong> and <strong>Delete</strong> work
          on the selected row, and undo works here too.
        </p>
        <h3>Working in a spreadsheet</h3>
        <p>For more than a handful of cards, a spreadsheet is often faster:</p>
        <ol>
          <li>Click <strong>Export CSV</strong> and open the file in Excel, Google Sheets or LibreOffice.</li>
          <li>Edit, sort, add rows. Write pictures by their library name, like <code>Droplet</code>.</li>
          <li>Save it as CSV and click <strong>Import CSV…</strong>. Rows that keep their <code>card id</code> update
            that card; rows without one become new cards.</li>
        </ol>
        <p className="help-note">
          A spreadsheet is also a good place to track your card pool: add a formula column to count cards per cost or
          per faction and spot gaps in your curve. Extra columns that don't match a field are skipped when you import
          (the app tells you which), so your notes can live right next to the cards.
        </p>
        <h3>Changing many cards at once</h3>
        <p>
          Anything that's part of the template (frame, colours, positions, fonts) changes on all cards when you change
          it in Design. 
        </p>
      </>
    ),
  },
  {
    id: 'export',
    title: 'Exporting and printing',
    section: 'Using the app',
    body: (
      <>
        <p>The export buttons are on the right side of the Cards tab:</p>
        <ul>
          <li><strong>This card as PNG</strong> and <strong>All cards as PNGs (.zip)</strong>: 300 dpi images, good
            for print shops, sharing online, or tabletop simulators.</li>
          <li><strong>Print sheets (PDF)</strong>: real-size cards on A4 or Letter, with crop marks for cutting.
            Portrait cards fit 9 on a page.</li>
        </ul>
        <h3>Printing at home</h3>
        <ul>
          <li>In the print window, choose <strong>actual size</strong> or <strong>100%</strong>, not "fit to page", or
            the cards come out a little small.</li>
          <li>Print one sheet first and check it against a real card or sleeve.</li>
          <li>Thin paper in a sleeve in front of an old common card makes a sturdy playtest card.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'rules',
    title: 'Rulebook, keywords and notes',
    section: 'Using the app',
    body: (
      <>
        <p>
          The <strong>Rules</strong> tab (<kbd>Alt</kbd>+<kbd>4</kbd>) keeps your game's rules next to its cards.
        </p>
        <h3>Writing the rules</h3>
        <ul>
          <li>Click <strong>Start with an outline</strong> for the usual chapters (Setup, Turn structure, Winning…),
            or <strong>+ Section</strong> for an empty one. Use ↑ and ↓ to reorder them.</li>
          <li>Write on the left and see the result on the right. Start a line with <code>#</code> for a heading,
            <code>-</code> for a bullet, <code>1.</code> for a numbered step, or <code>&gt;</code> for an example box.
            Bold, italic and <code>{'{Icon}'}</code> codes work just like on cards.</li>
          <li><strong>Download as Markdown</strong> gives you a text file for Word or Google Docs.
            <strong> Print or save as PDF</strong> prints only the rulebook.</li>
        </ul>
        <h3>Keywords</h3>
        <ul>
          <li>Under <strong>Glossary → Keywords</strong>, explain each keyword once, like "Flying: can only be blocked
            by Flying units".</li>
          <li>Keywords in your rules become links. <strong>Used on N cards</strong> lists every card with that
            keyword, and the Cards tab shows the reminder text under the preview.</li>
          <li><strong>Maybe keywords?</strong> lists words that are bold on your cards but not in the glossary yet.</li>
        </ul>
        <h3>Quick notes</h3>
        <p>
          Press <kbd>N</kbd> or click <strong>✎ Note</strong> on any tab to jot something down without stopping. The
          note is attached to what you're looking at: the selected card, template element, rules section or
          keyword. Add tags like <em>balance</em> or <em>playtest</em>. All notes are listed on the right of the Rules
          tab, where you can tick them off, jump to what they're about, or copy one into the rules with
          <strong> → Rules</strong>.
        </p>
      </>
    ),
  },
  {
    id: 'table',
    title: 'Trying your game on a table',
    section: 'Using the app',
    body: (
      <>
        <p>
          The <strong>Table</strong> tab (<kbd>Alt</kbd>+<kbd>5</kbd>) is a virtual card table. Use it to see how your
          game looks and feels in play before you print prototypes. Nothing is enforced: you move everything by hand,
          like on a real table, unless you describe your game on the <strong>Game</strong> tab and start a game (see
          “Letting the table run your game”).
        </p>
        <h3>Setting up</h3>
        <ul>
          <li>Click <strong>Set up the table</strong> the first time. You get one deck with one copy of each card, a
            discard pile and a play area.</li>
          <li><strong>Decks:</strong> click a deck's name on the left, then set how many copies of each card it holds
            on the right. Click <strong>Reset deck</strong> to use the new list. <strong>+ Pile</strong> makes an
            empty face-up pile, for discards, exile and the like.</li>
          <li><strong>Zones</strong> are named, coloured areas such as "Hand", "Battlefield" or "Graveyard". Drag a
            zone's name tab to move it, and its corner to resize it.</li>
          <li>Drag a deck's name tag to move the deck.</li>
        </ul>
        <h3>Playing</h3>
        <ul>
          <li>Click a deck (or press <kbd>D</kbd>) to draw into your hand along the bottom. Press <kbd>S</kbd> to
            shuffle.</li>
          <li>Drag cards anywhere: from a deck onto the table, from your hand to the table, onto a pile, or back into
            your hand.</li>
          <li>Double-click a card (or press <kbd>F</kbd>) to flip it. Press <kbd>T</kbd> to tap it (turn it sideways)
            and <kbd>H</kbd> to take it back into your hand. Double-click a card in your hand to play it.</li>
          <li>Point at any card to see it up close on the right.</li>
          <li>Drag the empty table to look around, and scroll (or use − and +) to zoom. <strong>Fit</strong> shows
            everything.</li>
          <li><strong>Reset table</strong> puts every card back in its deck and shuffles.</li>
        </ul>
        <p className="help-note">
          Undo works on the table too, so a misplaced card is one <kbd>Ctrl</kbd>+<kbd>Z</kbd> away. The table is
          saved with your project file. Cards are shown at their real size compared to the zones, so a zone sized for
          five cards really holds five printed cards.
        </p>
      </>
    ),
  },
  {
    id: 'game',
    title: 'Letting the table run your game',
    section: 'Using the app',
    body: (
      <>
        <p>
          The <strong>Game</strong> tab (<kbd>Alt</kbd>+<kbd>6</kbd>) is where you teach the app how your game is
          played, using menus instead of sentences. The <strong>Table</strong> can then deal the starting hands, run
          the turns, pay costs and carry out card abilities. It never blocks a move: when something breaks one of your
          rules, it shows a warning and you decide.
        </p>
        <h3>Setup</h3>
        <ul>
          <li>Click <strong>Start with a basic game</strong> to get two players, 20 Life, Mana that grows by one each
            turn and a starting hand of five. Change any of it.</li>
          <li><strong>Players:</strong> each one's deck and discard pile. Players can share a deck.</li>
          <li><strong>Resources</strong> are what players have an amount of: Life, Mana, Gold…</li>
          <li><strong>Costs and stats:</strong> pick the field that holds a card's cost and what pays for it, and the
            fields that hold numbers like Attack or Health. A stat marked <em>Destroyed at 0</em> sends the card to the
            discard pile when damage brings it to 0.</li>
          <li><strong>Limits</strong> (hand size, draws and plays per turn) only cause warnings. 0 means no limit.</li>
          <li><strong>At the start of a game</strong> is what every player does once, like “draw 5 cards”.</li>
        </ul>
        <h3>Turns and phases</h3>
        <p>
          A turn is a list of phases, like Start, Main and End. A phase's effects happen as it starts, for example
          “untap all your cards, then draw 1 card”. The rest of the phase is yours to play by hand.
        </p>
        <h3>Abilities</h3>
        <ul>
          <li>Pick a card on the left and click <strong>+ Ability</strong>. Choose <em>when</em> it happens (when
            played, when you use it, at the start of your turn, when destroyed) and build <em>what</em> happens from
            effects: draw, discard, gain, lose or set a resource, deal damage, change a stat, destroy, return to hand,
            tap, untap, untap all, shuffle.</li>
          <li>The sentence under each ability reads back what you built.</li>
          <li>Abilities on a <strong>keyword</strong> (from the Rules glossary) belong to every card with that keyword
            in its text. Write “Flying” once and every flier has it.</li>
        </ul>
        <h3>Playing</h3>
        <ul>
          <li>On the Table, click <strong>▶ Start a game</strong>. Every card goes back to its deck, the decks are
            shuffled and the hands are dealt.</li>
          <li>The bar above the table shows whose turn it is, the phases and everyone's resources, with − and + to fix
            any number by hand. <strong>Next</strong> moves to the next phase; after the last one the turn passes.</li>
          <li>With more than one player, the hand tray shows the hand of the player whose turn it is. The others wait
            and slide in on their turn.</li>
          <li>Playing a card from your hand pays its cost and sets off its “when played” abilities. When an effect needs
            a card, the bar asks you to click one (or a card in your hand, to discard). <strong>Skip</strong> leaves it
            out.</li>
          <li>Select a card on the table to see its stats and abilities on the right. <strong>Use</strong> sets off an
            ability you use yourself.</li>
          <li>The <strong>Log</strong> lists everything that happened. Undo works for all of it.</li>
        </ul>
        <h3>Bots</h3>
        <ul>
          <li>On the Game tab, set a player's <strong>Played by</strong> to a bot. On the Table, when its turn comes,
            it plays on its own after a moment, or press <strong>Play its turn</strong>. One Undo takes a whole bot turn
            back.</li>
          <li><strong>Simple</strong> tries every move it may make and keeps the one that leaves it best off.{' '}
            <strong>Random</strong> makes any allowed move. Two bots can play each other: untick <em>Plays on its
            own</em> to pause them.</li>
          <li>Bots follow your rules strictly: they only play cards they can pay for, stay within your limits and use
            each ability once a turn. They can't see your plans and don't look ahead, so they're a test partner, not a
            strong opponent.</li>
        </ul>
        <p className="help-note">
          This is a starting set of building blocks. Abilities that need anything else (searching a deck, choosing
          between options, reacting to an opponent) you still play by hand, and the table is happy to let you.
        </p>
      </>
    ),
  },
  {
    id: 'files',
    title: 'Saving, opening and importing',
    section: 'Using the app',
    body: (
      <>
        <ul>
          <li><strong>Autosave</strong> keeps your project in this browser. If it fails, a warning appears under
            the card.</li>
          <li><strong>Save as file</strong> (<kbd>Ctrl</kbd>+<kbd>S</kbd>) downloads a <code>.tcg.json</code> file
            with the template, all cards, the rulebook and notes, and the uploaded pictures they use. This is your backup, and the way to
            move a project to another computer or share it.</li>
          <li><strong>Open…</strong> (<kbd>Ctrl</kbd>+<kbd>O</kbd>) loads such a file.</li>
          <li><strong>Import…</strong> brings in cards made with Card Conjurer: the <code>.cardconjurer</code> file
            from "Download all saved cards", or <code>.json</code> cards plus the <code>.cct</code> template from the
            newer site.</li>
        </ul>
        <p className="help-note">
          Project files bring along the pictures your template and cards use. Designs in the asset designer stay in
          this browser, so keep important ones safe with <strong>Download as PNG</strong> too.
        </p>
      </>
    ),
  },
  {
    id: 'phone',
    title: 'Phones, tablets and shortcuts',
    section: 'Using the app',
    body: (
      <>
        <h3>On a phone</h3>
        <p>
          The card fills the screen, and a bar along the bottom chooses which panel slides up underneath: Layers,
          Assets, Fields or Properties. Tap the lit-up button again to put it away. Pinch with two fingers to zoom.
          New, Open, Import and Save are behind <strong>☰</strong>.
        </p>
        <p>Phones are fine for checking and small fixes. For laying out a template, a bigger screen is easier.</p>
        <h3>With a keyboard</h3>
        <p>
          Press <kbd>?</kbd> or click <strong>⌨</strong> to see every shortcut. Buttons also show theirs when you hover
          over them. On a Mac, use <kbd>⌘</kbd> wherever it says Ctrl.
        </p>
      </>
    ),
  },

  // ----- Design advice -----

  {
    id: 'layout',
    title: 'Layout: making cards easy to read',
    section: 'Design advice',
    body: (
      <>
        <p>
          You may know what makes a card <em>play</em> well. Making it <em>read</em> well comes down to a few
          habits. Graphic designers sum them up as <strong>contrast, repetition, alignment and
          proximity</strong>.
        </p>
        <ul>
          <li><strong>Decide the reading order.</strong> What does a player need first? In hand, it's usually name
            and cost; on the table, it's stats. Make those the biggest or most contrasting things, and everything else
            quieter. If everything is bold, nothing is.</li>
          <li><strong>Mind the fan.</strong> Cards in hand overlap, so put what players look up most in the top-left
            corner, where it stays visible.</li>
          <li><strong>Same thing, same place.</strong> Cost, type and stats should sit in exactly the same spot on every
            card type, so players don't have to search.</li>
          <li><strong>Line things up.</strong> Use snap and a few shared edges. Elements that almost line up look
            like a mistake.</li>
          <li><strong>Group by meaning.</strong> Put related things close together (attack next to defence) and give
            unrelated things some space.</li>
          <li><strong>Two fonts are plenty.</strong> One with character for names and titles, one plain and readable
            for rules. Rules text below about 6.5 to 7 pt gets hard to read on a printed card.</li>
          <li><strong>Leave the art some room.</strong> The art is what makes a card memorable. A busy frame competes
            with it.</li>
        </ul>
        <p className="help-note">
          Check at real size. Set the zoom to 100% (or print a test sheet) and hold your screen at arm's length.
          What you still notice first is your real hierarchy.
        </p>
        <h3>Further reading</h3>
        <ul className="help-refs">
          <li>Robin Williams, <em>The Non-Designer's Design Book</em>. Short and practical; where contrast,
            repetition, alignment and proximity come from.</li>
          <li>Adam Wathan and Steve Schoger, <Ref href="https://www.refactoringui.com/"><em>Refactoring UI</em></Ref>.
            Written for app makers, but its chapters on hierarchy and colour apply directly to cards.</li>
          <li>Matthew Butterick, <Ref href="https://practicaltypography.com/"><em>Practical Typography</em></Ref>.
            Free online; read "Typography in ten minutes" first.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'color',
    title: 'Colour: picking a colour scheme',
    section: 'Design advice',
    body: (
      <>
        <p>
          Colour has three parts, and naming them makes everything else easier: <strong>hue</strong> (red, blue,
          green…), <strong>saturation</strong> (vivid or greyish) and <strong>value</strong> (light or dark). Most
          problems that feel like "the colours are wrong" are really value or saturation problems.
        </p>
        <h3>Value does the heavy lifting</h3>
        <p>
          Readability comes from light-against-dark, not from hue. Red text on a green box of the same lightness is
          nearly invisible to many people. A quick test: take a screenshot and make it greyscale. If the name and cost
          still stand out, your contrast is fine. For text, the WCAG rule of thumb is a contrast ratio of at least
          4.5 : 1.
        </p>
        <h3>Classic colour harmonies</h3>
        <p>
          These come from positions on the colour wheel. They are starting points, not rules.
        </p>
        <Swatches colors={['#2b5d8a', '#d8862f']} label="Complementary: opposite hues, lots of tension and pop" />
        <Swatches colors={['#2f6b4f', '#3f8a6a', '#7aa860']} label="Analogous: neighbours, calm and unified" />
        <Swatches colors={['#b8413a', '#3a6fb8', '#d9b23a']} label="Triadic: three evenly spaced, lively and balanced" />
        <p>
          A good habit is the <strong>60-30-10</strong> split: about 60% a calm main colour (frame, background), 30% a
          secondary colour, and 10% a strong accent kept for what the player must find fast, like cost or stats.
        </p>
        <h3>Colours for factions or card types</h3>
        <p>
          Many TCGs use colour to say which faction, element or card type a card belongs to. A scheme for that works
          when:
        </p>
        <ul>
          <li><strong>Hues are spread out</strong> around the wheel, so no two factions can be confused at a glance.
            Five or six is about as many as people tell apart reliably; beyond that, lean on symbols.</li>
          <li><strong>Saturation and value are similar</strong> across factions, so no faction looks louder or more
            important than the others. Keep neutral or colourless cards clearly greyer.</li>
          <li><strong>Frames are muted, details are vivid.</strong> A slightly greyed version of the faction colour
            for the frame, the full colour for the faction symbol or a thin trim, and leave the most saturation to
            the art.</li>
          <li><strong>Colour is never the only signal.</strong> About 1 in 12 men has some colour blindness, mostly
            red-green. Give every faction its own symbol and shape too, so the card works in greyscale.</li>
          <li><strong>Associations help.</strong> Players will read red as aggressive or fiery, green as nature, blue
            as water or intellect, black as death. Use that to your advantage, or break it on purpose.</li>
        </ul>
        <Swatches colors={['#b8564a', '#4a76b8', '#4f9a5c', '#b89a4a', '#7a5ab8', '#8a8780']}
          label="Example: five factions plus neutral, at similar strength" />
        <h3>On paper</h3>
        <p>
          Screens glow and paper doesn't. Prints usually come out darker and duller, especially deep blues, purples
          and anything dark. Print a test sheet early, before you've coloured fifty cards.
        </p>
        <h3>Tools and further reading</h3>
        <ul className="help-refs">
          <li><Ref href="https://color.adobe.com/create/color-wheel">Adobe Color</Ref>: try the harmonies above on a
            wheel, and check a palette for colour-blind problems.</li>
          <li><Ref href="https://coolors.co/">Coolors</Ref>: quick palette generator; lock the colours you like and
            reroll the rest.</li>
          <li><Ref href="https://webaim.org/resources/contrastchecker/">WebAIM Contrast Checker</Ref>: is this text
            colour readable on that background?</li>
          <li><Ref href="https://www.color-blindness.com/coblis-color-blindness-simulator/">Coblis</Ref>: upload an
            exported card and see it through different kinds of colour blindness.</li>
          <li>Okabe and Ito, <Ref href="https://jfly.uni-koeln.de/color/"><em>Color Universal Design</em></Ref>: a
            well-known set of colours that stay distinct for colour-blind people.</li>
          <li>Josef Albers, <em>Interaction of Color</em>. The classic book on why the same colour looks different
            next to different neighbours.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'process',
    title: 'A design routine that works',
    section: 'Design advice',
    body: (
      <>
        <ol>
          <li><strong>Collect references first.</strong> Five to ten cards from games you like, and note what you like
            about each one. Copying a layout idea is fine; copying art or trade dress isn't.</li>
          <li><strong>Make a card.</strong> Grey boxes and plain text.</li>
          <li><strong>Pick colours last.</strong> Get the layout right in greys, then add the scheme.</li>
          <li><strong>Test with real cards.</strong> Fill in a dozen real cards from your set and look at them side by
            side. Problems show up between cards, not on one.</li>
          <li><strong>Print and play.</strong> What can people read across the table, and what do they keep asking about?</li>
        </ol>
      </>
    ),
  },
]
