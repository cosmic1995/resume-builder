'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { campaign, useCampaign, useHydrated } from '@/lib/store'
import { STAGES } from '@/lib/playbook'
import { useNow, isOverdue } from '@/lib/use-now'
import type {
  Stage,
  ArtifactKind,
  Contact,
  ContactStrength,
  ContactRole,
  FitEvaluation,
  Alignment,
  JobIntel,
} from '@/types/job-search'
import {
  Loader2,
  ExternalLink,
  Gauge,
  Wand2,
  FileText,
  Users,
  Clock,
  History,
  Copy,
  Check,
  Plus,
  Trash2,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react'

type Tab = 'requirements' | 'fit' | 'alignment' | 'documents' | 'contacts' | 'timeline'

const TABS: { id: Tab; label: string; icon: typeof Gauge }[] = [
  { id: 'requirements', label: 'Requirements', icon: FileText },
  { id: 'fit', label: 'Fit', icon: Gauge },
  { id: 'alignment', label: 'Alignment', icon: Wand2 },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'timeline', label: 'Timeline', icon: History },
]

export default function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { opportunities, profile } = useCampaign()
  const hydrated = useHydrated()
  const [tab, setTab] = useState<Tab>('fit')

  const opp = opportunities.find((o) => o.id === id)

  if (!hydrated) {
    return (
      <div className="min-h-screen">
        <Nav />
        <main className="container mx-auto px-6 py-10">
          <p className="text-gray-500">Loading…</p>
        </main>
      </div>
    )
  }

  if (!opp) {
    return (
      <div className="min-h-screen">
        <Nav />
        <main className="container mx-auto px-6 py-10 text-center">
          <p className="text-gray-600 mb-4">That opportunity no longer exists.</p>
          <Link href="/pipeline">
            <Button variant="outline">Back to pipeline</Button>
          </Link>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-6 py-8 max-w-5xl">
        <Link href="/pipeline" className="text-sm text-gray-500 hover:text-gray-900">
          ← Pipeline
        </Link>

        <div className="mt-4 mb-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-3xl font-bold mb-1">{opp.posting.title}</h1>
              <p className="text-gray-600">
                {opp.posting.company}
                {opp.posting.location ? ` · ${opp.posting.location}` : ''}
                {opp.posting.workplaceType ? ` · ${opp.posting.workplaceType}` : ''}
              </p>
            </div>
            {opp.posting.url && (
              <a href={opp.posting.url} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Posting
                </Button>
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            <Badge variant="indigo">{opp.channel}</Badge>
            {opp.posting.structured && <Badge variant="success">structured import</Badge>}
            {opp.posting.source === 'paste' && <Badge variant="outline">pasted</Badge>}
          </div>
        </div>

        <StageBar id={opp.id} stage={opp.stage} />

        <div className="flex gap-1 overflow-x-auto border-b border-gray-200 my-6">
          {TABS.map(({ id: tabId, label, icon: Icon }) => (
            <button
              key={tabId}
              onClick={() => setTab(tabId)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                tab === tabId
                  ? 'border-indigo-500 text-indigo-700'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {tab === 'requirements' && <RequirementsTab id={opp.id} />}
        {tab === 'fit' && <FitTab id={opp.id} hasProfile={!!profile?.resumeText} />}
        {tab === 'alignment' && <AlignmentTab id={opp.id} hasProfile={!!profile?.resumeText} />}
        {tab === 'documents' && <DocumentsTab id={opp.id} hasProfile={!!profile?.resumeText} />}
        {tab === 'contacts' && <ContactsTab id={opp.id} />}
        {tab === 'timeline' && <TimelineTab id={opp.id} />}
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function StageBar({ id, stage }: { id: string; stage: Stage }) {
  const current = STAGES.findIndex((s) => s.id === stage)
  return (
    <div className="flex gap-1 overflow-x-auto">
      {STAGES.map((s, i) => (
        <button
          key={s.id}
          onClick={() => campaign.setStage(id, s.id)}
          title={s.description}
          className={`flex-1 min-w-[80px] px-2 py-2 rounded-lg text-xs font-medium transition ${
            i === current
              ? 'bg-indigo-500 text-white'
              : i < current
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          {s.label}
        </button>
      ))}
    </div>
  )
}

function NeedsProfile() {
  return (
    <Card>
      <CardContent className="p-6 text-center">
        <p className="text-gray-600 mb-4">
          This step reads from your history, so it needs your resume first.
        </p>
        <Link href="/profile">
          <Button>Fill in your profile</Button>
        </Link>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ */
/* Requirements                                                        */
/* ------------------------------------------------------------------ */

function RequirementsTab({ id }: { id: string }) {
  const { opportunities } = useCampaign()
  const opp = opportunities.find((o) => o.id === id)!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const analyze = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/jobs/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: opp.posting.description }),
      })
      const data: { intel?: JobIntel; error?: string } = await res.json()
      if (!data.intel) throw new Error(data.error ?? 'Analysis failed')
      campaign.patch(id, { intel: data.intel })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed')
    } finally {
      setBusy(false)
    }
  }

  const musts = opp.intel?.requirements.filter((r) => r.kind === 'must-have') ?? []
  const nices = opp.intel?.requirements.filter((r) => r.kind === 'nice-to-have') ?? []

  return (
    <div className="space-y-6">
      {!opp.intel && (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-gray-600 mb-4">This posting hasn&apos;t been analyzed yet.</p>
            <Button onClick={analyze} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Extract requirements
            </Button>
            {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          </CardContent>
        </Card>
      )}

      {opp.intel && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Must-haves</CardTitle>
              <CardDescription>
                These are what ATS filters and recruiter screens gate on.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {musts.map((r, i) => (
                <div key={i} className="flex gap-2 text-sm">
                  <ChevronRight className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                  <span>{r.text}</span>
                </div>
              ))}
              {musts.length === 0 && <p className="text-sm text-gray-500">None identified.</p>}
            </CardContent>
          </Card>

          {nices.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Nice-to-haves</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {nices.map((r, i) => (
                  <div key={i} className="flex gap-2 text-sm text-gray-600">
                    <ChevronRight className="h-4 w-4 text-gray-300 shrink-0 mt-0.5" />
                    <span>{r.text}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {opp.intel.signals?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">What this team actually values</CardTitle>
                <CardDescription>Inferred from how the posting is written.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {opp.intel.signals.map((s, i) => (
                  <p key={i} className="text-sm text-gray-700">
                    · {s}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          {opp.intel.atsKeywords?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">ATS keywords</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {opp.intel.atsKeywords.map((k) => (
                  <Badge key={k} variant="indigo">
                    {k}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <details className="glass rounded-2xl p-6">
        <summary className="cursor-pointer font-medium text-sm">Original posting text</summary>
        <pre className="mt-4 text-xs text-gray-600 whitespace-pre-wrap font-sans max-h-96 overflow-y-auto">
          {opp.posting.description}
        </pre>
      </details>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Fit                                                                 */
/* ------------------------------------------------------------------ */

function FitTab({ id, hasProfile }: { id: string; hasProfile: boolean }) {
  const { opportunities, profile } = useCampaign()
  const opp = opportunities.find((o) => o.id === id)!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!hasProfile) return <NeedsProfile />

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ posting: opp.posting, profile, intel: opp.intel }),
      })
      const data: FitEvaluation & { error?: string } = await res.json()
      if (data.error) throw new Error(data.error)
      campaign.patch(id, { evaluation: data })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Evaluation failed')
    } finally {
      setBusy(false)
    }
  }

  const evaluation = opp.evaluation

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Should you apply?</CardTitle>
          <CardDescription>
            Roughly 1 in 33 applications reaches an interview, so a low-fit application has a real
            cost. This will tell you to skip when skipping is right.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={run} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {evaluation ? 'Re-evaluate' : 'Evaluate fit'}
          </Button>
          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
        </CardContent>
      </Card>

      {evaluation && (
        <>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-6 mb-4">
                <div>
                  <div
                    className={`text-5xl font-bold ${
                      evaluation.verdict === 'strong'
                        ? 'text-emerald-600'
                        : evaluation.verdict === 'stretch'
                          ? 'text-amber-600'
                          : 'text-red-600'
                    }`}
                  >
                    {evaluation.score}
                  </div>
                  <Badge
                    variant={
                      evaluation.verdict === 'strong'
                        ? 'success'
                        : evaluation.verdict === 'stretch'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {evaluation.verdict === 'strong'
                      ? 'Worth a slot'
                      : evaluation.verdict === 'stretch'
                        ? 'Only with a referral'
                        : 'Skip this one'}
                  </Badge>
                </div>
                <p className="text-gray-700 flex-1">{evaluation.rationale}</p>
              </div>
            </CardContent>
          </Card>

          {evaluation.strengths?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Where you match</CardTitle>
                <CardDescription>Each backed by specific evidence from your history.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {evaluation.strengths.map((s, i) => (
                  <div key={i} className="border-l-2 border-emerald-400 pl-3">
                    <p className="text-sm font-medium">{s.requirement}</p>
                    <p className="text-sm text-gray-600">{s.evidence}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {evaluation.gaps?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Gaps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {evaluation.gaps.map((g, i) => (
                  <div
                    key={i}
                    className={`border-l-2 pl-3 ${
                      g.severity === 'blocking'
                        ? 'border-red-400'
                        : g.severity === 'notable'
                          ? 'border-amber-400'
                          : 'border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{g.requirement}</p>
                      <Badge
                        variant={
                          g.severity === 'blocking'
                            ? 'danger'
                            : g.severity === 'notable'
                              ? 'warning'
                              : 'default'
                        }
                      >
                        {g.severity}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{g.mitigation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {evaluation.preWork?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Before you apply</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {evaluation.preWork.map((p, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <span className="flex-1">{p}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        campaign.addTask(id, {
                          kind: 'prep',
                          label: p,
                          dueAt: new Date(Date.now() + 2 * 86400000).toISOString(),
                        })
                      }
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Task
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Alignment                                                           */
/* ------------------------------------------------------------------ */

function AlignmentTab({ id, hasProfile }: { id: string; hasProfile: boolean }) {
  const { opportunities, profile } = useCampaign()
  const opp = opportunities.find((o) => o.id === id)!
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!hasProfile) return <NeedsProfile />

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/align', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ posting: opp.posting, profile, intel: opp.intel }),
      })
      const data: Alignment & { error?: string } = await res.json()
      if (data.error) throw new Error(data.error)
      campaign.patch(id, { alignment: data })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Alignment failed')
    } finally {
      setBusy(false)
    }
  }

  const alignment = opp.alignment

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Re-aim your experience</CardTitle>
          <CardDescription>
            Selects and re-frames what you already did. It won&apos;t invent experience — anything
            it can&apos;t ground in your history gets flagged instead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={run} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {alignment ? 'Rebuild alignment' : 'Build alignment'}
          </Button>
          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
        </CardContent>
      </Card>

      {alignment && (
        <>
          {alignment.unsupportedClaims?.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  Can&apos;t back these up
                </CardTitle>
                <CardDescription>
                  This role wants things your history doesn&apos;t evidence. Add proof in your
                  profile, or leave them out — don&apos;t claim them.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {alignment.unsupportedClaims.map((c, i) => (
                  <p key={i} className="text-sm text-amber-900">
                    · {c}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <CopyBlock text={alignment.summary} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bullets by requirement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {alignment.bullets.map((b, i) => (
                <div key={i}>
                  <p className="text-xs uppercase tracking-wide text-gray-400 mb-1">
                    {b.requirement}
                  </p>
                  <CopyBlock text={b.bullet} />
                  {b.sourceExperience && (
                    <p className="text-xs text-gray-400 mt-1">from {b.sourceExperience}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {alignment.prioritizedSkills?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Skills, in order</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {alignment.prioritizedSkills.map((s) => (
                  <Badge key={s} variant="indigo">
                    {s}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

const DOC_KINDS: { kind: ArtifactKind; label: string; hint: string }[] = [
  { kind: 'cover-letter', label: 'Cover letter', hint: 'Under 250 words, evidence-led' },
  { kind: 'resume-summary', label: 'Resume summary', hint: 'Tailored to this posting' },
  { kind: 'referral-ask', label: 'Referral ask', hint: 'Referrals: 7% of applicants, 40% of hires' },
  { kind: 'recruiter-outreach', label: 'Recruiter note', hint: 'Short, one strong proof point' },
  { kind: 'hiring-manager-note', label: 'Hiring manager note', hint: 'Shows you get their problem' },
  { kind: 'follow-up', label: 'Follow-up', hint: 'Must add new information' },
  { kind: 'thank-you', label: 'Thank-you', hint: 'Send within a day of interviewing' },
]

function DocumentsTab({ id, hasProfile }: { id: string; hasProfile: boolean }) {
  const { opportunities, profile } = useCampaign()
  const opp = opportunities.find((o) => o.id === id)!
  const [busy, setBusy] = useState<ArtifactKind | null>(null)
  const [error, setError] = useState('')
  const [contactId, setContactId] = useState('')
  const [extra, setExtra] = useState('')

  if (!hasProfile) return <NeedsProfile />

  const generate = async (kind: ArtifactKind) => {
    setBusy(kind)
    setError('')
    try {
      const contact = opp.contacts.find((c) => c.id === contactId)
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          posting: opp.posting,
          profile,
          contact,
          alignment: opp.alignment,
          extraContext: extra || undefined,
        }),
      })
      const data: { body?: string; error?: string } = await res.json()
      if (!data.body) throw new Error(data.error ?? 'Generation failed')
      campaign.addArtifact(id, { kind, body: data.body, contactId: contact?.id })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Generate</CardTitle>
          <CardDescription>
            Written from your evidence, in plain ATS-parseable text.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {opp.contacts.length > 0 && (
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Address to (for outreach)
              </label>
              <select
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border-2 border-gray-200 bg-white text-sm"
              >
                <option value="">No specific recipient</option>
                {opp.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.role.replace(/-/g, ' ')} ({c.strength} tie)
                  </option>
                ))}
              </select>
            </div>
          )}

          <Textarea
            rows={2}
            placeholder="Anything to work in? (interview notes, a specific angle, a mutual connection)"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
          />

          <div className="grid sm:grid-cols-2 gap-2">
            {DOC_KINDS.map(({ kind, label, hint }) => (
              <button
                key={kind}
                onClick={() => generate(kind)}
                disabled={busy !== null}
                className="text-left p-3 rounded-xl border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition disabled:opacity-50"
              >
                <div className="flex items-center gap-2 text-sm font-medium">
                  {busy === kind && <Loader2 className="h-3 w-3 animate-spin" />}
                  {label}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{hint}</p>
              </button>
            ))}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </CardContent>
      </Card>

      {opp.artifacts.map((a) => (
        <Card key={a.id}>
          <CardHeader>
            <CardTitle className="text-base capitalize">{a.kind.replace(/-/g, ' ')}</CardTitle>
            <CardDescription>{new Date(a.createdAt).toLocaleString()}</CardDescription>
          </CardHeader>
          <CardContent>
            <CopyBlock text={a.body} />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Contacts                                                            */
/* ------------------------------------------------------------------ */

const STRENGTHS: { id: ContactStrength; label: string; hint: string }[] = [
  { id: 'strong', label: 'Strong', hint: 'Worked together — can vouch for your output' },
  { id: 'medium', label: 'Medium', hint: 'Knows you professionally' },
  { id: 'weak', label: 'Weak', hint: 'Cold or one-degree connection' },
]

const ROLES: ContactRole[] = ['hiring-manager', 'recruiter', 'team-member', 'referrer', 'other']

function ContactsTab({ id }: { id: string }) {
  const { opportunities } = useCampaign()
  const opp = opportunities.find((o) => o.id === id)!
  const [draft, setDraft] = useState<Omit<Contact, 'id'>>({
    name: '',
    role: 'referrer',
    strength: 'weak',
  })

  const add = () => {
    if (!draft.name.trim()) return
    campaign.addContact(id, draft)
    setDraft({ name: '', role: 'referrer', strength: 'weak' })
  }

  const hasAdvocate = opp.contacts.some((c) => c.advocating)

  return (
    <div className="space-y-6">
      <Card className={hasAdvocate ? '' : 'border-amber-200 bg-amber-50/40'}>
        <CardContent className="p-5">
          <p className="text-sm">
            {hasAdvocate ? (
              <>
                <span className="font-medium text-emerald-700">This role has an advocate.</span> That
                is the single biggest lever available — referrals are about 7% of applicants and
                40% of hires.
              </>
            ) : (
              <>
                <span className="font-medium text-amber-900">No advocate yet.</span> Weak ties
                surface roles; strong ties get you hired. Before applying cold, find one person here
                who can put your name in front of the hiring manager.
              </>
            )}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Add a contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              placeholder="Name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <Input
              placeholder="Title (optional)"
              value={draft.title ?? ''}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
            <Input
              placeholder="LinkedIn or email (optional)"
              value={draft.linkedin ?? ''}
              onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })}
            />
            <select
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value as ContactRole })}
              className="h-11 px-4 rounded-xl border-2 border-gray-200 bg-white text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/-/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Relationship strength
            </label>
            <div className="flex flex-wrap gap-2">
              {STRENGTHS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setDraft({ ...draft, strength: s.id })}
                  title={s.hint}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    draft.strength === s.id
                      ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-2">
              {STRENGTHS.find((s) => s.id === draft.strength)?.hint}
            </p>
          </div>

          <Button onClick={add} disabled={!draft.name.trim()}>
            <Plus className="h-4 w-4 mr-2" />
            Add contact
          </Button>
        </CardContent>
      </Card>

      {opp.contacts.map((c) => (
        <Card key={c.id}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium text-sm">{c.name}</p>
                <Badge
                  variant={
                    c.strength === 'strong' ? 'success' : c.strength === 'medium' ? 'warning' : 'outline'
                  }
                >
                  {c.strength} tie
                </Badge>
                <Badge variant="default">{c.role.replace(/-/g, ' ')}</Badge>
                {c.advocating && <Badge variant="indigo">advocating</Badge>}
              </div>
              {c.title && <p className="text-xs text-gray-500 mt-0.5">{c.title}</p>}
              {c.linkedin && (
                <a
                  href={c.linkedin.startsWith('http') ? c.linkedin : `mailto:${c.linkedin}`}
                  className="text-xs text-indigo-600 hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {c.linkedin}
                </a>
              )}
            </div>
            <Button
              size="sm"
              variant={c.advocating ? 'secondary' : 'outline'}
              onClick={() =>
                campaign.patch(id, {
                  contacts: opp.contacts.map((x) =>
                    x.id === c.id ? { ...x, advocating: !x.advocating } : x
                  ),
                })
              }
            >
              {c.advocating ? 'Advocating' : 'Mark advocating'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => campaign.removeContact(id, c.id)}>
              <Trash2 className="h-4 w-4 text-gray-400" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

function TimelineTab({ id }: { id: string }) {
  const { opportunities } = useCampaign()
  const now = useNow()
  const opp = opportunities.find((o) => o.id === id)!
  const open = opp.tasks.filter((t) => !t.doneAt)
  const done = opp.tasks.filter((t) => t.doneAt)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Open tasks</CardTitle>
          <CardDescription>
            Follow-ups are scheduled 7 business days out and capped at 3 — past that, persistence
            reads as pestering.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {open.length === 0 && (
            <p className="text-sm text-gray-500">
              Nothing scheduled. Moving this to &ldquo;Applied&rdquo; starts the follow-up clock.
            </p>
          )}
          {open.map((t) => {
            const overdue = isOverdue(t.dueAt, now)
            return (
              <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/60 border border-gray-100">
                <Clock className={`h-4 w-4 shrink-0 ${overdue ? 'text-red-500' : 'text-gray-400'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{t.label}</p>
                  <p className="text-xs text-gray-500">
                    {overdue ? 'Overdue · ' : ''}
                    {new Date(t.dueAt).toLocaleDateString()}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => campaign.completeTask(id, t.id)}>
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {done.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Done</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {done.map((t) => (
              <p key={t.id} className="text-sm text-gray-500 line-through">
                {t.label}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {opp.activity.map((a) => (
            <div key={a.id} className="flex gap-3 text-sm">
              <span className="text-gray-400 text-xs shrink-0 w-24">
                {new Date(a.at).toLocaleDateString()}
              </span>
              <span className="text-gray-700">{a.text}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="relative group">
      <pre className="whitespace-pre-wrap font-sans text-sm text-gray-800 bg-white/70 rounded-xl p-4 border border-gray-100">
        {text}
      </pre>
      <Button
        size="sm"
        variant="ghost"
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition"
        onClick={() => {
          navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  )
}
