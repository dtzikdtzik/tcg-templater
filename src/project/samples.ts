import { blankTemplate, starterTemplate } from '../editor/elements'
import { TEMPLATE_VERSION } from '../editor/storage'
import type { CardElement, FieldKind, ImageElement, ImageFit, TextElement } from '../editor/types'
import { newCardId } from './cards'
import { emberAndTide } from './emberAndTide'
import type { Project } from './types'

// Ready-made projects to start from: a template plus a few example cards.
// Each sample uses one art style from the built-in asset library (see
// library/samples/), so they also show what the sample assets are for.
//
// How these are built: the frame is one big picture with see-through
// "windows", and the card art sits *under* it, so the frame trims the art
// to its window (round, arched, whatever shape the window is). Text and
// numbers go on top as fields.

export type SampleProject = {
  name: string
  description: string
  create: () => Project
}

// ----- Small helpers, so each element fits on a line or two -----

const base = { rotation: 0, hidden: false, locked: false }

type Box = [x: number, y: number, width: number, height: number]

function field(name: string, kind: FieldKind) {
  return { field: { name, kind } }
}

function image(id: string, name: string, [x, y, width, height]: Box, assetId: string, fit: ImageFit = 'cover',
  extra: Partial<ImageElement> = {}): ImageElement {
  return { ...base, id, name, type: 'image', x, y, width, height, assetId, fit, ...extra }
}

function text(id: string, name: string, [x, y, width, height]: Box, value: string,
  style: Partial<TextElement>): TextElement {
  return {
    ...base, id, name, type: 'text', x, y, width, height, text: value,
    fontSize: 8, fontFamily: 'Georgia', bold: false, italic: false, align: 'left', fill: '#000000',
    verticalAlign: 'middle', ...style,
  }
}

// Turns { name: 'Fire Drake', cost: '3' } into a card, where each key is the
// id of a field element (without the "el-" in front).
function cards(...list: Record<string, string>[]) {
  return list.map((values) => ({
    id: newCardId(),
    values: Object.fromEntries(Object.entries(values).map(([key, value]) => [`el-${key}`, value])),
  }))
}

// The template shows the first card's values as its sample text and pictures,
// so the Design tab looks like a finished card.
function project(name: string, elements: CardElement[], cardList: ReturnType<typeof cards>,
  extra: { background?: string; landscape?: boolean } = {}): Project {
  const first = cardList[0]?.values ?? {}
  const filled = elements.map((el): CardElement => {
    const value = first[el.id]
    if (!el.field || value === undefined) return el
    if (el.type === 'text') return { ...el, text: value }
    if (el.type === 'image') return { ...el, assetId: value }
    return el
  })
  return {
    template: { version: TEMPLATE_VERSION, name, background: extra.background ?? '#000000', landscape: extra.landscape,
      elements: filled },
    cards: cardList,
  }
}

const FRAME = { locked: true }

// ----- 1. Gilded Arcana: classic fantasy creatures -----

