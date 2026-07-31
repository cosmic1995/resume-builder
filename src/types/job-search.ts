/**
 * Domain model for the end-to-end job search campaign.
 *
 * The shape of this model is argued for in docs/job-market-research-2026.md.
 * Two decisions worth calling out, because they are not obvious:
 *
 * 1. `Contact` carries `strength`, not just a name. Weak ties surface openings;
 *    strong ties are what actually convert. Collapsing both into "a contact"
 *    would let the app report healthy networking when none of it can move a
 *    decision.
 * 2. `FitEvaluation` can return a `skip` verdict, and `Alignment` tracks claims
 *    the candidate cannot substantiate. With AI-written applications having
 *    devalued polished prose, unsupported claims are a liability, not filler.
 */

/** Where an opportunity sits in the funnel. Order is meaningful — see STAGES. */
export type Stage =
  | 'discovered'
  | 'evaluating'
  | 'tailoring'
  | 'applied'
  | 'screening'
  | 'interviewing'
  | 'offer'
  | 'closed'

/** How the opportunity entered the pipeline. Drives channel-mix reporting. */
export type Channel = 'cold' | 'referral' | 'recruiter' | 'network' | 'direct'

/** Should the user spend a slot on this? `stretch` means apply only with a referral. */
export type FitVerdict = 'strong' | 'stretch' | 'skip'

/** Relationship strength. Weak ties get you seen; strong ties get you hired. */
export type ContactStrength = 'strong' | 'medium' | 'weak'

export type ContactRole =
  | 'hiring-manager'
  | 'recruiter'
  | 'team-member'
  | 'referrer'
  | 'other'

export interface JobPosting {
  /** Canonical URL of the posting, when it came from the web. */
  url?: string
  title: string
  company: string
  location?: string
  /** 'onsite' | 'hybrid' | 'remote' — free-form because postings phrase it a hundred ways. */
  workplaceType?: string
  employmentType?: string
  salaryText?: string
  postedAt?: string
  /** Full plain-text description. The input to every AI stage. */
  description: string
  /** How we got the text — affects how much the user should trust the parse. */
  source: 'url' | 'paste' | 'manual'
  /** True when the text came from schema.org JSON-LD rather than HTML scraping. */
  structured?: boolean
}

/** Output of the Analyze stage: the posting decomposed into testable requirements. */
export interface Requirement {
  text: string
  /** Hard requirements are what ATS filters and recruiters screen on. */
  kind: 'must-have' | 'nice-to-have'
  /** Short keyword form, used for keyword coverage checks. */
  keyword?: string
}

export interface JobIntel {
  requirements: Requirement[]
  atsKeywords: string[]
  experienceLevel: string
  responsibilities: string[]
  /** What this team appears to actually value, read between the lines. */
  signals: string[]
}

/** Output of the Evaluate stage. Deliberately opinionated — it can say no. */
export interface FitEvaluation {
  verdict: FitVerdict
  /** 0-100. Not an ATS score — this is "should you spend a slot on this". */
  score: number
  /** One-paragraph plain-language rationale. */
  rationale: string
  /** Requirements the candidate clearly meets, with the evidence that proves it. */
  strengths: { requirement: string; evidence: string }[]
  /** Requirements the candidate does not meet. */
  gaps: { requirement: string; severity: 'blocking' | 'notable' | 'minor'; mitigation: string }[]
  /** Concrete things to do before applying. */
  preWork: string[]
  evaluatedAt: string
}

/** Output of the Align stage: how to bend the existing evidence toward this role. */
export interface Alignment {
  /** Rewritten bullets, each tied to the requirement it is answering. */
  bullets: { requirement: string; bullet: string; sourceExperience?: string }[]
  /** Role-specific professional summary. */
  summary: string
  /** Skills to surface, ordered by relevance to this posting. */
  prioritizedSkills: string[]
  /**
   * Claims the AI could not ground in the candidate's actual history.
   * Surfaced so the user can supply proof or drop them — never silently shipped.
   */
  unsupportedClaims: string[]
  alignedAt: string
}

export type ArtifactKind =
  | 'resume-summary'
  | 'cover-letter'
  | 'referral-ask'
  | 'recruiter-outreach'
  | 'hiring-manager-note'
  | 'follow-up'
  | 'thank-you'

export interface Artifact {
  id: string
  kind: ArtifactKind
  /** Who this is addressed to, for outreach kinds. */
  contactId?: string
  body: string
  createdAt: string
}

export interface Contact {
  id: string
  name: string
  role: ContactRole
  strength: ContactStrength
  company?: string
  title?: string
  linkedin?: string
  email?: string
  notes?: string
  /** Has this person actually agreed to refer / advocate? */
  advocating?: boolean
}

export type TaskKind = 'follow-up' | 'outreach' | 'prep' | 'custom'

export interface FollowUpTask {
  id: string
  kind: TaskKind
  label: string
  /** ISO date. Scheduled from research-backed cadences, see playbook.ts. */
  dueAt: string
  doneAt?: string
  /** Which follow-up in the sequence this is (1-indexed), for the 3-message cap. */
  sequenceIndex?: number
  contactId?: string
}

export interface ActivityEntry {
  id: string
  at: string
  /** Human-readable log line: "Moved to applied", "Sent referral ask to Priya". */
  text: string
}

/** The central object: one job, tracked end to end. */
export interface Opportunity {
  id: string
  posting: JobPosting
  stage: Stage
  channel: Channel
  /** User-set priority; strategy view sorts on this alongside fit. */
  priority: 'high' | 'normal' | 'low'
  intel?: JobIntel
  evaluation?: FitEvaluation
  alignment?: Alignment
  artifacts: Artifact[]
  contacts: Contact[]
  tasks: FollowUpTask[]
  activity: ActivityEntry[]
  appliedAt?: string
  closedReason?: string
  createdAt: string
  updatedAt: string
}

/** The candidate's own record — the "what proof do you have" side of the ledger. */
export interface CandidateProfile {
  fullName: string
  headline: string
  location?: string
  email?: string
  linkedin?: string
  portfolio?: string
  /** Free-text resume dump. Everything the AI stages reason against. */
  resumeText: string
  skills: string[]
  /**
   * Verifiable proof points: shipped projects, measurable outcomes, artifacts.
   * The research is emphatic that this, not prose quality, is the 2026 signal.
   */
  evidence: EvidenceItem[]
  targetTitles: string[]
  targetLocations: string[]
  minSalary?: string
  updatedAt: string
}

export interface EvidenceItem {
  id: string
  title: string
  /** What actually happened and what changed as a result. */
  outcome: string
  /** Link to the artifact that proves it — case study, repo, live product. */
  proofUrl?: string
  tags: string[]
}

/** Output of the Strategy stage: what to actually do this week. */
export interface StrategyBrief {
  /** Blunt read on how the campaign is going. */
  diagnosis: string
  /** Ranked actions for the coming week. */
  actions: { action: string; why: string; effort: 'quick' | 'medium' | 'deep' }[]
  /** Specific things the funnel data says the user should stop doing. */
  stopDoing: string[]
  /** Companies or role types worth targeting next, given what's converting. */
  targets: string[]
  generatedAt: string
}

/** Computed funnel health, shown on the strategy dashboard. */
export interface FunnelMetrics {
  total: number
  byStage: Record<Stage, number>
  applied: number
  responded: number
  interviewing: number
  /** responded / applied */
  responseRate: number
  /** Share of active opportunities that have a real advocate attached. */
  referralCoverage: number
  /** Share of applications sent through cold channels. */
  coldShare: number
  overdueTasks: number
}
