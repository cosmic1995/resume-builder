'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useCampaign, useHydrated } from '@/lib/store'
import { computeMetrics } from '@/lib/metrics'
import { BENCHMARKS, EFFORT_TARGET, MARKET_FACTS, STAGES } from '@/lib/playbook'
import type { StrategyBrief } from '@/types/job-search'
import { Loader2, TrendingUp, AlertTriangle, Target, Compass } from 'lucide-react'

export default function StrategyPage() {
  const { opportunities, profile } = useCampaign()
  const hydrated = useHydrated()
  const [brief, setBrief] = useState<StrategyBrief | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const metrics = computeMetrics(opportunities)

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunities, profile }),
      })
      const data: { brief?: StrategyBrief; error?: string } = await res.json()
      if (!data.brief) throw new Error(data.error ?? 'Failed to build strategy')
      setBrief(data.brief)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to build strategy')
    } finally {
      setBusy(false)
    }
  }

  // Health checks, computed locally so the page is useful without an AI call.
  const warnings: string[] = []
  if (hydrated) {
    if (metrics.applied >= 5 && metrics.coldShare > BENCHMARKS.coldShareWarning) {
      warnings.push(
        `${(metrics.coldShare * 100).toFixed(0)}% of your applications went out cold. Cold applications convert at 0.1–2%; referrals at roughly 30%.`
      )
    }
    if (metrics.total >= 3 && metrics.referralCoverage < BENCHMARKS.targetReferralCoverage) {
      warnings.push(
        `Only ${(metrics.referralCoverage * 100).toFixed(0)}% of your active roles have someone who can advocate. Target is ${(BENCHMARKS.targetReferralCoverage * 100).toFixed(0)}%.`
      )
    }
    if (metrics.overdueTasks > 0) {
      warnings.push(
        `${metrics.overdueTasks} follow-up${metrics.overdueTasks === 1 ? '' : 's'} overdue. A personalized follow-up lifts response rates by up to 30% — it is the cheapest lever you have.`
      )
    }
    if (metrics.applied >= 10 && metrics.responseRate < BENCHMARKS.marketResponseRate) {
      warnings.push(
        'Your response rate is below the market baseline. That usually points at targeting or at the resume clearing ATS parsing — not at volume.'
      )
    }
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-6 py-10 max-w-5xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Strategy</h1>
          <p className="text-gray-600">
            What your own funnel says you should change — measured against how the 2026 market
            actually behaves.
          </p>
        </div>

        {!hydrated ? (
          <p className="text-gray-500">Loading…</p>
        ) : opportunities.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-gray-600 mb-4">
                No data yet. Strategy here is driven by your real pipeline, not generic advice.
              </p>
              <Link href="/pipeline">
                <Button>Add your first role</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {/* Funnel */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your funnel</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {STAGES.map((s) => {
                    const n = metrics.byStage[s.id]
                    return (
                      <div
                        key={s.id}
                        className="flex-1 min-w-[90px] text-center p-3 rounded-xl bg-white/60 border border-gray-100"
                      >
                        <div className="text-2xl font-bold text-gray-900">{n}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Benchmarks */}
            <div className="grid sm:grid-cols-3 gap-4">
              <BenchmarkCard
                label="Response rate"
                value={metrics.applied ? `${(metrics.responseRate * 100).toFixed(0)}%` : '—'}
                target={`${(BENCHMARKS.healthyResponseRate * 100).toFixed(0)}% healthy · ${(BENCHMARKS.marketResponseRate * 100).toFixed(0)}% market`}
                good={metrics.responseRate >= BENCHMARKS.healthyResponseRate}
              />
              <BenchmarkCard
                label="Advocate coverage"
                value={`${(metrics.referralCoverage * 100).toFixed(0)}%`}
                target={`${(BENCHMARKS.targetReferralCoverage * 100).toFixed(0)}% target`}
                good={metrics.referralCoverage >= BENCHMARKS.targetReferralCoverage}
              />
              <BenchmarkCard
                label="Cold applications"
                value={metrics.applied ? `${(metrics.coldShare * 100).toFixed(0)}%` : '—'}
                target={`keep under ${(BENCHMARKS.coldShareWarning * 100).toFixed(0)}%`}
                good={metrics.coldShare <= BENCHMARKS.coldShareWarning}
              />
            </div>

            {warnings.length > 0 && (
              <Card className="border-amber-200 bg-amber-50/50">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    Worth fixing
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {warnings.map((w, i) => (
                    <p key={i} className="text-sm text-amber-900">
                      · {w}
                    </p>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Effort split */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Where your effort should go</CardTitle>
                <CardDescription>
                  Referrals are ~7% of applicants but ~40% of hires, which is why the recommended
                  split is {EFFORT_TARGET.networkingShare * 100}% networking /{' '}
                  {EFFORT_TARGET.applicationShare * 100}% applying — and why cold applications are
                  best capped at {EFFORT_TARGET.maxColdApplicationsPerWeek} per week.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex h-3 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-indigo-500 to-purple-500"
                    style={{ width: `${EFFORT_TARGET.networkingShare * 100}%` }}
                  />
                  <div className="bg-gray-200 flex-1" />
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-2">
                  <span>Networking &amp; referrals</span>
                  <span>Applications</span>
                </div>
              </CardContent>
            </Card>

            {/* AI brief */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Compass className="h-5 w-5 text-indigo-600" />
                  This week&apos;s plan
                </CardTitle>
                <CardDescription>
                  Generated from your actual pipeline data, not from generic advice.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={run} disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {brief ? 'Regenerate plan' : 'Build my plan'}
                </Button>
                {error && <p className="text-sm text-red-600">{error}</p>}

                {brief && (
                  <div className="space-y-6 pt-2">
                    <p className="text-gray-800">{brief.diagnosis}</p>

                    {brief.actions?.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-emerald-600" />
                          Do this
                        </h4>
                        <div className="space-y-3">
                          {brief.actions.map((a, i) => (
                            <div key={i} className="border-l-2 border-indigo-400 pl-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-medium">{a.action}</p>
                                <Badge
                                  variant={
                                    a.effort === 'quick'
                                      ? 'success'
                                      : a.effort === 'medium'
                                        ? 'warning'
                                        : 'default'
                                  }
                                >
                                  {a.effort}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-600">{a.why}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {brief.stopDoing?.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-sm mb-2">Stop doing</h4>
                        {brief.stopDoing.map((s, i) => (
                          <p key={i} className="text-sm text-gray-600">
                            · {s}
                          </p>
                        ))}
                      </div>
                    )}

                    {brief.targets?.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                          <Target className="h-4 w-4 text-indigo-600" />
                          Aim at next
                        </h4>
                        {brief.targets.map((t, i) => (
                          <p key={i} className="text-sm text-gray-600">
                            · {t}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Market context */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">The market you&apos;re in</CardTitle>
                <CardDescription>
                  Sourced in{' '}
                  <code className="text-xs">docs/job-market-research-2026.md</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                {MARKET_FACTS.map((f) => (
                  <div key={f.stat} className="p-4 rounded-xl bg-white/60 border border-gray-100">
                    <div className="text-2xl font-bold gradient-text">{f.stat}</div>
                    <p className="text-sm text-gray-700 mt-1">{f.claim}</p>
                    <p className="text-xs text-gray-400 mt-1">{f.source}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}

function BenchmarkCard({
  label,
  value,
  target,
  good,
}: {
  label: string
  value: string
  target: string
  good: boolean
}) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className={`text-3xl font-bold ${good ? 'text-emerald-600' : 'text-amber-600'}`}>
        {value}
      </div>
      <div className="text-sm text-gray-700 mt-1">{label}</div>
      <div className="text-xs text-gray-400 mt-0.5">{target}</div>
    </div>
  )
}
