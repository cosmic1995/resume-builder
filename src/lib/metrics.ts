/**
 * Pure funnel math.
 *
 * Deliberately free of React and of the `'use client'` directive so the
 * strategy route handler can recompute metrics server-side from the submitted
 * pipeline instead of trusting numbers sent by the browser.
 */

import type { Opportunity, Stage, FunnelMetrics } from '@/types/job-search'
import { STAGES, RESPONDED_STAGES, CONTACT_WEIGHT } from '@/lib/playbook'

export function computeMetrics(opportunities: Opportunity[]): FunnelMetrics {
  const byStage = STAGES.reduce(
    (acc, s) => ({ ...acc, [s.id]: 0 }),
    {} as Record<Stage, number>
  )
  for (const o of opportunities) byStage[o.stage]++

  const applied = opportunities.filter((o) => !!o.appliedAt).length
  const responded = opportunities.filter((o) => RESPONDED_STAGES.includes(o.stage)).length
  const interviewing = byStage.interviewing + byStage.offer

  const active = opportunities.filter((o) => o.stage !== 'closed')

  // "Covered" means someone can actually move a decision: an explicit advocate,
  // or a strong tie. A weak LinkedIn connection surfaces roles, it doesn't
  // convert them — counting it would overstate the campaign's health.
  const covered = active.filter((o) =>
    o.contacts.some(
      (c) => c.advocating || CONTACT_WEIGHT[c.strength] >= CONTACT_WEIGHT.strong
    )
  ).length

  const coldApplied = opportunities.filter((o) => !!o.appliedAt && o.channel === 'cold').length

  const nowMs = Date.now()
  const overdueTasks = opportunities.reduce(
    (n, o) => n + o.tasks.filter((t) => !t.doneAt && new Date(t.dueAt).getTime() < nowMs).length,
    0
  )

  return {
    total: opportunities.length,
    byStage,
    applied,
    responded,
    interviewing,
    responseRate: applied ? responded / applied : 0,
    referralCoverage: active.length ? covered / active.length : 0,
    coldShare: applied ? coldApplied / applied : 0,
    overdueTasks,
  }
}

/** All incomplete tasks across the campaign, soonest due first. */
export function dueTasks(opportunities: Opportunity[]) {
  return opportunities
    .flatMap((o) => o.tasks.filter((t) => !t.doneAt).map((task) => ({ task, opportunity: o })))
    .sort((a, b) => new Date(a.task.dueAt).getTime() - new Date(b.task.dueAt).getTime())
}
