'use client'

/**
 * Local-first campaign store.
 *
 * Persistence is localStorage rather than Supabase on purpose: a job search
 * contains salary expectations, who you know, and which employers rejected you.
 * That should not leave the user's machine by default. `src/lib/supabase.ts`
 * remains available for users who explicitly opt into sync.
 *
 * Reactivity uses useSyncExternalStore so every mounted view sees the same
 * snapshot — a stage change on the pipeline board updates the strategy metrics
 * without prop drilling or a context provider.
 */

import { useSyncExternalStore, useCallback } from 'react'
import type {
  Opportunity,
  CandidateProfile,
  Stage,
  Channel,
  Contact,
  FollowUpTask,
  Artifact,
  ActivityEntry,
  JobPosting,
} from '@/types/job-search'
import { STAGES, FOLLOW_UP_CADENCE, addBusinessDays } from '@/lib/playbook'

const STORAGE_KEY = 'jobsearch.campaign.v1'

export interface CampaignState {
  opportunities: Opportunity[]
  profile: CandidateProfile | null
}

const EMPTY_STATE: CampaignState = { opportunities: [], profile: null }

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

let cache: CampaignState | null = null
const listeners = new Set<() => void>()

function read(): CampaignState {
  if (cache) return cache
  if (typeof window === 'undefined') return EMPTY_STATE
  let next: CampaignState
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    next = raw ? { ...EMPTY_STATE, ...JSON.parse(raw) } : EMPTY_STATE
  } catch {
    // Corrupted or unavailable storage shouldn't take the app down.
    next = EMPTY_STATE
  }
  cache = next
  return next
}

function write(next: CampaignState) {
  cache = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Quota exceeded — keep the in-memory state so the session still works.
    }
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const uid = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

const now = () => new Date().toISOString()

/* ------------------------------------------------------------------ */
/* Mutations                                                           */
/* ------------------------------------------------------------------ */

function updateOpportunity(
  id: string,
  fn: (opp: Opportunity) => Opportunity
): void {
  const state = read()
  write({
    ...state,
    opportunities: state.opportunities.map((o) =>
      o.id === id ? { ...fn(o), updatedAt: now() } : o
    ),
  })
}

function log(opp: Opportunity, text: string): ActivityEntry[] {
  const entry: ActivityEntry = { id: uid(), at: now(), text }
  return [entry, ...opp.activity].slice(0, 100)
}

