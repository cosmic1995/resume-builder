'use client'

import { useSyncExternalStore } from 'react'

/**
 * A shared, coarse clock.
 *
 * Reading `Date.now()` during render is impure — React may re-render at any
 * time and produce inconsistent results, and on a server-rendered page it also
 * guarantees a hydration mismatch between the server's clock and the browser's.
 *
 * A ticking clock is genuinely an external system, so it belongs in
 * `useSyncExternalStore` rather than in an effect that calls setState. The
 * snapshot is a cached tick rather than a live `Date.now()` call, because a
 * snapshot that changed on every read would re-render forever.
 *
 * One interval is shared across every subscriber and is torn down when the last
 * one unmounts.
 */

const TICK_MS = 60_000

let tick = 0
let timer: ReturnType<typeof setInterval> | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)

  if (!timer) {
    // First subscriber: prime the clock and start ticking. React re-reads the
    // snapshot right after subscribing, so priming here is picked up.
    tick = Date.now()
    timer = setInterval(() => {
      tick = Date.now()
      listeners.forEach((l) => l())
    }, TICK_MS)
  }

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

const getSnapshot = () => tick

/** Server and first client render both see 0, so hydration always agrees. */
const getServerSnapshot = () => 0

export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * True when `dueAt` is in the past.
 *
 * Guards against the pre-hydration 0 sentinel so nothing flashes as overdue
 * before the clock has started.
 */
export function isOverdue(dueAt: string, now: number): boolean {
  return now > 0 && new Date(dueAt).getTime() < now
}
