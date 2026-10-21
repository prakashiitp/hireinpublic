export const navigation = [
  { label: "Projects", href: "/projects" },
  { label: "Why evidence", href: "/#why-evidence" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Tracks", href: "/#tracks" },
  { label: "For candidates", href: "/#for-candidates" },
  { label: "For recruiters", href: "/#for-recruiters" },
] as const;

export const navigationCta = {
  label: "Preview a profile",
  href: "/#sample-record",
} as const;

export const hero = {
  eyebrow: "Public work records for students and early-career talent",
  subhead:
    "HireInPublic helps students and early-career professionals prove what they can do through real projects, work history and evidence — and helps recruiters discover talent by demonstrated skills, across every career track.",
  primaryCta: {
    label: "See how it works",
    href: "#how-it-works",
  },
  secondaryCta: {
    label: "Preview a work profile",
    href: "#sample-record",
  },
  microcopy: "Illustrative preview. Sign-in, profiles and recruiter tools are in development.",
} as const;

export const heroRecord = {
  recordId: "Public work record / preview",
  candidate: {
    initials: "AR",
    name: "Ananya Rao",
    handle: "@ananya.rao",
    role: "Software engineer",
    track: "Software Development",
  },
  project: {
    label: "Featured project",
    title: "Ledger — a double-entry bookkeeping API",
    stack: "TypeScript · PostgreSQL · Vitest",
    verification: ["Source reviewed", "Tests pass", "Live demo"],
  },
  workLog: {
    label: "Work log",
    title: "Added token-bucket rate limiting",
    status: "Done",
    date: "18 Oct 2026",
  },
  note: {
    label: "Recruiter note",
    text: "The project and work logs show clear trade-off reasoning.",
  },
} as const;

export const problem = {
  eyebrow: "01 / The gap",
  heading: "A resume records confidence. It rarely records capability.",
  body: "Students and early-career professionals are not short of ability. They are short of a place to prove it. Recruiters are not short of resumes. They are short of evidence they can inspect.",
  rows: [
    {
      claim: "“Proficient in Python”",
      proof: "A data pipeline with tests and a written analysis.",
    },
    {
      claim: "“Knows cloud”",
      proof: "A deployed service with an architecture note and a cost review.",
    },
    {
      claim: "“Strong designer”",
      proof: "A case study with research, iterations and a shipped interface.",
    },
    {
      claim: "“Security aware”",
      proof: "A threat model and a patched vulnerability write-up.",
    },
  ],
  closing: "Claims are cheap. Evidence compounds.",
} as const;

export const method = {
  eyebrow: "02 / How it works",
  heading: "From work to evidence to opportunity.",
  steps: [
    {
      tag: "Projects / Work logs",
      title: "Build the record.",
      body: "Add projects, work logs, achievements and links. Tasks and statuses are public by default, with private options for sensitive information.",
    },
    {
      tag: "Skills / Evidence",
      title: "Prove the skills.",
      body: "Link every skill to the work that supports it — a project, a work log or an achievement. Add an optional demo video link.",
    },
    {
      tag: "Discovery / Meetings",
      title: "Get discovered.",
      body: "Recruiters search by demonstrated skills and evidence. They shortlist, request a meeting, and the meeting is confirmed only when the candidate accepts.",
    },
  ],
  link: {
    label: "Preview the profile",
    href: "#sample-record",
  },
} as const;

export const tracks = {
  eyebrow: "03 / Career tracks",
  heading: "Built for more than one career track.",
  intro:
    "HireInPublic is designed for students and early-career professionals across disciplines. The first release focuses on work records and discovery; track-specific challenges come later.",
  items: [
    {
      name: "Software Development",
      description: "Web, mobile, backend and systems work.",
    },
    {
      name: "AI/ML",
      description: "Models, experiments and applied machine learning.",
    },
    {
      name: "Data Science",
      description: "Analysis, pipelines, statistics and visualisation.",
    },
    {
      name: "Research",
      description: "Literature, methods, results and written findings.",
    },
    {
      name: "Cloud/DevOps",
      description: "Infrastructure, deployment, reliability and cost.",
    },
    {
      name: "Security",
      description: "Threat models, reviews and responsible disclosure.",
    },
    {
      name: "Design",
      description: "Research, interaction, systems and shipped interfaces.",
    },
  ],
} as const;

export const sampleRecord = {
  eyebrow: "04 / Profile preview",
  heading: "A public work record, not another resume.",
  intro:
    "Projects, work logs, achievements and evidence in one place. The preview below is illustrative.",
  label: "Illustrative preview · Names, links and data are fictional",
  candidate: {
    initials: "AR",
    name: "Ananya Rao",
    handle: "@ananya.rao",
    role: "Software engineer",
    track: "Software Development",
    location: "Bengaluru, India",
    status: "Open to internships",
    links: ["GitHub", "LinkedIn", "Portfolio"],
  },
  contribution: {
    label: "Illustrative contribution activity",
    note: "Public work logs, projects and achievements contribute to this view.",
    legendLow: "Less",
    legendHigh: "More",
  },
  project: {
    label: "Featured project",
    title: "Ledger — a double-entry bookkeeping API",
    description: "Built with TypeScript, PostgreSQL and Vitest.",
    stack: "TypeScript · PostgreSQL · Vitest",
    verification: ["Source reviewed", "Tests pass", "Live demo"],
    explanation:
      "I used a token bucket instead of a fixed window so bursts are bounded without penalising steady traffic.",
  },
  video: {
    label: "Project demo",
    title: "Optional demo video link",
    note: "External video links only in the first release. Direct uploads are not implemented.",
  },
  workLogs: {
    label: "Work log",
    items: [
      {
        date: "18 Oct 2026",
        title: "Added token-bucket rate limiting",
        project: "Ledger API",
        status: "done",
        body: "Documented the trade-off between fixed and sliding windows.",
      },
      {
        date: "11 Oct 2026",
        title: "Wrote integration tests for ledger entries",
        project: "Ledger API",
        status: "done",
        body: "Covered double-entry balance and rollback behaviour.",
      },
      {
        date: "04 Oct 2026",
        title: "Drafting architecture notes",
        project: "Ledger API",
        status: "in_progress",
        body: "Mapping service boundaries before adding background jobs.",
      },
    ],
  },
  achievements: {
    label: "Achievements",
    items: [
      {
        title: "Hackathon finalist",
        issuer: "Illustrative open hackathon",
        date: "Sep 2026",
      },
      {
        title: "Open-source contributor",
        issuer: "Illustrative community project",
        date: "Aug 2026",
      },
    ],
  },
  skills: [
    {
      name: "TypeScript",
      evidence: "2 projects · 4 work logs",
      lastActivity: "2 days ago",
    },
    {
      name: "PostgreSQL",
      evidence: "1 project · 3 work logs",
      lastActivity: "5 days ago",
    },
    {
      name: "Testing",
      evidence: "1 project · 2 work logs",
      lastActivity: "1 week ago",
    },
  ],
  recruiterNote: {
    text: "The project and work logs show clear trade-off reasoning. Tests shipped with the API.",
    context: "Illustrative recruiter note",
  },
  disclaimer:
    "Illustrative profile. Names, links and activity are fictional. No live rankings are shown.",
} as const;

export const audience = {
  eyebrow: "05 / Journeys",
  heading: "Two journeys, one evidence record.",
  intro:
    "Candidates build and publish proof. Recruiters search for it, shortlist it and request a meeting. The candidate stays in control of confirmation.",
  candidate: {
    label: "For candidates",
    heading: "Build a record that speaks for you.",
    body: "Turn projects, work logs and achievements into a public work record. Keep sensitive entries private and decide which meetings to accept.",
    steps: [
      {
        title: "Sign in with GitHub",
        body: "GitHub signup is the planned onboarding path for students and early-career candidates.",
      },
      {
        title: "Publish your work",
        body: "Add projects, work logs, achievements and links. Public by default, private when it matters.",
      },
      {
        title: "Get discovered",
        body: "Recruiters search by demonstrated skills and inspect the evidence behind them.",
      },
      {
        title: "Accept meetings",
        body: "Meeting requests are confirmed only when you accept them.",
      },
    ],
    cta: {
      label: "See how the record is built",
      href: "#how-it-works",
    },
  },
  recruiter: {
    label: "For recruiters",
    heading: "Find evidence before the interview.",
    body: "Search by demonstrated skills, inspect projects and work history, then shortlist and request a meeting. Confirmation always belongs to the candidate.",
    steps: [
      {
        title: "Search by evidence",
        body: "Filter by skill, career track and documented work.",
      },
      {
        title: "Inspect the record",
        body: "Review projects, work logs and achievements in context.",
      },
      {
        title: "Shortlist",
        body: "Save candidates with private notes for your team.",
      },
      {
        title: "Request a meeting",
        body: "Contact the candidate and propose a time. The meeting is confirmed only after they accept.",
      },
    ],
    cta: {
      label: "Preview the record",
      href: "#sample-record",
    },
  },
} as const;

export const principles = {
  eyebrow: "06 / The rules",
  heading: "Designed for trust and privacy.",
  quote: "Evidence should be public. Consent should be personal.",
  items: [
    {
      title: "Public by default, private when needed.",
      body: "Tasks, statuses and work logs are public by default, with explicit controls for sensitive information.",
    },
    {
      title: "No invented rankings.",
      body: "Leaderboards and the overall #1 profile will only appear when real data and a published ranking method exist.",
    },
    {
      title: "Meetings need consent.",
      body: "Recruiters can request a meeting, but candidates must accept before it is confirmed.",
    },
    {
      title: "Payments never buy rank.",
      body: "If paid recruiter tools are introduced, they will be separated from candidate ranking.",
    },
    {
      title: "Tracks, not assumptions.",
      body: "Software, AI/ML, data science, research, cloud/DevOps, security and design are first-class career tracks.",
    },
    {
      title: "No false launches.",
      body: "Authentication, storage and integrations are labelled as in development until they actually work.",
    },
  ],
} as const;

export const finalCta = {
  heading: "Put your work on the record.",
  subcopy: "Skills are easy to claim. Build a public record that makes them hard to ignore.",
  candidateCta: {
    label: "See the candidate journey",
    href: "#for-candidates",
  },
  recruiterCta: {
    label: "See the recruiter journey",
    href: "#for-recruiters",
  },
  microcopy: "Illustrative preview. Sign-in, profiles and recruiter tools are in development.",
} as const;

export const footer = {
  tagline: "Skills are easy to claim. Harder to prove.",
  groups: [
    {
      title: "Product",
      links: [
        { label: "Browse projects", href: "/projects" },
        { label: "Why evidence", href: "/#why-evidence" },
        { label: "How it works", href: "/#how-it-works" },
        { label: "Tracks", href: "/#tracks" },
        { label: "Profile preview", href: "/#sample-record" },
      ],
    },
    {
      title: "Candidates",
      links: [{ label: "Candidate journey", href: "/#for-candidates" }],
    },
    {
      title: "Recruiters",
      links: [{ label: "Recruiter journey", href: "/#for-recruiters" }],
    },
    {
      title: "Principles",
      links: [{ label: "Trust and privacy", href: "/#principles" }],
    },
  ],
  copyright: "© 2026 HireInPublic.",
  disclaimer:
    "HireInPublic is in development. Sample profiles, links and activity are fictional and illustrative. No live rankings are shown.",
} as const;
