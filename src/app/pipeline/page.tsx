'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { campaign, useCampaign, useHydrated } from '@/lib/store'
import { computeMetrics, dueTasks } from '@/lib/metrics'
import { STAGES, CHANNELS, BENCHMARKS } from '@/lib/playbook'
import { useNow, isOverdue } from '@/lib/use-now'
import type { Channel, JobPosting, JobIntel, Stage } from '@/types/job-search'
import {
  Link2,
  ClipboardPaste,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Trash2,
} from 'lucide-react'

export default function PipelinePage() {
  const { opportunities } = useCampaign()
  const hydrated = useHydrated()
  const now = useNow()
  const metrics = computeMetrics(opportunities)
  const tasks = dueTasks(opportunities).slice(0, 6)

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-6 py-10 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Pipeline</h1>
          <p className="text-gray-600">
            Every role you&apos;re working, and what each one needs next.
          </p>
        </div>

        {hydrated && opportunities.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <Metric label="Tracked" value={String(metrics.total)} />
            <Metric label="Applied" value={String(metrics.applied)} />
            <Metric
              label="Response rate"
              value={metrics.applied ? `${(metrics.responseRate * 100).toFixed(0)}%` : '—'}
              tone={
                !metrics.applied
                  ? 'neutral'
                  : metrics.responseRate >= BENCHMARKS.healthyResponseRate
                    ? 'good'
                    : metrics.responseRate >= BENCHMARKS.marketResponseRate
                      ? 'ok'
                      : 'bad'
              }
              hint="Market baseline ~3%"
            />
            <Metric
              label="Overdue follow-ups"
              value={String(metrics.overdueTasks)}
              tone={metrics.overdueTasks > 0 ? 'bad' : 'good'}
            />
          </div>
        )}

        <ImportPanel />

        {hydrated && tasks.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="text-lg">Needs attention</CardTitle>
              <CardDescription>
                Personalized follow-ups lift response rates by up to 30%. Generic ones do nothing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {tasks.map(({ task, opportunity }) => {
                const overdue = isOverdue(task.dueAt, now)
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-white/60 border border-gray-100"
                  >
                    <Clock
                      className={`h-4 w-4 shrink-0 ${overdue ? 'text-red-500' : 'text-gray-400'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{task.label}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {opportunity.posting.title} · {opportunity.posting.company} ·{' '}
                        {overdue ? 'overdue' : `due ${formatDate(task.dueAt)}`}
                      </p>
                    </div>
                    <Link href={`/opportunity/${opportunity.id}`}>
                      <Button size="sm" variant="outline">
                        Open
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => campaign.completeTask(opportunity.id, task.id)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {!hydrated ? (
          <p className="text-gray-500">Loading your pipeline…</p>
        ) : opportunities.length === 0 ? (
          <EmptyState />
        ) : (
          <Board />
        )}
      </main>
    </div>
  )
}

function Metric({
  label,
  value,
  tone = 'neutral',
  hint,
}: {
  label: string
  value: string
  tone?: 'good' | 'ok' | 'bad' | 'neutral'
  hint?: string
}) {
  const color = {
    good: 'text-emerald-600',
    ok: 'text-amber-600',
    bad: 'text-red-600',
    neutral: 'text-gray-900',
  }[tone]

  return (
    <div className="glass rounded-2xl p-5">
      <div className={`text-3xl font-bold ${color}`}>{value}</div>
      <div className="text-sm text-gray-600 mt-1">{label}</div>
      {hint && <div className="text-xs text-gray-400 mt-0.5">{hint}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

function ImportPanel() {
  const router = useRouter()
  const [mode, setMode] = useState<'url' | 'paste'>('url')
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [channel, setChannel] = useState<Channel>('cold')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; remedy?: string } | null>(null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/jobs/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'url'
            ? { url }
            : { text, hints: { title: title || undefined, company: company || undefined, url: url || undefined } }
        ),
      })
      const data: {
        posting?: JobPosting
        intel?: JobIntel
        error?: string
        remedy?: string
        canPaste?: boolean
      } = await res.json()

      if (!res.ok || !data.posting) {
        setError({ message: data.error ?? 'Import failed', remedy: data.remedy })
        // A blocked fetch is expected often enough that we move the user
        // straight to the path that works instead of making them find it.
        if (data.canPaste) setMode('paste')
        return
      }

      const opp = campaign.createOpportunity(data.posting, channel)
      if (data.intel) campaign.patch(opp.id, { intel: data.intel, stage: 'evaluating' })

      setUrl('')
      setText('')
      setTitle('')
      setCompany('')
      router.push(`/opportunity/${opp.id}`)
    } catch {
      setError({ message: 'Something went wrong importing that posting.' })
    } finally {
      setBusy(false)
    }
  }

  const canSubmit = mode === 'url' ? url.trim().length > 0 : text.trim().length > 50

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle className="text-lg">Add a role</CardTitle>
        <CardDescription>
          Paste a link and we&apos;ll pull the posting. Many large employers block automated
          fetches — when that happens, paste the text instead and everything downstream works the
          same.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button
            variant={mode === 'url' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('url')}
          >
            <Link2 className="h-4 w-4 mr-2" />
            From URL
          </Button>
          <Button
            variant={mode === 'paste' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('paste')}
          >
            <ClipboardPaste className="h-4 w-4 mr-2" />
            Paste text
          </Button>
        </div>

        {mode === 'url' ? (
          <Input
            placeholder="https://careers.example.com/job/12345"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        ) : (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input placeholder="Role title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <Input
              placeholder="Original posting URL (optional, for your records)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <Textarea
              rows={8}
              placeholder="Paste the full job description here…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-gray-700 mb-2 block">How did you find it?</label>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <button
                key={c.id}
                onClick={() => setChannel(c.id)}
                title={c.hint}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  channel === c.id
                    ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {CHANNELS.find((c) => c.id === channel)?.hint}
          </p>
        </div>

        {error && (
          <div className="flex gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-900">{error.message}</p>
              {error.remedy && <p className="text-amber-800 mt-1">{error.remedy}</p>}
            </div>
          </div>
        )}

        <Button onClick={submit} disabled={!canSubmit || busy}>
          {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
          {busy ? 'Importing…' : 'Add to pipeline'}
        </Button>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ */
/* Board                                                               */
/* ------------------------------------------------------------------ */

function Board() {
  const { opportunities } = useCampaign()
  const visibleStages = STAGES.filter(
    (s) => s.id !== 'closed' || opportunities.some((o) => o.stage === 'closed')
  )

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-4 min-w-max">
        {visibleStages.map((stage) => {
          const items = opportunities.filter((o) => o.stage === stage.id)
          return (
            <div key={stage.id} className="w-72 shrink-0">
              <div className="flex items-center justify-between mb-3 px-1">
                <div>
                  <h3 className="font-semibold text-sm">{stage.label}</h3>
                  <p className="text-xs text-gray-500">{stage.description}</p>
                </div>
                <Badge variant={items.length ? 'indigo' : 'outline'}>{items.length}</Badge>
              </div>
              <div className="space-y-3">
                {items.map((o) => (
                  <OpportunityCard key={o.id} id={o.id} />
                ))}
                {items.length === 0 && (
                  <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-xs text-gray-400">
                    Empty
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function OpportunityCard({ id }: { id: string }) {
  const { opportunities } = useCampaign()
  const now = useNow()
  const o = opportunities.find((x) => x.id === id)
  if (!o) return null

  const advocates = o.contacts.filter((c) => c.advocating).length
  const overdue = o.tasks.filter((t) => !t.doneAt && isOverdue(t.dueAt, now)).length
  const stageIdx = STAGES.findIndex((s) => s.id === o.stage)
  const nextStage = STAGES[stageIdx + 1]

  return (
    <div className="glass rounded-xl p-4 card-hover">
      <Link href={`/opportunity/${o.id}`} className="block">
        <p className="font-semibold text-sm leading-snug mb-1">{o.posting.title}</p>
        <p className="text-xs text-gray-500 mb-3">
          {o.posting.company}
          {o.posting.location ? ` · ${o.posting.location}` : ''}
        </p>
      </Link>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {o.evaluation && (
          <Badge
            variant={
              o.evaluation.verdict === 'strong'
                ? 'success'
                : o.evaluation.verdict === 'stretch'
                  ? 'warning'
                  : 'danger'
            }
          >
            {o.evaluation.verdict} · {o.evaluation.score}
          </Badge>
        )}
        <Badge variant={o.channel === 'cold' ? 'outline' : 'indigo'}>{o.channel}</Badge>
        {advocates > 0 && <Badge variant="success">{advocates} advocate</Badge>}
        {overdue > 0 && <Badge variant="danger">{overdue} overdue</Badge>}
      </div>

      <div className="flex items-center gap-1">
        {nextStage && (
          <Button
            size="sm"
            variant="ghost"
            className="text-xs flex-1 justify-start"
            onClick={() => campaign.setStage(o.id, nextStage.id as Stage)}
          >
            <ArrowRight className="h-3 w-3 mr-1" />
            {nextStage.label}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            if (confirm(`Remove ${o.posting.title} from your pipeline?`)) {
              campaign.deleteOpportunity(o.id)
            }
          }}
          aria-label="Remove"
        >
          <Trash2 className="h-3 w-3 text-gray-400" />
        </Button>
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="text-center py-16">
      <p className="text-gray-600 mb-2">Nothing tracked yet.</p>
      <p className="text-sm text-gray-500 max-w-md mx-auto">
        Add your first role above. If you haven&apos;t filled in your{' '}
        <Link href="/profile" className="text-indigo-600 hover:underline">
          profile
        </Link>{' '}
        yet, start there — fit can&apos;t be judged without your history.
      </p>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
