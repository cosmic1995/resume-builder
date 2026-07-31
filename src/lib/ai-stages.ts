/**
 * AI stages of the campaign pipeline.
 *
 * Separate from `gemini.ts` (which holds the original resume-builder prompts)
 * because these prompts share a governing constraint the old ones don't:
 *
 *   Polished prose is no longer a signal. With most applications now AI-written,
 *   the scarce thing is *substantiated* claims. So every prompt here is told to
 *   work from the candidate's actual evidence and to declare what it cannot
 *   support, rather than to write something impressive.
 *
 * See docs/job-market-research-2026.md §4.
 */

import { gemini } from '@/lib/gemini'
import type {
  JobIntel,
  FitEvaluation,
  Alignment,
  CandidateProfile,
  JobPosting,
  ArtifactKind,
  Contact,
  StrategyBrief,
  FunnelMetrics,
  Opportunity,
} from '@/types/job-search'
import { DESIGN_SIGNAL_SKILLS, BENCHMARKS } from '@/lib/playbook'

/** Shared honesty clause applied to every generative prompt. */
const GROUNDING_RULES = `
GROUNDING RULES (these override any instinct to sound impressive):
- Use ONLY facts present in the candidate material. Never invent employers, dates, metrics, or outcomes.
- If a strong claim would need a number the candidate did not provide, write the claim without the number rather than inventing one.
- Anything you cannot ground in the candidate material must be reported in "unsupportedClaims" instead of being asserted.
- Prefer specific evidence ("rebuilt the design system three product teams shipped on") over adjectives ("passionate, detail-oriented").
- Plain text only. No tables, columns, graphics, or unusual characters — ATS parsers mis-categorize them.`

/**
 * Thrown when no Gemini key is configured. Distinguished from a genuine model
 * failure so the UI can tell the user to set the key rather than showing them a
 * generic error they cannot act on.
 */
export class AiNotConfiguredError extends Error {
  constructor() {
    super('No GEMINI_API_KEY is configured, so AI steps are unavailable. Add one to .env.local and restart.')
    this.name = 'AiNotConfiguredError'
  }
}

function assertConfigured() {
  if (!process.env.GEMINI_API_KEY) throw new AiNotConfiguredError()
}

/** Call Gemini and parse a JSON object out of the response. */
async function generateJson<T>(prompt: string, stage: string): Promise<T> {
  assertConfigured()
  const result = await gemini.generateContent(prompt)
  const text = result.response.text()

  // Models wrap JSON in fences inconsistently; strip then take the outermost object.
  const cleaned = text
    .replace(/^```(?:json)?/gim, '')
    .replace(/```$/gm, '')
    .trim()

  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) {
    throw new Error(`${stage}: model did not return JSON`)
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T
  } catch {
    throw new Error(`${stage}: model returned malformed JSON`)
  }
}

async function generateText(prompt: string): Promise<string> {
  assertConfigured()
  const result = await gemini.generateContent(prompt)
  return result.response.text().replace(/^```[a-z]*\n?/gim, '').replace(/```$/gm, '').trim()
}

/** Compact the profile into prompt context. */
function profileContext(profile: CandidateProfile): string {
  const evidence = profile.evidence?.length
    ? profile.evidence
        .map((e) => `- ${e.title}: ${e.outcome}${e.proofUrl ? ` (proof: ${e.proofUrl})` : ''}`)
        .join('\n')
    : '(none recorded)'

  return `NAME: ${profile.fullName || '(not given)'}
HEADLINE: ${profile.headline || '(not given)'}
SKILLS: ${profile.skills?.join(', ') || '(none listed)'}

VERIFIED EVIDENCE / PROOF POINTS:
${evidence}

RESUME:
${profile.resumeText || '(no resume text provided)'}`
}

function postingContext(posting: JobPosting): string {
  return `ROLE: ${posting.title}
COMPANY: ${posting.company}
LOCATION: ${posting.location ?? 'not stated'}${
    posting.workplaceType ? ` (${posting.workplaceType})` : ''
  }

DESCRIPTION:
${posting.description}`
}

/* ------------------------------------------------------------------ */
/* Analyze                                                             */
/* ------------------------------------------------------------------ */

/**
 * Decompose a posting into requirements, separating hard filters from
 * nice-to-haves — ATS and recruiter screens gate on the former, so conflating
 * them makes every later stage misjudge fit.
 */
export async function extractIntel(description: string): Promise<JobIntel> {
  const prompt = `You are a recruiting operations analyst. Decompose this job posting.

Separate MUST-HAVE requirements (stated as required, or clearly gating) from NICE-TO-HAVE ones.
Also infer "signals": what this team appears to actually value, read between the lines of how the posting is written.

${description}

Respond with ONLY JSON:
{
  "requirements": [{"text": "...", "kind": "must-have" | "nice-to-have", "keyword": "short keyword form"}],
  "atsKeywords": ["exact terms an ATS would match on"],
  "experienceLevel": "e.g. Senior (5-8 years)",
  "responsibilities": ["..."],
  "signals": ["what this team really cares about, inferred"]
}`

  return generateJson<JobIntel>(prompt, 'Analyze')
}

