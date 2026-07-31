/**
 * Research-derived constants.
 *
 * Everything here traces to a citation in docs/job-market-research-2026.md.
 * Keeping these in one file means the app's opinions are auditable rather than
 * scattered as magic numbers across components — if the market shifts, this is
 * the file you edit.
 */

import type { Stage, Channel, ContactStrength } from '@/types/job-search'

/** Funnel order. Index is used for progress rendering and stage comparisons. */
export const STAGES: { id: Stage; label: string; description: string }[] = [
  { id: 'discovered', label: 'Discovered', description: 'Captured, not yet assessed' },
  { id: 'evaluating', label: 'Evaluating', description: 'Deciding whether it deserves a slot' },
  { id: 'tailoring', label: 'Tailoring', description: 'Aligning evidence to the requirements' },
  { id: 'applied', label: 'Applied', description: 'Submitted, follow-up clock running' },
  { id: 'screening', label: 'Screening', description: 'Recruiter or take-home stage' },
  { id: 'interviewing', label: 'Interviewing', description: 'In the loop' },
  { id: 'offer', label: 'Offer', description: 'Negotiating' },
  { id: 'closed', label: 'Closed', description: 'Rejected, withdrawn, or accepted' },
]

export const stageIndex = (stage: Stage) => STAGES.findIndex((s) => s.id === stage)

/** Stages that count as the employer having engaged back. */
export const RESPONDED_STAGES: Stage[] = ['screening', 'interviewing', 'offer']

export const CHANNELS: { id: Channel; label: string; hint: string }[] = [
  { id: 'referral', label: 'Referral', hint: '~7% of applicants, ~40% of hires' },
  { id: 'network', label: 'Network', hint: 'Surfaced by a contact, no formal referral yet' },
  { id: 'recruiter', label: 'Recruiter', hint: 'Inbound or agency-sourced' },
  { id: 'direct', label: 'Direct', hint: 'Company site, no intermediary' },
  { id: 'cold', label: 'Cold', hint: 'Job board application — 0.1–2% convert' },
]

/**
 * Follow-up cadence.
 *
 * First touch at 7 business days sits at the conservative end of the 7–10 day
 * window sources recommend. The cap is 3 because sources converge on 2–3 as the
 * point where persistence reads as pestering.
 */
export const FOLLOW_UP_CADENCE = {
  /** Business days after applying before the first follow-up. */
  firstTouchBusinessDays: 7,
  /** Business days between subsequent follow-ups. */
  intervalBusinessDays: 7,
  /** Hard ceiling on follow-ups per application. */
  maxFollowUps: 3,
  /** Business days after an interview to send a thank-you (send fast). */
  postInterviewDays: 1,
} as const

/**
 * Target effort split. Sources recommend 80% networking / 20% applications on
 * the grounds that cold applications convert at 0.1–2% while referrals convert
 * near 30%.
 */
export const EFFORT_TARGET = {
  networkingShare: 0.8,
  applicationShare: 0.2,
  /** Sources suggest capping cold applications at 1–2 per week. */
  maxColdApplicationsPerWeek: 2,
} as const

/**
 * Benchmarks the strategy dashboard grades the user's own funnel against.
 * These are market baselines, not goals — beating them is the point.
 */
export const BENCHMARKS = {
  /** Market baseline: roughly 1 in 33 applications reaches an interview. */
  marketResponseRate: 1 / 33,
  /** A well-run, referral-led campaign should clear this. */
  healthyResponseRate: 0.15,
  /** Share of active opportunities that should have a real advocate. */
  targetReferralCoverage: 0.5,
  /** Above this share of cold applications, the campaign is drifting to spray-and-pray. */
  coldShareWarning: 0.6,
} as const

/** Weight applied when scoring how much a contact can actually move a decision. */
export const CONTACT_WEIGHT: Record<ContactStrength, number> = {
  /** Has worked with you; can vouch for output, not just existence. */
  strong: 1,
  medium: 0.5,
  /** Surfaces openings, rarely converts them. */
  weak: 0.2,
}

/**
 * Skills the 2026 design market actually pays for, ranked by scarcity.
 *
 * The ordering encodes the central finding for design roles: AI commoditized
 * output, so judgment is what remains scarce. Tool proficiency is table stakes
 * and scores near zero.
 */
export const DESIGN_SIGNAL_SKILLS = {
  differentiating: [
    'UX research that changed a product decision',
    'Design systems adopted across multiple teams',
    'Accessibility outcomes (WCAG, audits, remediation)',
    'Product thinking and strategy',
    'Stakeholder communication and design leadership',
    'Measurable outcomes from shipped work',
  ],
  valuable: [
    'Interaction design',
    'Prototyping and usability testing',
    'AI-assisted design workflows',
    'Basic front-end knowledge (HTML/CSS/JS)',
  ],
  tableStakes: ['Figma', 'Adobe Creative Suite', 'Wireframing', 'Visual/UI design'],
} as const

/** Copy shown to the user to explain why the app pushes the way it does. */
export const MARKET_FACTS: { stat: string; claim: string; source: string }[] = [
  {
    stat: '1 in 33',
    claim: 'Applications that reach an interview today, down from 1 in 7 a decade ago.',
    source: 'Hunter Recruiting, 2026',
  },
  {
    stat: '87%',
    claim: 'Of applications are screened by AI before a human sees them.',
    source: 'Tracker RMS, 2026',
  },
  {
    stat: '7% → 40%',
    claim: 'Referrals are 7% of applicants but roughly 40% of hires.',
    source: 'refer.me, 2026',
  },
  {
    stat: '+30%',
    claim: 'Response-rate lift from a personalized follow-up. Generic ones do nothing.',
    source: 'CareerBldr, 2026',
  },
  {
    stat: '70%',
    claim: 'Of employers now prioritize demonstrable skills over degrees.',
    source: 'Pin, 2026',
  },
  {
    stat: '82%',
    claim: 'Of design leaders say demand for designers has grown or held steady.',
    source: 'UX Design Institute, 2026',
  },
]

/** Add N business days to a date, skipping weekends. */
export function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from)
  let remaining = days
  while (remaining > 0) {
    result.setDate(result.getDate() + 1)
    const day = result.getDay()
    if (day !== 0 && day !== 6) remaining--
  }
  return result
}
