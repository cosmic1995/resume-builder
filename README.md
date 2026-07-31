# Campaign — an end-to-end job search system

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![License](https://img.shields.io/badge/License-MIT-green)

Most job search tools stop at the document. In 2026 the document is not the
bottleneck: 87% of applications are screened by AI before a human sees them, the
applicant-to-interview rate has fallen from 1 in 7 to roughly **1 in 33**, and
now that anyone can generate a polished application in seconds, polish itself
stopped being a signal.

So this runs the whole campaign — **capture → evaluate → align → create →
connect → follow up → track → strategy** — and is opinionated about where effort
actually pays off. The evidence behind every one of those opinions is in
[`docs/job-market-research-2026.md`](docs/job-market-research-2026.md), and the
constants it produces live in one auditable file, [`src/lib/playbook.ts`](src/lib/playbook.ts).

### The stages

| Stage | What it does |
|---|---|
| **Capture** | Import a posting from a URL via schema.org `JobPosting` JSON-LD, falling back to HTML text. Many large employers block automated fetches — when that happens it says so and hands you to paste, which feeds every later stage identically. |
| **Evaluate** | An honest **apply / stretch / skip** verdict against your real history, with every claimed strength tied to specific evidence. It will tell you not to apply. |
| **Align** | Re-aims your existing experience at the posting, bullet by bullet. Claims it cannot ground in your history are reported as `unsupportedClaims` rather than asserted. |
| **Create** | Cover letters, summaries and outreach in plain ATS-parseable text (no tables or graphics — parsers mis-categorize them). |
| **Connect** | Referral paths as first-class data, tracking relationship *strength*: weak ties surface roles, strong ties convert them. |
| **Follow up** | Auto-scheduled 7 business days after applying, capped at 3, always personalized — generic check-ins get ignored at the same rate as sending nothing. |
| **Track** | A pipeline board with what each role needs next. |
| **Strategy** | Your real conversion data graded against market baselines, plus a weekly plan that names what to stop doing. |

### Design decisions worth knowing

- **Local-first.** Your pipeline contains salary expectations, who you know, and
  who rejected you. It lives in `localStorage` and never leaves the browser
  except when you explicitly run an AI step. Supabase remains available for
  users who opt into sync.
- **Grounded generation.** Every prompt is instructed to work only from your
  supplied material and to declare what it cannot support. A tool that helps you
  sound more impressive than you can back up is helping you lose slowly.
- **Degrades honestly.** No API key, a blocked posting, or a failed model call
  each produce a specific, actionable message — never a silent wrong answer.

## ✨ Resume tooling (also included)

### 🚀 Smart Resume Import
- **Upload PDF/DOCX/TXT** - Drag & drop your existing resume
- **Paste Text** - Copy and paste resume content
- **AI Parsing** - Automatically extracts all your details using Google Gemini

### 🎯 ATS Optimization
- **Job Description Analysis** - Paste any job posting to extract key requirements
- **Keyword Matching** - Identifies missing keywords from job descriptions
- **AI-Powered Suggestions** - Get intelligent recommendations to improve each section
- **Real-time ATS Scoring** - See your compatibility score (0-100)

### 🎨 Modern UI/UX
- **Glassmorphism Design** - Clean, modern aesthetic
- **Live Preview** - See changes in real-time
- **Responsive** - Works on desktop and mobile
- **Smooth Animations** - Polished interactions throughout

### 💾 Data Management
- **Supabase Backend** - Secure cloud storage for your resumes
- **Multiple Resumes** - Save and manage different versions
- **Export Options** - Download as PDF (coming soon)

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS
- **AI:** Google Gemini API
- **Database:** Supabase
- **Deployment:** Vercel
- **File Parsing:** pdf-parse, mammoth

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Google Gemini API key
- Supabase project

### Installation

1. Clone the repository:
```bash
git clone https://github.com/cosmic1995/resume-builder.git
cd resume-builder
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env.local` file:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
GEMINI_API_KEY=your_gemini_api_key
```

4. Run the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
resume-builder/
├── docs/
│   └── job-market-research-2026.md   # Evidence base for every product opinion
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── jobs/import/  # Scrape or paste a posting
│   │   │   ├── evaluate/     # Apply / stretch / skip verdict
│   │   │   ├── align/        # Re-aim experience at a posting
│   │   │   ├── generate/     # Documents and outreach
│   │   │   ├── strategy/     # Weekly plan from your funnel
│   │   │   ├── analyze/      # Job description analysis
│   │   │   ├── optimize/     # AI content optimization
│   │   │   ├── parse-resume/ # Resume text parsing
│   │   │   ├── score/        # ATS scoring
│   │   │   └── upload/       # File upload handling
│   │   ├── pipeline/         # Tracker board + import
│   │   ├── opportunity/[id]/ # Per-role workspace
│   │   ├── strategy/         # Campaign dashboard
│   │   ├── profile/          # Your history and evidence
│   │   ├── builder/          # Resume builder page
│   │   ├── scorer/           # ATS scorer page
│   │   ├── layout.tsx
│   │   ├── page.tsx          # Landing page
│   │   └── globals.css
│   ├── components/
│   │   └── ui/               # Reusable UI components
│   ├── lib/
│   │   ├── playbook.ts       # Research-derived constants (cadences, benchmarks)
│   │   ├── store.ts          # Local-first campaign store
│   │   ├── metrics.ts        # Pure funnel math
│   │   ├── job-extract.ts    # JSON-LD + HTML posting extraction
│   │   ├── ai-stages.ts      # Evaluate / align / generate / strategy prompts
│   │   ├── gemini.ts         # Gemini API client
│   │   ├── supabase.ts       # Supabase client
│   │   └── utils.ts
│   └── types/
│       ├── job-search.ts     # Campaign domain model
│       └── resume.ts         # TypeScript types
├── public/
├── package.json
└── README.md
```

## 🔑 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/jobs/import` | POST | Fetch a posting by URL (JSON-LD first) or accept pasted text, then extract requirements |
| `/api/evaluate` | POST | Apply / stretch / skip verdict with evidence-backed strengths and gaps |
| `/api/align` | POST | Re-aim experience at a posting; flags unsupportable claims |
| `/api/generate` | POST | Cover letters, summaries, referral asks, outreach, follow-ups |
| `/api/strategy` | POST | Weekly plan computed from your real funnel |
| `/api/upload` | POST | Upload and extract text from PDF/DOCX/TXT |
| `/api/parse-resume` | POST | Parse resume text into structured data |
| `/api/analyze` | POST | Analyze job description for keywords |
| `/api/score` | POST | Score resume against job description |
| `/api/optimize` | POST | AI-optimize resume sections |

## 🎯 How It Works

1. **Import Your Resume**
   - Upload an existing resume (PDF, DOCX, TXT)
   - Or paste your resume text
   - Or start from scratch

2. **Add Job Description**
   - Paste the job posting you're targeting
   - AI extracts required skills, keywords, and requirements

3. **Build & Optimize**
   - Fill in your details or edit AI-parsed content
   - Click "Optimize" on any section for AI suggestions
   - Add suggested keywords to your skills

4. **Check ATS Score**
   - Get a compatibility score (0-100)
   - See missing keywords
   - Get specific improvement suggestions

## 🚢 Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import your repository
4. Add environment variables
5. Deploy!

### Environment Variables for Production

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
GEMINI_API_KEY
```

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Please open an issue or submit a pull request.

---

Built with ❤️ to help you land your dream job.
