'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Compass, LayoutGrid, Target, UserRound, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCampaign } from '@/lib/store'
import { dueTasks } from '@/lib/metrics'
import { useNow, isOverdue } from '@/lib/use-now'

const LINKS = [
  { href: '/pipeline', label: 'Pipeline', icon: LayoutGrid },
  { href: '/strategy', label: 'Strategy', icon: Compass },
  { href: '/profile', label: 'Profile', icon: UserRound },
  { href: '/builder', label: 'Builder', icon: FileText },
  { href: '/scorer', label: 'Scorer', icon: Target },
]

export function Nav() {
  const pathname = usePathname()
  const { opportunities } = useCampaign()
  const now = useNow()

  // Overdue count is the one number worth surfacing globally — an unsent
  // follow-up is the cheapest lost opportunity in the whole funnel.
  const overdue = dueTasks(opportunities).filter((t) => isOverdue(t.task.dueAt, now)).length

  return (
    <header className="sticky top-0 z-50 glass border-b border-white/40">
      <div className="container mx-auto px-6 py-3 flex items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl animated-gradient flex items-center justify-center">
            <Compass className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold gradient-text hidden sm:inline">Campaign</span>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap',
                  active
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{label}</span>
                {href === '/pipeline' && overdue > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                    {overdue}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
