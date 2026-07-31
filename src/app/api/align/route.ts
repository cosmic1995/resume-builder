import { NextRequest, NextResponse } from 'next/server'
import { buildAlignment, AiNotConfiguredError } from '@/lib/ai-stages'
import type { JobPosting, CandidateProfile, JobIntel } from '@/types/job-search'

/** Re-aim the candidate's existing experience at a specific posting. */
export async function POST(request: NextRequest) {
  try {
    const {
      posting,
      profile,
      intel,
    }: { posting: JobPosting; profile: CandidateProfile; intel?: JobIntel } = await request.json()

    if (!posting?.description) {
      return NextResponse.json({ error: 'A job posting is required.' }, { status: 400 })
    }

    if (!profile?.resumeText?.trim()) {
      return NextResponse.json(
        { error: 'Add your resume in Profile first — there is nothing to align without it.' },
        { status: 400 }
      )
    }

    const alignment = await buildAlignment(posting, profile, intel)
    return NextResponse.json(alignment)
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('Alignment error:', error)
    return NextResponse.json({ error: 'Failed to build the alignment.' }, { status: 500 })
  }
}