export const campaign = {
  getState: read,

  createOpportunity(posting: JobPosting, channel: Channel = 'direct'): Opportunity {
    const opp: Opportunity = {
      id: uid(),
      posting,
      stage: 'discovered',
      channel,
      priority: 'normal',
      artifacts: [],
      contacts: [],
      tasks: [],
      activity: [{ id: uid(), at: now(), text: `Captured ${posting.title} at ${posting.company}` }],
      createdAt: now(),
      updatedAt: now(),
    }
    const state = read()
    write({ ...state, opportunities: [opp, ...state.opportunities] })
    return opp
  },

  deleteOpportunity(id: string) {
    const state = read()
    write({ ...state, opportunities: state.opportunities.filter((o) => o.id !== id) })
  },

  patch(id: string, patch: Partial<Opportunity>) {
    updateOpportunity(id, (o) => ({ ...o, ...patch }))
  },

  /**
   * Move an opportunity through the funnel.
   *
   * Moving to `applied` is what starts the follow-up clock — scheduling it here
   * rather than in the UI means the cadence applies no matter which surface
   * triggered the change.
   */
  setStage(id: string, stage: Stage) {
    updateOpportunity(id, (o) => {
      const label = STAGES.find((s) => s.id === stage)?.label ?? stage
      let tasks = o.tasks
      let appliedAt = o.appliedAt

      if (stage === 'applied' && o.stage !== 'applied') {
        appliedAt = now()
        tasks = [...tasks, buildFollowUp(1, new Date())]
      }

      if (stage === 'interviewing' && o.stage !== 'interviewing') {
        tasks = [
          ...tasks,
          {
            id: uid(),
            kind: 'follow-up',
            label: 'Send thank-you note referencing something specific from the conversation',
            dueAt: addBusinessDays(new Date(), FOLLOW_UP_CADENCE.postInterviewDays).toISOString(),
          },
        ]
      }

      return {
        ...o,
        stage,
        appliedAt,
        tasks,
        activity: log(o, `Moved to ${label}`),
      }
    })
  },

  addContact(id: string, contact: Omit<Contact, 'id'>) {
    updateOpportunity(id, (o) => ({
      ...o,
      contacts: [...o.contacts, { ...contact, id: uid() }],
      activity: log(o, `Added contact ${contact.name} (${contact.strength} tie)`),
    }))
  },

  removeContact(id: string, contactId: string) {
    updateOpportunity(id, (o) => ({
      ...o,
      contacts: o.contacts.filter((c) => c.id !== contactId),
    }))
  },

  addArtifact(id: string, artifact: Omit<Artifact, 'id' | 'createdAt'>) {
    updateOpportunity(id, (o) => ({
      ...o,
      artifacts: [{ ...artifact, id: uid(), createdAt: now() }, ...o.artifacts],
      activity: log(o, `Generated ${artifact.kind.replace(/-/g, ' ')}`),
    }))
  },

  addTask(id: string, task: Omit<FollowUpTask, 'id'>) {
    updateOpportunity(id, (o) => ({ ...o, tasks: [...o.tasks, { ...task, id: uid() }] }))
  },

  /**
   * Complete a task. If it was a follow-up, queue the next one — unless we've
   * hit the 3-message ceiling, past which persistence reads as pestering.
   */
  completeTask(id: string, taskId: string) {
    updateOpportunity(id, (o) => {
      const task = o.tasks.find((t) => t.id === taskId)
      if (!task) return o

      let tasks = o.tasks.map((t) => (t.id === taskId ? { ...t, doneAt: now() } : t))

      if (task.kind === 'follow-up' && task.sequenceIndex) {
        const next = task.sequenceIndex + 1
        if (next <= FOLLOW_UP_CADENCE.maxFollowUps) {
          tasks = [...tasks, buildFollowUp(next, new Date())]
        }
      }

      return { ...o, tasks, activity: log(o, `Completed: ${task.label}`) }
    })
  },

  saveProfile(profile: CandidateProfile) {
    const state = read()
    write({ ...state, profile: { ...profile, updatedAt: now() } })
  },

  /** Wipe everything. Used by the settings escape hatch. */
  reset() {
    write(EMPTY_STATE)
  },
}

function buildFollowUp(sequenceIndex: number, from: Date): FollowUpTask {
  const days =
    sequenceIndex === 1
      ? FOLLOW_UP_CADENCE.firstTouchBusinessDays
      : FOLLOW_UP_CADENCE.intervalBusinessDays
  return {
    id: uid(),
    kind: 'follow-up',
    label:
      sequenceIndex === 1
        ? 'Send first follow-up — reference a specific requirement and your proof for it'
        : `Follow-up #${sequenceIndex} of ${FOLLOW_UP_CADENCE.maxFollowUps} — add new information, not a reminder`,
    dueAt: addBusinessDays(from, days).toISOString(),
    sequenceIndex,
  }
}

/* ------------------------------------------------------------------ */
/* Derived metrics                                                     */
/* ------------------------------------------------------------------ */

// The math lives in lib/metrics.ts so the strategy route can use it server-side.
export { computeMetrics, dueTasks } from '@/lib/metrics'

/* ------------------------------------------------------------------ */
/* React bindings                                                      */
/* ------------------------------------------------------------------ */

const serverSnapshot = () => EMPTY_STATE

export function useCampaign() {
  const state = useSyncExternalStore(subscribe, read, serverSnapshot)
  return state
}

export function useOpportunity(id: string) {
  const { opportunities } = useCampaign()
  return opportunities.find((o) => o.id === id) ?? null
}

/** Hydration guard — lets pages avoid rendering stored data during SSR. */
export function useHydrated() {
  return useSyncExternalStore(
    useCallback(() => () => {}, []),
    () => true,
    () => false
  )
}
