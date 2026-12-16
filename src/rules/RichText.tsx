import { Fragment, type ReactNode, useContext, useMemo } from 'react'
import { AssetsContext } from '../library/AssetsContext'
import type { Keyword } from '../project/types'
import { iconFinder } from '../render/icons'
import { parseInline } from '../render/textLayout'
import { keywordNamed, keywordPattern } from './model'

// Shows rules text as formatted text. It understands a small part of
// Markdown, the plain-text style of writing that many note apps use:
//
//   # Big heading            ## Smaller heading
//   - a bullet point         1. a numbered step
//   > an example or a tip, shown in a box
//   **bold**  *italic*  __underline__  and icons like {Flame}
//
// Each new line in what you type is a new line here too, and an empty line
// starts a new paragraph. Keywords from the glossary become links.

type Props = {
  text: string
  glossary?: Keyword[]
  onKeyword?: (keyword: Keyword) => void
  // Just one line of text, without paragraphs, lists or headings.
  inline?: boolean
}

// What one line of text turned out to be.
type Line =
  | { kind: 'heading'; level: 1 | 2; text: string }
  | { kind: 'bullet' | 'number' | 'quote' | 'text'; text: string }
  | { kind: 'blank' }

function readLine(line: string): Line {
  let m: RegExpMatchArray | null
  if ((m = line.match(/^(#{1,3})\s+(.*)$/))) return { kind: 'heading', level: m[1].length === 1 ? 1 : 2, text: m[2] }
  // "* " with a space is a bullet; "*word*" without one is italic.
  if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) return { kind: 'bullet', text: m[1] }
  if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) return { kind: 'number', text: m[1] }
  if ((m = line.match(/^>\s?(.*)$/))) return { kind: 'quote', text: m[1] }
  return line.trim() ? { kind: 'text', text: line } : { kind: 'blank' }
}

const NO_KEYWORDS: Keyword[] = []

export function RichText({ text, glossary = NO_KEYWORDS, onKeyword, inline }: Props) {
  const assets = useContext(AssetsContext)
  const pattern = useMemo(() => keywordPattern(glossary), [glossary])

  // Turns one line into styled pieces, icons and keyword links.
  const renderInline = (line: string): ReactNode[] =>
    parseInline(line, iconFinder(assets)).map((run, i) => {
      if (run.icon) {
        const asset = assets.get(run.icon)
        return asset ? <img key={i} className="rich-icon" src={asset.src} alt={asset.name} title={asset.name} /> : null
      }
      const style = {
        fontWeight: run.bold ? 700 : undefined,
        fontStyle: run.italic ? 'italic' : undefined,
        textDecoration: run.underline ? 'underline' : undefined,
      }
      return <span key={i} style={style}>{linkKeywords(run.text)}</span>
    })

  // Splits text around keyword names and makes each name a link.
  function linkKeywords(text: string): ReactNode {
    if (!pattern) return text
    const pieces: ReactNode[] = []
    let last = 0
    for (const match of text.matchAll(pattern)) {
      const keyword = keywordNamed(glossary, match[1])
      if (!keyword) continue
      pieces.push(text.slice(last, match.index))
      pieces.push(
        <button key={match.index} type="button" className="keyword-link" title={keyword.text || 'No reminder text yet'}
          onClick={() => onKeyword?.(keyword)}>
          {match[1]}
        </button>,
      )
      last = match.index + match[1].length
    }
    pieces.push(text.slice(last))
    return pieces
  }

  if (inline) return <>{renderInline(text)}</>

  // Groups lines into blocks: list items next to each other become one list,
  // and text lines next to each other become one paragraph.
  const blocks: ReactNode[] = []
  const lines = text.split('\n').map(readLine)
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]
    if (line.kind === 'blank') {
      i++
      continue
    }
    if (line.kind === 'heading') {
      const Tag = line.level === 1 ? 'h3' : 'h4'
      blocks.push(<Tag key={i}>{renderInline(line.text)}</Tag>)
      i++
      continue
    }
    // Collect the run of lines of the same kind.
    const start = i
    const group: string[] = []
    while (i < lines.length && lines[i].kind === line.kind) {
      group.push((lines[i] as { text: string }).text)
      i++
    }
    const withBreaks = group.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{renderInline(t)}</Fragment>)
    if (line.kind === 'bullet') blocks.push(<ul key={start}>{group.map((t, j) => <li key={j}>{renderInline(t)}</li>)}</ul>)
    else if (line.kind === 'number') blocks.push(<ol key={start}>{group.map((t, j) => <li key={j}>{renderInline(t)}</li>)}</ol>)
    else if (line.kind === 'quote') blocks.push(<blockquote key={start}>{withBreaks}</blockquote>)
    else blocks.push(<p key={start}>{withBreaks}</p>)
  }
  return <div className="rich-text">{blocks}</div>
}
