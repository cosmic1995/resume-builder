"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { MARKET_FACTS } from "@/lib/playbook"
import {
  Compass,
  Search,
  Gauge,
  Wand2,
  FileText,
  Users,
  Clock,
  LayoutGrid,
  ArrowRight,
  ShieldCheck,
} from "lucide-react"

const PIPELINE = [
  {
    icon: Search,
    title: "Capture",
    description:
      "Paste a link and the posting is pulled apart into must-haves and nice-to-haves. Blocked by the employer's site? Paste the text — everything downstream is identical.",
  },
  {
    icon: Gauge,
    title: "Evaluate",
    description:
      "An honest apply / stretch / skip verdict against your actual history. About 1 in 33 applications reaches an interview, so a bad fit costs you something real.",
  },
  {
    icon: Wand2,
    title: "Align",
    description:
      "Your existing experience re-aimed at this posting, bullet by bullet. Anything it can't ground in your history gets flagged, not asserted.",
  },
  {
    icon: FileText,
    title: "Create",
    description:
      "Cover letters, summaries and outreach in plain ATS-parseable text — built from your evidence rather than from adjectives.",
  },
  {
    icon: Users,
    title: "Connect",
    description:
      "Referral paths as first-class data. Weak ties surface roles, strong ties get you hired, so the app tracks the difference.",
  },
  {
    icon: Clock,
    title: "Follow up",
    description:
      "Scheduled at 7 business days, capped at 3, always personalized. Generic check-ins get ignored at the same rate as sending nothing.",
  },
  {
    icon: LayoutGrid,
    title: "Track",
    description:
      "Every role on one board with what it needs next, so nothing quietly goes cold.",
  },
  {
    icon: Compass,
    title: "Strategy",
    description:
      "Your real conversion data measured against market baselines — and a weekly plan that tells you what to stop doing.",
  },
]

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl animated-gradient flex items-center justify-center">
              <Compass className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold gradient-text">Campaign</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <Link href="#pipeline" className="text-gray-600 hover:text-gray-900 transition">
              How it works
            </Link>
            <Link href="/strategy" className="text-gray-600 hover:text-gray-900 transition">
              Strategy
            </Link>
            <Link href="/profile" className="text-gray-600 hover:text-gray-900 transition">
              Profile
            </Link>
          </nav>
          <Link href="/pipeline">
            <Button className="rounded-full px-6">
              Open pipeline
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-32 pb-16 px-6">
        <div className="container mx-auto max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 text-indigo-700 text-sm font-medium mb-6">
            <ShieldCheck className="h-4 w-4" />
            Built on 2026 hiring research
          </div>
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
            Run your job search
            <span className="gradient-text block">like a campaign</span>
          </h1>
          <p className="text-xl text-gray-600 mb-4 max-w-2xl mx-auto leading-relaxed">
            Capture a role, get an honest read on whether it&apos;s worth your time, tailor from
            real evidence, find someone who can advocate, and follow through — tracked end to end.
          </p>
          <p className="text-sm text-gray-500 mb-10 max-w-2xl mx-auto">
            87% of applications are screened by AI before a human sees them. Writing more polished
            prose is no longer the lever. Targeting, proof and follow-through are.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/pipeline">
              <Button size="lg" className="rounded-full px-8 py-6 text-lg glow-hover">
                <LayoutGrid className="mr-2 h-5 w-5" />
                Open pipeline
              </Button>
            </Link>
            <Link href="/profile">
              <Button
                size="lg"
                variant="outline"
                className="rounded-full px-8 py-6 text-lg border-2 hover:bg-gray-50"
              >
                Set up profile
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Market facts */}
      <section className="py-12 px-6">
        <div className="container mx-auto max-w-6xl grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MARKET_FACTS.map((f) => (
            <div key={f.stat} className="glass rounded-2xl p-6">
              <div className="text-3xl font-bold gradient-text mb-2">{f.stat}</div>
              <p className="text-gray-700 text-sm leading-relaxed">{f.claim}</p>
              <p className="text-xs text-gray-400 mt-2">{f.source}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pipeline */}
      <section id="pipeline" className="py-20 px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Eight stages, one system</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Most tools stop at the document. The bottleneck is everything after it.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PIPELINE.map((step, i) => (
              <div key={step.title} className="glass rounded-2xl p-6 card-hover">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center shrink-0">
                    <step.icon className="h-5 w-5 text-white" />
                  </div>
                  <span className="text-sm font-mono text-gray-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="text-lg font-semibold mb-2">{step.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honesty */}
      <section className="py-20 px-6 bg-white/50">
        <div className="container mx-auto max-w-3xl text-center">
          <h2 className="text-4xl font-bold mb-6">It will tell you not to apply</h2>
          <p className="text-lg text-gray-600 leading-relaxed mb-4">
            Now that anyone can generate a polished application in seconds, polish stopped being
            evidence of anything — and 70% of employers have shifted to weighting demonstrable
            skills over credentials.
          </p>
          <p className="text-lg text-gray-600 leading-relaxed">
            So nothing here invents experience for you. Claims that can&apos;t be grounded in your
            actual history get flagged so you can supply proof or drop them. A tool that helps you
            sound more impressive than you can back up is helping you lose slowly.
          </p>
        </div>
      </section>

      <section className="py-20 px-6">
        <div className="container mx-auto max-w-4xl">
          <div className="animated-gradient rounded-3xl p-12 text-center text-white">
            <h2 className="text-4xl font-bold mb-4">Start with one role</h2>
            <p className="text-xl opacity-90 mb-8 max-w-2xl mx-auto">
              Add the job you&apos;re actually considering and see what the evaluation says.
            </p>
            <Link href="/pipeline">
              <Button
                size="lg"
                className="bg-white text-indigo-600 hover:bg-gray-100 rounded-full px-8 py-6 text-lg font-semibold shadow-none"
              >
                Open pipeline
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-12 px-6 border-t border-gray-200">
        <div className="container mx-auto max-w-6xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg animated-gradient flex items-center justify-center">
              <Compass className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold">Campaign</span>
          </div>
          <p className="text-gray-600 text-sm">
            Your data stays in your browser. Research in{" "}
            <code className="text-xs">docs/job-market-research-2026.md</code>.
          </p>
          <div className="flex gap-6 text-sm text-gray-600">
            <Link href="/builder" className="hover:text-gray-900">
              Builder
            </Link>
            <Link href="/scorer" className="hover:text-gray-900">
              Scorer
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