/* ------------------------------------------------------------------ */
/* Evaluate                                                            */
/* ------------------------------------------------------------------ */

/**
 * Decide whether this role deserves a slot.
 *
 * The prompt is explicitly licensed to say "skip". With roughly 1 in 33
 * applications reaching an interview, an evaluator that rates everything
 * "good fit" is worse than useless — it spends the user's limited effort on
 * applications that were never going to convert.
 */
export async function evaluateFit(
  posting: JobPosting,
  profile: CandidateProfile,
  intel?: JobIntel
): Promise<FitEvaluation> {
  const isDesignRole = /design|ux|ui|product design|research/i.test(posting.title)

  const designGuidance = isDesignRole
    ? `
DESIGN-MARKET CALIBRATION (2026):
AI commoditized design output, so judgment is the scarce signal. Weight accordingly:
- HIGH value: ${DESIGN_SIGNAL_SKILLS.differentiating.join('; ')}
- MODERATE value: ${DESIGN_SIGNAL_SKILLS.valuable.join('; ')}
- NEAR-ZERO differentiation (table stakes, do not treat as a strength): ${DESIGN_SIGNAL_SKILLS.tableStakes.join('; ')}`
    : ''

  const prompt = `You are a blunt, experienced hiring advisor. Decide whether this candidate should spend one of their limited application slots on this role.

Be honest. In this market roughly 1 in 33 applications reaches an interview, so a low-fit application has a real cost. You are expected to return "skip" when that is the right answer, and "stretch" when the candidate should only apply if they can secure a referral first.

${postingContext(posting)}
${intel ? `\nMUST-HAVES:\n${intel.requirements.filter((r) => r.kind === 'must-have').map((r) => `- ${r.text}`).join('\n')}` : ''}
${designGuidance}

CANDIDATE:
${profileContext(profile)}

${GROUNDING_RULES}

For every strength you claim, cite the specific evidence from the candidate material that proves it. If you cannot cite evidence, it is not a strength — it is a gap.

Respond with ONLY JSON:
{
  "verdict": "strong" | "stretch" | "skip",
  "score": 0-100,
  "rationale": "2-4 sentences, direct and specific",
  "strengths": [{"requirement": "the requirement met", "evidence": "the specific proof from their history"}],
  "gaps": [{"requirement": "...", "severity": "blocking" | "notable" | "minor", "mitigation": "what would close or offset it"}],
  "preWork": ["concrete things to do before applying, most important first"]
}`

  const result = await generateJson<Omit<FitEvaluation, 'evaluatedAt'>>(prompt, 'Evaluate')
  return { ...result, evaluatedAt: new Date().toISOString() }
}

/* ------------------------------------------------------------------ */
/* Align                                                               */
/* ------------------------------------------------------------------ */

/** Map the candidate's real history onto this posting's requirements. */
export async function buildAlignment(
  posting: JobPosting,
  profile: CandidateProfile,
  intel?: JobIntel
): Promise<Alignment> {
  const prompt = `You are an expert resume strategist. Re-aim this candidate's existing experience at this specific role.

You are NOT writing new experience. You are selecting and re-framing what they already did so a screener sees the match in seconds.

${postingContext(posting)}
${intel ? `\nREQUIREMENTS:\n${intel.requirements.map((r) => `- [${r.kind}] ${r.text}`).join('\n')}` : ''}

CANDIDATE:
${profileContext(profile)}

${GROUNDING_RULES}

Each bullet must answer a specific requirement from the posting. Lead with the outcome, not the activity.

Respond with ONLY JSON:
{
  "summary": "3-4 line professional summary aimed at this role",
  "bullets": [{"requirement": "the requirement this answers", "bullet": "the rewritten bullet", "sourceExperience": "which role it came from"}],
  "prioritizedSkills": ["skills to surface, most relevant to this posting first"],
  "unsupportedClaims": ["claims this role wants that the candidate's material does NOT support — be thorough and honest here"]
}`

  const result = await generateJson<Omit<Alignment, 'alignedAt'>>(prompt, 'Align')
  return { ...result, alignedAt: new Date().toISOString() }
}

/* ------------------------------------------------------------------ */
/* Create + Connect + Follow up                                        */
/* ------------------------------------------------------------------ */

const ARTIFACT_BRIEFS: Record<ArtifactKind, string> = {
  'resume-summary':
    'A 3-4 line resume summary for this role. Plain text, no fluff adjectives.',
  'cover-letter':
    'A cover letter under 250 words. Open with why this specific role, not a greeting template. One paragraph of concrete proof. Close with a clear ask.',
  'referral-ask':
    'A short message asking this contact for a referral. Under 120 words. Make it easy to say yes: state the role, one line on why you fit, and offer to send a blurb they can forward. Never guilt or pressure.',
  'recruiter-outreach':
    'A LinkedIn/email note to a recruiter. Under 120 words. Lead with the single most relevant proof point.',
  'hiring-manager-note':
    'A direct note to the hiring manager. Under 150 words. Show you understand the problem their team is solving, and point to evidence you have solved something similar.',
  'follow-up':
    'A follow-up on a submitted application. Under 100 words. It must add NEW information or a specific reference to the role — a generic "just checking in" gets ignored at the same rate as sending nothing.',
  'thank-you':
    'A post-interview thank-you. Under 120 words. Reference something specific that was discussed and add one thing you did not get to say.',
}