function gilded(): Project {
  const gold: Partial<TextElement> = { fill: '#f8e7a8', outlineColor: '#3b2608', outlineWidth: 0.25, shadow: true,
    shadowColor: '#000000', fontFamily: 'Georgia', bold: true }
  const stat: Partial<TextElement> = { ...gold, fontSize: 10.5, align: 'center' }
  return project('Gilded Arcana', [
    image('el-art', 'Art', [6.6, 11.6, 49.8, 36], 'builtin:art/gilded/starlit-keep', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/gilded/sapphire-frame', 'stretch',
      { ...FRAME, ...field('Frame', 'image') }),
    text('el-name', 'Card name', [6.2, 5.8, 44, 5.8], 'Starlit Sentinel', { ...gold, fontSize: 10, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-cost', 'Cost', [52, 4.7, 8, 8], '4', { ...gold, fontSize: 13, align: 'center', ...field('Cost', 'number') }),
    text('el-type', 'Type line', [7.2, 49.2, 48, 4.6], 'Creature — Guardian',
      { ...gold, bold: false, italic: true, fontSize: 6.8, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [8.4, 58, 46.2, 19.6], 'Rules', { fontSize: 7.4, shrinkToFit: true, lineHeight: 1.25, align: 'center',
      fill: '#2a1d0c', ...field('Rules', 'text') }),
    text('el-attack', 'Attack', [4, 77.6, 7.6, 6], '3', { ...stat, ...field('Attack', 'text') }),
    text('el-defense', 'Defense', [51.4, 77.6, 7.6, 6], '5', { ...stat, ...field('Defense', 'text') }),
  ], cards(
    { art: 'builtin:art/gilded/starlit-keep', frame: 'builtin:frames/gilded/sapphire-frame', name: 'Starlit Sentinel',
      cost: '4', type: 'Creature — Celestial Guardian', attack: '3', defense: '5',
      rules: 'When Starlit Sentinel enters, gain {Moon}{Moon}.\n**Vigil** — Pay {Sun}: prevent the next 2 damage dealt to an ally.\n*“The keep never sleeps, so neither do I.”*' },
    { art: 'builtin:art/gilded/starlit-keep', frame: 'builtin:frames/gilded/crimson-frame', name: 'Eclipse Rite',
      cost: '6', type: 'Ritual — Forbidden', attack: '{Tome}', defense: '{Eye}',
      rules: 'Exhaust all {Sun}. For each one, draw a card and gain {Moon}.\nIf you control a {Crown}, copy this ritual.' },
    { art: 'builtin:art/gilded/starlit-keep', frame: 'builtin:frames/gilded/sapphire-frame', name: 'Moonwell Oracle',
      cost: '2', type: 'Creature — Seer', attack: '1', defense: '3',
      rules: 'At dawn, look at the top three cards of your deck.\nGain {Sun} for each {Moon} you control.' },
    { art: 'builtin:art/gilded/starlit-keep', frame: 'builtin:frames/gilded/crimson-frame', name: 'Crown of Ash',
      cost: '5', type: 'Relic — Royal', attack: '{Crown}', defense: '{Potion}',
      rules: 'Your rituals cost {Sun} less.\nWhen a {Crown} falls, draw two cards.\n*“Heavy is the head.”*' },
  ), { background: '#1f2547' })
}

// ----- 2. Neon Circuit: full-art units with a stat rail -----

function neon(): Project {
  const cyan = '#29f0ff'
  const big: Partial<TextElement> = { fontFamily: 'Impact', fill: '#ffffff', shadow: true }
  const stat: Partial<TextElement> = { ...big, fontSize: 8, align: 'center', shadow: false }
  return project('Neon Circuit', [
    image('el-art', 'Art', [0, 0, 63, 88], 'builtin:art/neon/synth-city', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/neon/hud-frame', 'stretch', FRAME),
    text('el-name', 'Card name', [6.6, 2.6, 38, 6.2], 'Name', { ...big, fontSize: 11.5, uppercase: true,
      letterSpacing: 0.3, shadowColor: cyan, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-cost', 'Cost', [50.6, 3, 8.4, 8.4], '5', { ...big, fontSize: 13.5, align: 'center', shadowColor: '#ff3ec9',
      ...field('Cost', 'number') }),
    image('el-armor-icon', 'Armor icon', [2.8, 31.8, 4, 4], 'builtin:icons/neon/armor', 'contain'),
    text('el-armor', 'Armor', [1.8, 35.8, 6, 3.4], '3', { ...stat, ...field('Armor', 'number') }),
    image('el-target-icon', 'Aim icon', [2.8, 40.4, 4, 4], 'builtin:icons/neon/target', 'contain'),
    text('el-aim', 'Aim', [1.8, 44.4, 6, 3.4], '4', { ...stat, ...field('Aim', 'number') }),
    image('el-signal-icon', 'Signal icon', [2.8, 49, 4, 4], 'builtin:icons/neon/signal', 'contain'),
    text('el-signal', 'Signal', [1.8, 53, 6, 3.4], '2', { ...stat, ...field('Signal', 'number') }),
    text('el-type', 'Type line', [25.6, 58.8, 34, 3], 'Unit', { fontFamily: 'Trebuchet MS', bold: true, fontSize: 5.4,
      letterSpacing: 0.2, uppercase: true, fill: cyan, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [4.8, 63.6, 54, 17], 'Rules', { fontFamily: 'Verdana', fontSize: 6.5, lineHeight: 1.4, shrinkToFit: true,
      fill: '#e8f6ff', verticalAlign: 'top', ...field('Rules', 'text') }),
    text('el-set', 'Set code', [5.2, 83.2, 30, 2.2], 'VR-07', { fontFamily: 'Courier New', bold: true, fontSize: 3.7,
      letterSpacing: 0.2, fill: cyan, ...field('Set code', 'text') }),
  ], cards(
    { art: 'builtin:art/neon/synth-city', name: 'Vanta Runner', cost: '5', armor: '3', aim: '4', signal: '2',
      type: 'Unit // Street runner', set: 'VR-07 ◆ CORE SET',
      rules: '{Chip} **Overclock:** +2 {Target} until end of turn.\n**On deploy:** steal 1 {Credits} from an opponent.\n{Energy} *Ghost-step: can\'t be targeted while moving.*' },
    { art: 'builtin:art/neon/synth-city', name: 'Glitch Witch', cost: '3', armor: '1', aim: '2', signal: '5',
      type: 'Unit // Netrunner', set: 'GW-12 ◆ CORE SET',
      rules: '{Signal} **Jack in:** look at an opponent\'s hand.\nPay 2 {Energy}: swap two units\' {Armor}.' },
    { art: 'builtin:art/neon/synth-city', name: 'Riot Drone', cost: '4', armor: '4', aim: '3', signal: '1',
      type: 'Unit // Machine', set: 'RD-03 ◆ CORE SET',
      rules: '**Patrol:** at the end of your turn, deal 1 damage to each unit with no {Armor}.' },
    { art: 'builtin:art/neon/synth-city', name: 'Zero-Day', cost: '2', armor: '0', aim: '0', signal: '3',
      type: 'Program // Exploit', set: 'ZD-01 ◆ CORE SET',
      rules: 'Disable a unit\'s {Chip} abilities this turn.\nIf you have 5 or more {Credits}, draw a card.' },
  ), { background: '#05060f' })
}

// ----- 3. Ink & Woodcut: landscape locations -----

function ink(): Project {
  const inkColour = '#1b1712'
  return project('Ink & Woodcut', [
    image('el-art', 'Art', [6, 7, 76, 28], 'builtin:art/ink/lonely-tower', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 88, 63], 'builtin:frames/ink/landscape-frame', 'stretch', FRAME),
    text('el-cost', 'Cost', [4.8, 5.2, 6, 6], '2', { bold: true, fontSize: 11, align: 'center', fill: '#efe4cc',
      ...field('Cost', 'number') }),
    text('el-name', 'Card name', [15, 32.6, 58, 5.2], 'Name', { fontFamily: 'Palatino Linotype', bold: true, fontSize: 8.5,
      uppercase: true, letterSpacing: 0.3, align: 'center', fill: inkColour, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-rules', 'Rules text', [7.6, 41.2, 72.8, 14.2], 'Rules', { fontSize: 7.4, lineHeight: 1.35, align: 'center', shrinkToFit: true,
      fill: inkColour, ...field('Rules', 'text') }),
    text('el-type', 'Type line', [10.4, 56.6, 34, 2.8], 'Location', { bold: true, fontSize: 4.3, letterSpacing: 0.3,
      uppercase: true, fill: '#b3261e', ...field('Type', 'text') }),
    text('el-flavor', 'Flavor text', [44, 56.6, 33.6, 2.8], '', { italic: true, fontSize: 4.8, align: 'right',
      fill: inkColour, ...field('Flavor', 'text') }),
  ], cards(
    { art: 'builtin:art/ink/lonely-tower', name: 'The Lonely Tower', cost: '2', type: 'Location — Highlands',
      flavor: '“Climb it once. Never again.”',
      rules: '{Tower} **Fortified.** Units stationed here gain +1 {Rune}.\nAt dusk, light a {Candle}: draw a card, then put a {Key} on the Tower.' },
    { art: 'builtin:art/ink/lonely-tower', name: 'Crossroads Inn', cost: '1', type: 'Location — Lowlands',
      flavor: '“Mind the stew.”',
      rules: '{Candle} **Rest.** Ready all units here, then draw a card.\nPay a {Key}: search your deck for a quest.' },
    { art: 'builtin:art/ink/lonely-tower', name: 'Ravens\' Pass', cost: '3', type: 'Location — Mountains',
      flavor: '“Count the birds. Then run.”',
      rules: '{Arrow} Units entering here take 1 damage.\n{Axe} **Clear the pass:** discard two cards to remove this.' },
  ), { background: '#efe4cc', landscape: true })
}

// ----- 4. Storybook Pastel: cozy companions -----

function storybook(): Project {
  const brown = '#5a3b2e'
  const round: Partial<TextElement> = { fontFamily: 'Trebuchet MS', bold: true, align: 'center', fill: brown }
  return project('Storybook Pastel', [
    image('el-art', 'Art', [11, 9.5, 41, 41], 'builtin:art/storybook/mushroom-cottage', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/storybook/storybook-frame', 'stretch', FRAME),
    text('el-cost', 'Cost', [3, 3, 10, 10], '2', { ...round, fontSize: 14, ...field('Cost', 'number') }),
    text('el-name', 'Card name', [9, 50.6, 45, 5.8], 'Name', { ...round, fontSize: 8.5, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-rules', 'Rules text', [9.2, 61.2, 44.6, 17], 'Rules', { ...round, bold: false, fontSize: 7.2, shrinkToFit: true,
      lineHeight: 1.35, ...field('Rules', 'text') }),
    text('el-hearts', 'Hearts', [5.2, 77.2, 8, 6], '2', { ...round, fontSize: 9.5, fill: '#ffffff', outlineColor: brown,
      outlineWidth: 0.3, ...field('Hearts', 'number') }),
    text('el-paws', 'Paws', [49.8, 77, 8, 6], '3', { ...round, fontSize: 9.5, ...field('Paws', 'number') }),
  ], cards(
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Pip the Hearth-Keeper', cost: '2', hearts: '2', paws: '3',
      rules: 'Brew a {Teacup}: every friend heals 1 {Sparkle}.\nPip loves {Acorn} and rainy {Cloud} days.\n*Companion · Hearth*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Bramble the Gardener', cost: '1', hearts: '1', paws: '2',
      rules: 'Plant an {Acorn}: a friend sprouts.\n*Companion · Garden*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Nimbus', cost: '3', hearts: '3', paws: '1',
      rules: 'When it rains {Cloud}, all friends get a {Sparkle}.\n*Companion · Sky*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Tea Time', cost: '0', hearts: '', paws: '',
      rules: 'Everyone stops for a {Teacup}.\nHeal 2 hearts and draw a {Mushroom}.\n*Treat*' },
  ), { background: '#ffd9e3' })
}

// ----- 5. Gazette: a 1930s newspaper front page -----

function gazette(): Project {
  const ink = '#1d1b18'
  const times: Partial<TextElement> = { fontFamily: 'Times New Roman', fill: ink }
  const column: Partial<TextElement> = { ...times, fontSize: 6.3, lineHeight: 1.3, verticalAlign: 'top', shrinkToFit: true }
  const footer: Partial<TextElement> = { ...times, bold: true, fontSize: 4.5, letterSpacing: 0.2, align: 'center',
    fill: '#ece4d0' }
  return project('Gazette', [
    image('el-art', 'Photo', [4.4, 16.8, 54.2, 30.8], 'builtin:art/gazette/zeppelin-city', 'cover', field('Photo', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/gazette/front-page-frame', 'stretch', FRAME),
    text('el-name', 'Headline', [4.8, 5.6, 45, 6.6], 'Headline', { ...times, bold: true, fontSize: 11.3,
      shrinkToFit: true, ...field('Headline', 'text') }),
    text('el-cost', 'Price', [51.3, 6.7, 6, 4.4], '5¢', { ...times, bold: true, fontSize: 8.5, align: 'center',
      ...field('Price', 'text') }),
    text('el-type', 'Type line', [4.4, 13, 30, 2.8], 'Event', { ...times, bold: true, fontSize: 4.3, letterSpacing: 0.2,
      uppercase: true, ...field('Type', 'text') }),
    text('el-issue', 'Issue', [33, 13, 25.6, 2.8], '', { ...times, italic: true, fontSize: 4.3, align: 'right',
      ...field('Issue', 'text') }),
    text('el-caption', 'Caption', [4.4, 48, 54.2, 3], '', { ...times, italic: true, fontSize: 4.3,
      ...field('Caption', 'text') }),
    text('el-rules', 'Column 1', [4.8, 54, 25.6, 25.2], 'Rules', { ...column, ...field('Rules', 'text') }),
    text('el-column', 'Column 2', [32.6, 54, 25.6, 25.2], '', { ...column, ...field('Column 2', 'text') }),
    text('el-attack', 'Attack', [4.4, 81.8, 10.4, 2.8], 'ATK 3', { ...footer, ...field('Attack', 'text') }),
    text('el-footer', 'Footer', [16, 81.8, 31, 2.8], '', { ...times, fontSize: 3.4, letterSpacing: 0.2, align: 'center',
      uppercase: true, ...field('Footer', 'text') }),
    text('el-defense', 'Defense', [48.2, 81.8, 10.4, 2.8], 'DEF 4', { ...footer, ...field('Defense', 'text') }),
  ], cards(
    { art: 'builtin:art/gazette/zeppelin-city', name: 'Zeppelin Over the City', cost: '5¢', type: 'Event — Breaking news',
      issue: 'Vol. III · No. 12 · 1937', caption: 'Crowds gather as the great airship drifts above the harbor at dusk.',
      rules: '**EXTRA!** Every player reveals the top card of their deck. Gain {Medal} for each event revealed.\n{Telephone} **Wire service:** draw a card.',
      column: '{Zeppelin} While this is in play, your units with {Pocket Watch} can\'t be delayed.\n*“Nothing so grand has crossed our skies,” wrote the Gazette.*',
      attack: 'ATK 3', defense: 'DEF 4', footer: 'Printed in the city · No. 041' },
    { art: 'builtin:art/gazette/zeppelin-city', name: 'Strike at the Docks', cost: '3¢', type: 'Event — Labor',
      issue: 'Vol. III · No. 15 · 1937', caption: 'Workers walk out as the harbor falls silent.',
      rules: 'No player may play units this turn.\n{Fountain Pen} **Sign the deal:** both players draw two cards.',
      column: 'If you control a {Medal}, end the strike early.\n*“The ships can wait,” said the union.*',
      attack: 'ATK 0', defense: 'DEF 6', footer: 'Printed in the city · No. 044' },
    { art: 'builtin:art/gazette/zeppelin-city', name: 'Jazz Hall Reopens', cost: '2¢', type: 'Place — Nightlife',
      issue: 'Vol. III · No. 19 · 1937', caption: 'The band played until sunrise.',
      rules: '{Gramophone} At the start of your turn, ready one unit.\nUnits here gain +1 ATK.',
      column: '*“Best night this town has seen in years,” said one dancer, still dancing.*',
      attack: 'ATK 1', defense: 'DEF 3', footer: 'Printed in the city · No. 047' },
  ), { background: '#ece4d0' })
}

// ----- 6. Comic: classic superhero -----

function comic(): Project {
  const ink = '#111111'
  const loud: Partial<TextElement> = { fontFamily: 'Impact', fill: '#ffffff', outlineColor: ink, outlineWidth: 0.35,
    align: 'center' }
  return project('Comic', [
    image('el-art', 'Art', [3.6, 10.6, 56.6, 41.2], 'builtin:art/comic/skyline-hero', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/comic/panel-frame', 'stretch', FRAME),
    { ...text('el-name', 'Card name', [4.6, 3.4, 41, 6.6], 'NAME', { ...loud, align: 'left', fontSize: 13.6,
      uppercase: true, letterSpacing: 0.1, shrinkToFit: true, ...field('Name', 'text') }), rotation: -1.2 },
    text('el-cost', 'Cost', [50, 3.8, 8, 8], '4', { ...loud, fill: ink, outlineWidth: 0, fontSize: 15,
      ...field('Cost', 'number') }),
    text('el-type', 'Type line', [6.4, 52.2, 33, 4.2], 'Hero', { fontFamily: 'Verdana', bold: true, fontSize: 5.4,
      uppercase: true, fill: ink, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [6.6, 59.4, 50, 16], 'Rules', { fontFamily: 'Verdana', fontSize: 6.5, lineHeight: 1.35, shrinkToFit: true,
      fill: ink, ...field('Rules', 'text') }),
    text('el-power', 'Power', [5, 77.2, 8.8, 7.2], '5', { ...loud, fontSize: 13, ...field('Power', 'number') }),
    text('el-toughness', 'Toughness', [49.2, 77.2, 8.8, 7.2], '3', { ...loud, fontSize: 13, ...field('Toughness', 'number') }),
  ], cards(
    { art: 'builtin:art/comic/skyline-hero', name: 'Captain Comet', cost: '4', type: 'Hero — Sky guardian', power: '5',
      toughness: '3',
      rules: '{Pow} **KA-BOOM!** When Captain Comet enters, deal 2 damage to every villain.\n{Rocket} **Fly-by:** can\'t be blocked by units without {Emblem}.\n*“Not on my watch!”*' },
    { art: 'builtin:art/comic/skyline-hero', name: 'Doctor Isotope', cost: '5', type: 'Villain — Mad scientist', power: '3',
      toughness: '4',
      rules: '{Atom} **Chain reaction:** when a hero is defeated, gain two {Atom}.\n*“The city will glow tonight!”*' },
    { art: 'builtin:art/comic/skyline-hero', name: 'Masked Avenger', cost: '2', type: 'Hero — Vigilante', power: '2',
      toughness: '2',
      rules: '{Mask} Can\'t be targeted on your first turn.\n{Fist} **Right hook:** deal 1 damage to a villain.' },
  ), { background: '#fffdf5' })
}

// ----- 7. Cozy Anime: old-school slice of life -----

function anime(): Project {
  const line = '#4a3f5c'
  const soft: Partial<TextElement> = { fontFamily: 'Trebuchet MS', fill: line }
  const stamp: Partial<TextElement> = { ...soft, bold: true, fontSize: 7.9, align: 'center' }
  return project('Cozy Anime', [
    image('el-art', 'Art', [4, 11, 55, 39], 'builtin:art/anime/summer-line', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/anime/cozy-frame', 'stretch', FRAME),
    text('el-name', 'Card name', [6.4, 4, 40, 5.6], 'Name', { ...soft, bold: true, fontSize: 7.7, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-cost', 'Cost', [50.2, 3, 7.6, 7.6], '3', { ...stamp, fontSize: 11.3, ...field('Cost', 'number') }),
    text('el-type', 'Type line', [5.2, 52.2, 52.6, 3.8], 'Moment', { ...soft, italic: true, fontSize: 5.4,
      ...field('Type', 'text') }),
    // The line height matches the lines printed on the notebook paper.
    text('el-rules', 'Rules text', [6.4, 58.8, 50, 20], 'Rules', { ...soft, fontSize: 6.3, lineHeight: 1.538,
      verticalAlign: 'top', ...field('Rules', 'text') }),
    text('el-heart', 'Heart', [6.2, 79.2, 6, 5.2], '2', { ...stamp, ...field('Heart', 'number') }),
    text('el-calm', 'Calm', [50.8, 79.2, 6, 5.2], '4', { ...stamp, ...field('Calm', 'number') }),
  ], cards(
    { art: 'builtin:art/anime/summer-line', name: 'The Last Train Home', cost: '3', type: 'Moment — Summer, late afternoon',
      heart: '2', calm: '4',
      rules: 'Share an {Onigiri} with a friend: both heal 1.\nIf it\'s raining {Umbrella}, draw a card instead.\n*The cat {Cat} always knows when the train is late.*' },
    { art: 'builtin:art/anime/summer-line', name: 'Festival Night', cost: '2', type: 'Moment — Summer, evening',
      heart: '3', calm: '1',
      rules: 'Hang a {Lantern}: every friend gets +1 heart.\nAfter the fireworks, draw a card.\n*Someone always loses a sandal.*' },
    { art: 'builtin:art/anime/summer-line', name: 'Corner Noodle Shop', cost: '1', type: 'Place — Old town',
      heart: '1', calm: '3',
      rules: 'Order a {Ramen}: heal 2.\nOn rainy days, friends here can\'t be targeted.\n*Open until the last {Sakura} falls.*' },
  ), { background: '#fbf3e4' })
}

// ----- 8. Cartoon: wobbly and bright -----

function cartoon(): Project {
  const outline = '#2b1d3a'
  const bouncy: Partial<TextElement> = { fontFamily: 'Trebuchet MS', bold: true, fill: outline, align: 'center' }
  return project('Cartoon', [
    image('el-art', 'Art', [5.2, 12, 52.6, 38], 'builtin:art/cartoon/candy-kingdom', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/cartoon/wobbly-frame', 'stretch', FRAME),
    text('el-name', 'Card name', [6.2, 3.6, 39.6, 6.2], 'Name', { ...bouncy, align: 'left', fontSize: 9.6,
      shrinkToFit: true, ...field('Name', 'text') }),
    text('el-cost', 'Cost', [49.6, 2.6, 8.8, 8.8], '2', { ...bouncy, fontSize: 13, ...field('Cost', 'number') }),
    text('el-type', 'Type line', [15, 51.6, 33, 4.4], 'Hero', { ...bouncy, fontSize: 6, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [7, 59, 49, 18.4], 'Rules', { ...bouncy, bold: false, fontSize: 7, lineHeight: 1.35, shrinkToFit: true,
      ...field('Rules', 'text') }),
    text('el-love', 'Love', [4, 78, 10, 7.2], '3', { ...bouncy, fontSize: 10.8, fill: '#ffffff', outlineColor: outline,
      outlineWidth: 0.3, ...field('Love', 'number') }),
    text('el-snacks', 'Snacks', [49, 78, 10, 7.2], '3', { ...bouncy, fontSize: 10.8, ...field('Snacks', 'number') }),
  ], cards(
    { art: 'builtin:art/cartoon/candy-kingdom', name: 'Sir Snackalot', cost: '2', type: 'Hero — Snack knight', love: '3',
      snacks: '3', rules: 'Eat a {Sandwich}: gain +2 {Noodle Sword} this turn.\nWhen a friend is sad, give them a {Candy}.' },
    { art: 'builtin:art/cartoon/candy-kingdom', name: 'Wanda Wiggles', cost: '3', type: 'Hero — Wizard (sort of)', love: '2',
      snacks: '1', rules: 'Wave the {Magic Wand}: turn a villain into a {Candy} until your next turn.\n*Works most of the time.*' },
    { art: 'builtin:art/cartoon/candy-kingdom', name: 'Packed Lunch', cost: '1', type: 'Item — Backpack', love: '1',
      snacks: '4', rules: 'Your {Backpack} holds two snacks.\nOnce per turn, eat one: heal 1 {Bubble Heart}.' },
  ), { background: '#b9a4ff' })
}

// ----- 9. Minimalist: sleek, one accent colour -----

function minimal(): Project {
  const ink = '#16181d'
  const grey = '#8a8d96'
  const clean: Partial<TextElement> = { fontFamily: 'Arial', fill: ink }
  const stat: Partial<TextElement> = { ...clean, bold: true, fontSize: 4.5, letterSpacing: 0.1, align: 'center' }
  return project('Minimalist', [
    image('el-art', 'Art', [5, 15, 53, 41], 'builtin:art/minimal/sun-and-arc', 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/minimal/light-frame', 'stretch', FRAME),
    text('el-name', 'Card name', [5, 4, 42, 4.4], 'Name', { ...clean, bold: true, fontSize: 8.5, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-type', 'Type line', [5, 8.6, 42, 3], 'Type', { ...clean, fontSize: 4, letterSpacing: 0.3, uppercase: true,
      fill: grey, ...field('Type', 'text') }),
    text('el-cost', 'Cost', [47, 3.4, 11, 9], '2', { ...clean, fontSize: 20, align: 'right', fill: '#ff5a1f',
      ...field('Cost', 'number') }),
    text('el-rules', 'Rules text', [5, 61.8, 53, 19], 'Rules', { ...clean, fontSize: 6.6, lineHeight: 1.5, shrinkToFit: true,
      verticalAlign: 'top', ...field('Rules', 'text') }),
    text('el-number', 'Set number', [5, 83, 33, 2.8], '', { ...clean, fontSize: 3.7, letterSpacing: 0.2, fill: grey,
      ...field('Set number', 'text') }),
    text('el-power', 'Power', [39, 83, 9, 2.8], 'PWR 3', { ...stat, ...field('Power', 'text') }),
    text('el-hp', 'HP', [48.7, 83, 9.3, 2.8], 'HP 4', { ...stat, ...field('HP', 'text') }),
  ], cards(
    { art: 'builtin:art/minimal/sun-and-arc', name: 'Horizon', type: 'Construct · Light', cost: '2', number: '014 / 120',
      power: 'PWR 3', hp: 'HP 4',
      rules: '{Circle Dot} When Horizon enters, look at the top two cards.\n{Plus} Gain 1 energy for each {Triangle} you control.' },
    { art: 'builtin:art/minimal/sun-and-arc', name: 'Meridian', type: 'Construct · Light', cost: '4', number: '022 / 120',
      power: 'PWR 4', hp: 'HP 5', rules: '{Arc} Your other constructs get +1 PWR.\n{Square} Can block two units each turn.' },
    { art: 'builtin:art/minimal/sun-and-arc', name: 'Null', type: 'Signal', cost: '0', number: '001 / 120',
      power: 'PWR 0', hp: 'HP 1', rules: '{Diamond} Cancel the next ability that targets you.' },
  ), { background: '#f7f7f5' })
}

// ----- 10. Naturalist: a field guide in public domain art -----
// Unlike the other samples, the art isn't drawn for the app: it is cropped
// from Ernst Haeckel's 1904 plates, which are public domain (see
// library/sampleCredits.ts). The frame and habitat icons are the app's own.

function naturalist(): Project {
  const ink = '#3b2c1e'
  const paper = '#f1e8d4'
  const serif: Partial<TextElement> = { fontFamily: 'Georgia', fill: ink, align: 'center' }
  const stat: Partial<TextElement> = { ...serif, bold: true, fontSize: 10, fill: paper }
  const art = (name: string) => `builtin:art/naturalist/${name}`
  const icon = (name: string) => `builtin:icons/naturalist/${name}`
  return project('Naturalist', [
    image('el-art', 'Art', [4.8, 12.8, 53.4, 40.2], art('hummingbirds'), 'cover', field('Art', 'image')),
    image('el-frame', 'Frame', [0, 0, 63, 88], 'builtin:frames/naturalist/specimen-frame', 'stretch', FRAME),
    image('el-habitat', 'Habitat', [5.2, 4.4, 5.2, 5.6], icon('feather'), 'contain', field('Habitat', 'image')),
    text('el-cost', 'Cost', [51.4, 3.4, 7.6, 7.6], '2', { ...serif, bold: true, fontSize: 13, fill: paper,
      ...field('Cost', 'number') }),
    text('el-name', 'Card name', [13, 3.2, 37, 4.8], 'Name', { ...serif, bold: true, fontSize: 7.4, uppercase: true,
      letterSpacing: 0.25, shrinkToFit: true, ...field('Name', 'text') }),
    text('el-latin', 'Latin name', [13, 7.8, 37, 3.2], '', { ...serif, italic: true, fontSize: 5.4,
      ...field('Latin name', 'text') }),
    text('el-type', 'Type line', [19.6, 54.6, 23.8, 4], 'Creature', { ...serif, bold: true, fontSize: 4.4,
      uppercase: true, letterSpacing: 0.2, shrinkToFit: true, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [6.6, 60.2, 49.8, 16], 'Rules', { ...serif, fontSize: 6.4, lineHeight: 1.3, shrinkToFit: true,
      ...field('Rules', 'text') }),
    text('el-plate', 'Plate', [16, 78.4, 31, 3], '', { ...serif, italic: true, fontSize: 3.8, fill: '#6b5a44',
      ...field('Plate', 'text') }),
    text('el-strength', 'Strength', [5.4, 79, 9.8, 5.6], '1', { ...stat, ...field('Strength', 'number') }),
    text('el-hardiness', 'Hardiness', [48, 79, 9.8, 5.6], '1', { ...stat, ...field('Hardiness', 'number') }),
  ], cards(
    { art: art('hummingbirds'), habitat: icon('feather'), name: 'Hummingbirds', latin: 'Trochilidae', cost: '2',
      type: 'Creature · Air', strength: '1', hardiness: '1', plate: 'after E. Haeckel, 1904 · plate 99',
      rules: '**Hover.** Can\'t be blocked by {Leaf} creatures.\nWhen you play a flora card, draw a card.\n*Quick as a thought, bright as a gem.*' },
    { art: art('tree-frogs'), habitat: icon('leaf'), name: 'Painted Tree Frogs', latin: 'Batrachia', cost: '1',
      type: 'Creature · Land', strength: '1', hardiness: '2', plate: 'after E. Haeckel, 1904 · plate 68',
      rules: '**Amphibious.** Counts as both {Leaf} and {Wave}.\nAfter rain, gain +1 Strength until your next turn.' },
    { art: art('bats'), habitat: icon('moon'), name: 'Leaf-nosed Bats', latin: 'Chiroptera', cost: '3',
      type: 'Creature · Night', strength: '2', hardiness: '2', plate: 'after E. Haeckel, 1904 · plate 67',
      rules: '**Echolocation.** {Moon} At night, look at an opponent\'s hand.\nCan block {Feather} creatures.' },
    { art: art('octopus'), habitat: icon('wave'), name: 'Reef Octopus', latin: 'Gamochonia', cost: '4',
      type: 'Creature · Sea', strength: '3', hardiness: '3', plate: 'after E. Haeckel, 1904 · plate 54',
      rules: '**Ink cloud.** Once per turn, cancel an attack against a {Wave} creature.\n*Eight arms, and every one of them busy.*' },
    { art: art('pitcher-plants'), habitat: icon('leaf'), name: 'Pitcher Plants', latin: 'Nepenthaceae', cost: '2',
      type: 'Flora · Carnivorous', strength: '0', hardiness: '4', plate: 'after E. Haeckel, 1904 · plate 62',
      rules: 'When a {Feather} creature with 1 Strength attacks, it falls in: destroy it.\nCan\'t attack.' },
    { art: art('mushrooms'), habitat: icon('spore'), name: 'Toadstool Ring', latin: 'Basimycetes', cost: '1',
      type: 'Fungus', strength: '0', hardiness: '2', plate: 'after E. Haeckel, 1904 · plate 63',
      rules: 'At the start of your turn, put a {Spore} here.\nRemove three {Spore}: return a creature from your discard pile.' },
    { art: art('sea-anemones'), habitat: icon('wave'), name: 'Sea Anemones', latin: 'Actiniae', cost: '2',
      type: 'Creature · Sea', strength: '1', hardiness: '3', plate: 'after E. Haeckel, 1904 · plate 49',
      rules: '**Sting.** Creatures that attack this take 1 damage.\nYour {Wave} creatures get +0/+1.' },
    { art: art('tortoises'), habitat: icon('leaf'), name: 'Old Tortoise', latin: 'Chelonia', cost: '5',
      type: 'Creature · Land', strength: '2', hardiness: '6', plate: 'after E. Haeckel, 1904 · plate 89',
      rules: '**Shell.** Takes 1 less damage from everything.\n*It has seen a hundred winters, and plans to see more.*' },
    { art: art('lizards'), habitat: icon('leaf'), name: 'Sun Lizards', latin: 'Lacertilia', cost: '2',
      type: 'Creature · Land', strength: '2', hardiness: '1', plate: 'after E. Haeckel, 1904 · plate 79',
      rules: '**Bask.** If you didn\'t attack last turn, +2 Strength.\nWhen destroyed, return it to your hand once per game.' },
    { art: art('ammonites'), habitat: icon('shell'), name: 'Ammonite Bed', latin: 'Ammonitida', cost: '3',
      type: 'Fossil', strength: '–', hardiness: '–', plate: 'after E. Haeckel, 1904 · plate 44',
      rules: '**Ancient.** Stays in play forever.\nOnce per turn, look at the top card of your deck. You may put it at the bottom.' },
  ), { background: '#f1e8d4' })
}

export const SAMPLE_PROJECTS: SampleProject[] = [
  { name: 'Blank', description: 'An empty card to design from scratch.',
    create: () => ({ template: blankTemplate(), cards: [] }) },
  { name: 'Starter frame', description: 'A simple classic layout built from shapes, with no cards yet.',
    create: () => ({ template: starterTemplate(), cards: [] }) },
  { name: 'Gilded Arcana', description: 'Gold-framed fantasy creatures. The frame is a field, so each card picks sapphire or crimson.',
    create: gilded },
  { name: 'Neon Circuit', description: 'Full-art cyberpunk units with a glowing stat rail down the side.',
    create: neon },
  { name: 'Ink & Woodcut', description: 'Landscape location cards in black ink with a red accent.',
    create: ink },
  { name: 'Storybook Pastel', description: 'Cozy companions with a round art window and heart and paw stats.',
    create: storybook },
  { name: 'Gazette', description: 'A 1930s newspaper front page: headline, photo, caption and two columns of rules.',
    create: gazette },
  { name: 'Comic', description: 'Classic superhero comic with a tilted art panel and a starburst cost.',
    create: comic },
  { name: 'Cozy Anime', description: 'Old-school slice of life with washi tape and a notebook-lined text box.',
    create: anime },
  { name: 'Cartoon', description: 'Wobbly outlines and candy colours, bright and goofy.',
    create: cartoon },
  { name: 'Minimalist', description: 'Clean and sleek with one orange accent. A dark frame is in the library too.',
    create: minimal },
  { name: 'Naturalist', description: 'A field guide of creatures and plants, with public domain art from Ernst Haeckel\'s 1904 plates.',
    create: naturalist },
  { name: 'Ember & Tide (playable game)', description: 'A small, complete example game on the Gilded Arcana cards: two decks, rules, abilities and a bot to play against on the Table.',
    create: () => emberAndTide(gilded()) },
]
