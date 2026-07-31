import { NextRequest, NextResponse } from 'next/server'
import { evaluateFit, AiNotConfiguredError } from '@/lib/ai-stages'
import type { JobPosting, CandidateProfile, JobIntel } from '@/types/job-search'

/** Score a posting against the candidate and return an apply/stretch/skip verdict. */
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
        { error: 'Add your resume in Profile first — fit cannot be judged without your history.' },
        { status: 400 }
      )
    }

    const evaluation = await evaluateFit(posting, profile, intel)
    return NextResponse.json(evaluation)
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('Evaluation error:', error)
    return NextResponse.json({ error: 'Failed to evaluate fit.' }, { status: 500 })
  }
}
