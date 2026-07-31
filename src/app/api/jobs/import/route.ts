import { NextRequest, NextResponse } from 'next/server'
import { fetchPosting, postingFromPaste, ExtractionError } from '@/lib/job-extract'
import { extractIntel, AiNotConfiguredError } from '@/lib/ai-stages'
import type { JobPosting } from '@/types/job-search'

/**
 * Import a job posting, from a URL or pasted text, and analyze it.
 *
 * Extraction failures return 422 with a `remedy` the UI shows verbatim. Many
 * large employers block automated fetches outright, so "paste it instead" is a
 * normal, expected outcome here — not an error state to bury.
 */
export async function POST(request: NextRequest) {
  let body: { url?: string; text?: string; hints?: Partial<JobPosting>; analyze?: boolean }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const { url, text, hints, analyze = true } = body

  if (!url && !text) {
    return NextResponse.json(
      { error: 'Provide either a job posting URL or the description text.' },
      { status: 400 }
    )
  }

  let posting: JobPosting

  if (text?.trim()) {
    posting = postingFromPaste(text, hints)
  } else {
    try {
      posting = await fetchPosting(url!)
    } catch (error) {
      if (error instanceof ExtractionError) {
        return NextResponse.json(
          { error: error.message, remedy: error.remedy, canPaste: true },
          { status: 422 }
        )
      }
      console.error('Import error:', error)
      return NextResponse.json({ error: 'Failed to import the posting.' }, { status: 500 })
    }
  }

  if (!analyze) {
    return NextResponse.json({ posting })
  }

  // Analysis is best-effort: a successfully captured posting should still land
  // in the pipeline even if the AI step fails or no API key is configured.
  try {
    const intel = await extractIntel(posting.description)
    return NextResponse.json({ posting, intel })
  } catch (error) {
    if (!(error instanceof AiNotConfiguredError)) {
      console.error('Intel extraction failed:', error)
    }
    return NextResponse.json({
      posting,
      intelError:
        error instanceof AiNotConfiguredError
          ? error.message
          : 'Captured the posting, but requirement analysis failed. You can retry it from the opportunity page.',
    })
  }
}
