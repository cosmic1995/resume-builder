/**
 * Job posting extraction.
 *
 * Strategy, in order of reliability:
 *   1. schema.org `JobPosting` JSON-LD. Greenhouse, Lever, Workday, Phenom,
 *      SmartRecruiters and most modern boards emit it for Google Jobs indexing.
 *      When present it gives us clean, structured, already-parsed fields.
 *   2. HTML body text stripped to plain text, trimmed to the densest region.
 *      Lossy, but usually enough for the AI stages to work with.
 *
 * When both fail we say so plainly and hand back to paste. Large employers
 * (HPE's careers portal among them) actively block non-browser fetches, and
 * pretending otherwise would produce silent garbage input to every downstream
 * stage. A wrong job description is worse than no job description.
 */

import type { JobPosting } from '@/types/job-search'

export class ExtractionError extends Error {
  constructor(
    message: string,
    /** Shown to the user as the recommended next step. */
    readonly remedy: string
  ) {
    super(message)
    this.name = 'ExtractionError'
  }
}

const PASTE_REMEDY =
  'Open the posting in your browser, copy the description, and paste it in — every downstream stage works identically from pasted text.'

/** Browser-ish headers. Some boards 403 anything that looks automated. */
const FETCH_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

export async function fetchPosting(url: string): Promise<JobPosting> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new ExtractionError('That does not look like a valid URL.', 'Check the link and try again.')
  }

  if (!/^https?:$/.test(parsed.protocol)) {
    throw new ExtractionError('Only http and https links can be imported.', PASTE_REMEDY)
  }

  let response: Response
  try {
    response = await fetch(parsed.toString(), {
      headers: FETCH_HEADERS,
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    })
  } catch (error) {
    const reason = error instanceof Error && error.name === 'TimeoutError' ? 'timed out' : 'was unreachable'
    throw new ExtractionError(`The posting ${reason}.`, PASTE_REMEDY)
  }

  if (!response.ok) {
    // 403 is the common case: the board is deliberately refusing bots.
    const blocked = response.status === 403 || response.status === 401 || response.status === 429
    throw new ExtractionError(
      blocked
        ? `${parsed.hostname} blocks automated access (HTTP ${response.status}).`
        : `Could not load the posting (HTTP ${response.status}).`,
      PASTE_REMEDY
    )
  }

  const html = await response.text()
  const posting = extractFromHtml(html, parsed.toString())

  if (!posting.description || posting.description.length < 200) {
    throw new ExtractionError(
      'The page loaded but no job description could be found in it — it is most likely rendered by JavaScript after load.',
      PASTE_REMEDY
    )
  }

  return posting
}

/** Parse a fetched HTML document into a JobPosting. Exported for testing. */
export function extractFromHtml(html: string, url: string): JobPosting {
  const structured = extractJsonLd(html)

  if (structured) {
    return {
      url,
      title: structured.title || titleFromHtml(html) || 'Untitled role',
      company: structured.company || hostToCompany(url),
      location: structured.location,
      workplaceType: structured.workplaceType,
      employmentType: structured.employmentType,
      salaryText: structured.salaryText,
      postedAt: structured.postedAt,
      description: structured.description,
      source: 'url',
      structured: true,
    }
  }

  return {
    url,
    title: titleFromHtml(html) || 'Untitled role',
    company: hostToCompany(url),
    description: htmlToText(html),
    source: 'url',
    structured: false,
  }
}

interface StructuredPosting {
  title?: string
  company?: string
  location?: string
  workplaceType?: string
  employmentType?: string
  salaryText?: string
  postedAt?: string
  description: string
}

/**
 * Pull a schema.org JobPosting out of any `<script type="application/ld+json">`
 * block. Handles the three shapes seen in the wild: a bare object, an array of
 * objects, and an `@graph` wrapper.
 */
function extractJsonLd(html: string): StructuredPosting | null {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]

  for (const [, raw] of blocks) {
    let data: unknown
    try {
      data = JSON.parse(raw.trim())
    } catch {
      continue
    }

    const node = findJobPostingNode(data)
    if (!node) continue

    const description = htmlToText(String(node.description ?? ''))
    if (!description) continue

    return {
      title: asString(node.title),
      company: asString(pick(node.hiringOrganization, 'name')),
      location: locationFromNode(node),
      workplaceType: asString(node.jobLocationType) === 'TELECOMMUTE' ? 'Remote' : undefined,
      employmentType: Array.isArray(node.employmentType)
        ? node.employmentType.join(', ')
        : asString(node.employmentType),
      salaryText: salaryFromNode(node),
      postedAt: asString(node.datePosted),
      description,
    }
  }

  return null
}

