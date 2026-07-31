import { NextRequest, NextResponse } from 'next/server'
import { buildStrategy, AiNotConfiguredError } from '@/lib/ai-stages'
import type { Opportunity, CandidateProfile } from '@/types/job-search'
import { computeMetrics } from '@/lib/metrics'

/**
 * Read the user's real funnel and return a weekly plan.
 *
 * Metrics are recomputed server-side from the opportunities rather than trusted
 * from the client, so the numbers the model reasons over always match the data.
 */
export async function POST(request: NextRequest) {
  try {
    const {
      opportunities,
      profile,
    }: { opportunities: Opportunity[]; profile: CandidateProfile | null } = await request.json()

    if (!Array.isArray(opportunities) || opportunities.length === 0) {
      return NextResponse.json(
        { error: 'Track at least one opportunity before asking for strategy.' },
        { status: 400 }
      )
    }

    const metrics = computeMetrics(opportunities)
    const brief = await buildStrategy({ metrics, opportunities, profile })
    return NextResponse.json({ brief, metrics })
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('Strategy error:', error)
    return NextResponse.json({ error: 'Failed to build the strategy brief.' }, { status: 500 })
  }
}
