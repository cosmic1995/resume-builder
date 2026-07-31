'use client'

import { useState, useEffect } from 'react'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { campaign, useCampaign, useHydrated, uid } from '@/lib/store'
import type { CandidateProfile, EvidenceItem } from '@/types/job-search'
import { Plus, Trash2, Save, Upload, Link2, ShieldCheck } from 'lucide-react'

const BLANK: CandidateProfile = {
  fullName: '',
  headline: '',
  location: '',
  email: '',
  linkedin: '',
  portfolio: '',
  resumeText: '',
  skills: [],
  evidence: [],
  targetTitles: [],
  targetLocations: [],
  updatedAt: '',
}

export default function ProfilePage() {
  const { profile } = useCampaign()
  const hydrated = useHydrated()
  const [draft, setDraft] = useState<CandidateProfile>(BLANK)
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  useEffect(() => {
    if (hydrated && profile) setDraft(profile)
  }, [hydrated, profile])

  const set = <K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setSaved(false)
  }

  const save = () => {
    campaign.saveProfile(draft)
    setSaved(true)
  }

  const addEvidence = () => {
    const item: EvidenceItem = { id: uid(), title: '', outcome: '', tags: [] }
    set('evidence', [...draft.evidence, item])
  }

  const updateEvidence = (id: string, patch: Partial<EvidenceItem>) => {
    set(
      'evidence',
      draft.evidence.map((e) => (e.id === id ? { ...e, ...patch } : e))
    )
  }

  const handleUpload = async (file: File) => {
    setUploading(true)
    setUploadError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      set('resumeText', data.text ?? '')
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not read that file')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="container mx-auto px-6 py-10 max-w-4xl">
        <div className="flex items-start justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Your profile</h1>
            <p className="text-gray-600">
              Every evaluation, alignment and message is generated from what&apos;s here — nothing
              is invented on top of it.
            </p>
          </div>
          <Button onClick={save} className="shrink-0">
            <Save className="h-4 w-4 mr-2" />
            {saved ? 'Saved' : 'Save'}
          </Button>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Basics</CardTitle>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4">
              <Input
                placeholder="Full name"
                value={draft.fullName}
                onChange={(e) => set('fullName', e.target.value)}
              />
              <Input
                placeholder="Headline (e.g. Senior Product Designer)"
                value={draft.headline}
                onChange={(e) => set('headline', e.target.value)}
              />
              <Input
                placeholder="Location"
                value={draft.location ?? ''}
                onChange={(e) => set('location', e.target.value)}
              />
              <Input
                placeholder="Email"
                value={draft.email ?? ''}
                onChange={(e) => set('email', e.target.value)}
              />
              <Input
                placeholder="LinkedIn URL"
                value={draft.linkedin ?? ''}
                onChange={(e) => set('linkedin', e.target.value)}
              />
              <Input
                placeholder="Portfolio URL"
                value={draft.portfolio ?? ''}
                onChange={(e) => set('portfolio', e.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resume</CardTitle>
              <CardDescription>
                Upload a file or paste the text. This is the raw material for every AI stage.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="upload-zone rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer text-center">
                <Upload className="h-6 w-6 text-gray-400 mb-2" />
                <span className="text-sm text-gray-600">
                  {uploading ? 'Reading…' : 'Upload PDF, DOCX or TXT'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUpload(file)
                  }}
                />
              </label>
              {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
              <Textarea
                rows={12}
                placeholder="…or paste your full resume text here"
                value={draft.resumeText}
                onChange={(e) => set('resumeText', e.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Evidence
              </CardTitle>
              <CardDescription>
                The differentiator in 2026: 70% of employers now weight demonstrable skills over
                credentials, and AI-written prose no longer signals anything. Specific outcomes with
                links are what survive screening.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {draft.evidence.length === 0 && (
                <p className="text-sm text-gray-500">
                  No proof points yet. Add three or four — the shipped work you&apos;d want a hiring
                  manager to see.
                </p>
              )}

              {draft.evidence.map((item) => (
                <div key={item.id} className="rounded-xl border border-gray-100 p-4 space-y-3">
                  <div className="flex gap-3">
                    <Input
                      placeholder="What you did (e.g. Rebuilt the design system)"
                      value={item.title}
                      onChange={(e) => updateEvidence(item.id, { title: e.target.value })}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        set('evidence', draft.evidence.filter((e) => e.id !== item.id))
                      }
                      aria-label="Remove evidence"
                    >
                      <Trash2 className="h-4 w-4 text-gray-400" />
                    </Button>
                  </div>
                  <Textarea
                    rows={2}
                    placeholder="What changed as a result — the outcome, ideally measurable"
                    value={item.outcome}
                    onChange={(e) => updateEvidence(item.id, { outcome: e.target.value })}
                  />
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-gray-400 shrink-0" />
                    <Input
                      placeholder="Link that proves it (case study, repo, live product)"
                      value={item.proofUrl ?? ''}
                      onChange={(e) => updateEvidence(item.id, { proofUrl: e.target.value })}
                    />
                  </div>
                </div>
              ))}

              <Button variant="outline" onClick={addEvidence}>
                <Plus className="h-4 w-4 mr-2" />
                Add proof point
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skills &amp; targets</CardTitle>
              <CardDescription>Comma-separated.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">Skills</label>
                <Textarea
                  rows={3}
                  placeholder="Figma, design systems, accessibility, user research…"
                  value={draft.skills.join(', ')}
                  onChange={(e) =>
                    set('skills', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))
                  }
                />
                {draft.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {draft.skills.slice(0, 20).map((s) => (
                      <Badge key={s} variant="indigo">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Target titles
                </label>
                <Input
                  placeholder="Senior Product Designer, UX Lead…"
                  value={draft.targetTitles.join(', ')}
                  onChange={(e) =>
                    set(
                      'targetTitles',
                      e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                    )
                  }
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button onClick={save} size="lg">
              <Save className="h-4 w-4 mr-2" />
              {saved ? 'Saved' : 'Save profile'}
            </Button>
          </div>

          <p className="text-xs text-gray-500 text-center pb-8">
            Stored in your browser only. Nothing here is uploaded except when you explicitly run an
            AI step on it.
          </p>
        </div>
      </main>
    </div>
  )
}