type Node = Record<string, unknown>

/** Depth-first search for a node whose @type includes JobPosting. */
function findJobPostingNode(data: unknown, depth = 0): Node | null {
  if (!data || typeof data !== 'object' || depth > 6) return null

  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findJobPostingNode(item, depth + 1)
      if (found) return found
    }
    return null
  }

  const node = data as Node
  const type = node['@type']
  const types = Array.isArray(type) ? type : [type]
  if (types.some((t) => typeof t === 'string' && t.toLowerCase() === 'jobposting')) {
    return node
  }

  if (node['@graph']) return findJobPostingNode(node['@graph'], depth + 1)
  return null
}

function locationFromNode(node: Node): string | undefined {
  const loc = node.jobLocation
  const first = Array.isArray(loc) ? loc[0] : loc
  const address = pick(first, 'address')
  if (!address || typeof address !== 'object') return undefined

  const a = address as Node
  const parts = [a.addressLocality, a.addressRegion, a.addressCountry]
    .map((p) => (typeof p === 'object' && p ? (p as Node).name : p))
    .filter((p): p is string => typeof p === 'string' && p.length > 0)

  return parts.length ? [...new Set(parts)].join(', ') : undefined
}

function salaryFromNode(node: Node): string | undefined {
  const salary = pick(node.baseSalary, 'value')
  if (!salary || typeof salary !== 'object') return undefined

  const v = salary as Node
  const currency = asString(pick(node.baseSalary, 'currency')) ?? ''
  const unit = asString(v.unitText)?.toLowerCase()
  const min = v.minValue ?? v.value
  const max = v.maxValue

  if (min == null) return undefined
  const range = max != null && max !== min ? `${min}–${max}` : String(min)
  return [currency, range, unit ? `per ${unit}` : ''].filter(Boolean).join(' ').trim()
}

function pick(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return undefined
  const target = Array.isArray(value) ? value[0] : value
  if (!target || typeof target !== 'object') return undefined
  return (target as Node)[key]
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function titleFromHtml(html: string): string | undefined {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
  if (og) return decodeEntities(og[1]).trim()

  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!title) return undefined
  // Strip the trailing " | Company Careers" boilerplate most boards append.
  return decodeEntities(title[1]).split(/\s+[|–-]\s+/)[0].trim()
}

function hostToCompany(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^(www|careers|jobs|boards|apply)\./, '')
    const name = host.split('.')[0]
    return name.charAt(0).toUpperCase() + name.slice(1)
  } catch {
    return 'Unknown company'
  }
}

/**
 * HTML → readable plain text. Preserves list and paragraph breaks, because
 * requirement bullets losing their boundaries is exactly the kind of damage
 * that makes downstream requirement extraction unreliable.
 */
export function htmlToText(html: string): string {
  // Some boards ship their description with the markup entity-escaped, so the
  // string contains "&lt;li&gt;" rather than "<li>". Stripping tags first would
  // leave those untouched and then decode them into visible tag soup. Pre-decode
  // only in that case — doing it unconditionally would let a literal "&lt;div&gt;"
  // inside real page copy turn into a tag and get stripped along with the text
  // after it.
  const hasRealTags = /<[a-z!/][^>]*>/i.test(html)
  const hasEscapedTags = /&lt;[a-z!/]/i.test(html)
  const source = !hasRealTags && hasEscapedTags ? decodeEntities(html) : html

  return decodeEntities(
    source
      .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/(p|div|section|article|h[1-6]|tr)>/gi, '\n\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim()
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match)
}

/**
 * Best-effort parse of a pasted job description. No AI — just enough structure
 * to name the card in the pipeline before the Analyze stage runs.
 */
export function postingFromPaste(text: string, hints?: Partial<JobPosting>): JobPosting {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  return {
    title: hints?.title || lines[0]?.slice(0, 120) || 'Pasted role',
    company: hints?.company || 'Unknown company',
    location: hints?.location,
    url: hints?.url,
    description: text.trim(),
    source: 'paste',
    structured: false,
  }
}
