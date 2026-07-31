import { NextRequest, NextResponse } from 'next/server'
import { generateArtifact, AiNotConfiguredError } from '@/lib/ai-stages'
import type {
  ArtifactKind,
  JobPosting,
  CandidateProfile,
  Contact,
  Alignment,
} from '@/types/job-search'

const VALID_KINDS: ArtifactKind[] = [
  'resume-summary',
  'cover-letter',
  'referral-ask',
  'recruiter-outreach',
  'hiring-manager-note',
  'follow-up',
  'thank-you',
]

/** Produce a tailored document or outreach message for an opportunity. */
export async function POST(request: NextRequest) {
  try {
    const body: {
      kind: ArtifactKind
      posting: JobPosting
      profile: CandidateProfile
      contact?: Contact
      alignment?: Alignment
      extraContext?: string
    } = await request.json()

    if (!VALID_KINDS.includes(body.kind)) {
      return NextResponse.json({ error: 'Unknown document type.' }, { status: 400 })
    }

    if (!body.posting?.description || !body.profile?.resumeText?.trim()) {
      return NextResponse.json(
        { error: 'A job posting and your profile are both required.' },
        { status: 400 }
      )
    }

    const bodyText = await generateArtifact(body)
    return NextResponse.json({ body: bodyText })
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('Generation error:', error)
    return NextResponse.json({ error: 'Failed to generate the document.' }, { status: 500 })
  }
}
