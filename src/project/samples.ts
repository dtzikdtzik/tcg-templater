import { blankTemplate, starterTemplate } from '../editor/elements'
import { TEMPLATE_VERSION } from '../editor/storage'
import type { CardElement, FieldKind, ImageElement, ImageFit, TextElement } from '../editor/types'
import { newCardId } from './cards'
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
    text('el-name', 'Card name', [6.2, 5.8, 44, 5.8], 'Starlit Sentinel', { ...gold, fontSize: 10, ...field('Name', 'text') }),
    text('el-cost', 'Cost', [52, 4.7, 8, 8], '4', { ...gold, fontSize: 13, align: 'center', ...field('Cost', 'number') }),
    text('el-type', 'Type line', [7.2, 49.2, 48, 4.6], 'Creature — Guardian',
      { ...gold, bold: false, italic: true, fontSize: 6.8, ...field('Type', 'text') }),
    text('el-rules', 'Rules text', [8.4, 58, 46.2, 19.6], 'Rules', { fontSize: 6.6, lineHeight: 1.25, align: 'center',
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
      letterSpacing: 0.3, shadowColor: cyan, ...field('Name', 'text') }),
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
    text('el-rules', 'Rules text', [4.8, 63.6, 54, 17], 'Rules', { fontFamily: 'Verdana', fontSize: 5.6, lineHeight: 1.4,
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
      uppercase: true, letterSpacing: 0.3, align: 'center', fill: inkColour, ...field('Name', 'text') }),
    text('el-rules', 'Rules text', [7.6, 41.2, 72.8, 14.2], 'Rules', { fontSize: 6.4, lineHeight: 1.35, align: 'center',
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
    text('el-name', 'Card name', [9, 50.6, 45, 5.8], 'Name', { ...round, fontSize: 8.5, ...field('Name', 'text') }),
    text('el-rules', 'Rules text', [9.2, 61.2, 44.6, 17], 'Rules', { ...round, bold: false, fontSize: 6.2,
      lineHeight: 1.35, ...field('Rules', 'text') }),
    text('el-hearts', 'Hearts', [5.2, 77.2, 8, 6], '2', { ...round, fontSize: 9.5, fill: '#ffffff', outlineColor: brown,
      outlineWidth: 0.3, ...field('Hearts', 'number') }),
    text('el-paws', 'Paws', [49.8, 77, 8, 6], '3', { ...round, fontSize: 9.5, ...field('Paws', 'number') }),
  ], cards(
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Pip the Hearth-Keeper', cost: '2', hearts: '2', paws: '3',
      rules: 'Brew a {Teacup}: every friend heals 1 {Sparkle}.\nPip loves {Acorn} and rainy {Cloud} days.\n*Companion · Hearth*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Bramble the Gardener', cost: '1', hearts: '1', paws: '2',
      rules: 'Plant an {Acorn}: next turn it grows into a friend.\n*Companion · Garden*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Nimbus', cost: '3', hearts: '3', paws: '1',
      rules: 'When it rains {Cloud}, every friend gets a {Sparkle}.\n*Companion · Sky*' },
    { art: 'builtin:art/storybook/mushroom-cottage', name: 'Tea Time', cost: '0', hearts: '', paws: '',
      rules: 'Everyone stops for a {Teacup}.\nHeal 2 hearts and draw a {Mushroom}.\n*Treat*' },
  ), { background: '#ffd9e3' })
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
]