export async function generateArtifact(params: {
  kind: ArtifactKind
  posting: JobPosting
  profile: CandidateProfile
  contact?: Contact
  alignment?: Alignment
  /** Anything the user wants worked in — interview notes, a specific angle. */
  extraContext?: string
}): Promise<string> {
  const { kind, posting, profile, contact, alignment, extraContext } = params

  const contactBlock = contact
    ? `\nRECIPIENT: ${contact.name}${contact.title ? `, ${contact.title}` : ''} (${contact.role.replace(/-/g, ' ')}, ${contact.strength} tie)${contact.notes ? `\nNotes: ${contact.notes}` : ''}`
    : ''

  const alignmentBlock = alignment
    ? `\nSTRONGEST ANGLES ALREADY IDENTIFIED:\n${alignment.bullets.slice(0, 5).map((b) => `- ${b.bullet}`).join('\n')}`
    : ''

  const prompt = `You are writing on behalf of this candidate. Write in their voice: direct, specific, no corporate filler.

TASK: ${ARTIFACT_BRIEFS[kind]}

${postingContext(posting)}
${contactBlock}
${alignmentBlock}

CANDIDATE:
${profileContext(profile)}
${extraContext ? `\nADDITIONAL CONTEXT FROM THE USER:\n${extraContext}` : ''}

${GROUNDING_RULES}

Avoid: "I am writing to express my interest", "I am passionate about", "team player", "hit the ground running".

Respond with ONLY the message text. No subject line unless it is an email, no commentary, no placeholders like [Your Name] — use the candidate's real name.`

  return generateText(prompt)
}

/* ------------------------------------------------------------------ */
/* Strategy                                                            */
/* ------------------------------------------------------------------ */

/**
 * Read the user's actual funnel and tell them what to change.
 *
 * Grounded in their real numbers rather than generic advice — the whole point
 * of tracking the pipeline is that strategy can be data-driven by week three.
 */
export async function buildStrategy(params: {
  metrics: FunnelMetrics
  opportunities: Opportunity[]
  profile: CandidateProfile | null
}): Promise<StrategyBrief> {
  const { metrics, opportunities, profile } = params

  const pipeline = opportunities
    .slice(0, 40)
    .map(
      (o) =>
        `- ${o.posting.title} @ ${o.posting.company} | stage: ${o.stage} | channel: ${o.channel}` +
        `${o.evaluation ? ` | fit: ${o.evaluation.verdict} (${o.evaluation.score})` : ''}` +
        ` | advocates: ${o.contacts.filter((c) => c.advocating).length}`
    )
    .join('\n')

  const prompt = `You are a job search strategist reviewing a candidate's real campaign data. Be specific and blunt — no generic advice.

THEIR FUNNEL:
- Total tracked: ${metrics.total}
- Applied: ${metrics.applied}
- Employer responded: ${metrics.responded}
- Response rate: ${(metrics.responseRate * 100).toFixed(1)}%
- Share of applications sent cold: ${(metrics.coldShare * 100).toFixed(0)}%
- Active roles with a real advocate: ${(metrics.referralCoverage * 100).toFixed(0)}%
- Overdue follow-ups: ${metrics.overdueTasks}

MARKET BASELINES FOR COMPARISON:
- Typical response rate: ${(BENCHMARKS.marketResponseRate * 100).toFixed(1)}% (about 1 in 33)
- A healthy referral-led campaign: ${(BENCHMARKS.healthyResponseRate * 100).toFixed(0)}%
- Target advocate coverage: ${(BENCHMARKS.targetReferralCoverage * 100).toFixed(0)}%
- Cold-application share above ${(BENCHMARKS.coldShareWarning * 100).toFixed(0)}% indicates spray-and-pray
- Referrals are ~7% of applicants but ~40% of hires

PIPELINE:
${pipeline || '(empty)'}

CANDIDATE TARGET: ${profile?.targetTitles?.join(', ') || 'not specified'}

Judge their campaign against the baselines. If their volume is too low to draw conclusions, say that plainly instead of over-reading noise. If they are applying cold at scale, say so directly.

Respond with ONLY JSON:
{
  "diagnosis": "3-5 sentences on what their data actually shows",
  "actions": [{"action": "specific thing to do this week", "why": "what in their data motivates it", "effort": "quick" | "medium" | "deep"}],
  "stopDoing": ["specific behaviours their data says are wasting effort"],
  "targets": ["companies or role types worth aiming at next, and why"]
}`

  const result = await generateJson<Omit<StrategyBrief, 'generatedAt'>>(prompt, 'Strategy')
  return { ...result, generatedAt: new Date().toISOString() }
}
