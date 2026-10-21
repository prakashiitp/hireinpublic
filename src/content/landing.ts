export const navigation = [
  { label: "Candidates", href: "/#candidates" },
  { label: "Recruiters", href: "/#recruiters" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Roadmap", href: "/#roadmap" },
  { label: "Browse projects", href: "/projects" },
] as const;

export const navigationCta = {
  label: "Create your profile",
  href: "/sign-in",
} as const;

export const hero = {
  eyebrow: "The public work record for students and freshers",
  headline: {
    lead: "Make your work visible.",
    emphasis: "Get discovered for it.",
  },
  subhead:
    "HireInPublic is where students and freshers build a public record of their actual work — projects, tasks, skills and achievements — so recruiters can discover and evaluate them on evidence, not just resumes.",
  primaryCta: {
    label: "Create your public profile",
    href: "/sign-in",
  },
  secondaryCta: {
    label: "See a sample profile",
    href: "#sample-record",
  },
  proofPoints: ["Free to start", "Public by default", "Private when you choose"],
  microcopy: "Sign in with GitHub. No credit card, no gatekeeping.",
} as const;

export const heroShowcase = {
  url: "hireinpublic.com/@ananya.rao",
  candidate: {
    initials: "AR",
    name: "Ananya Rao",
    handle: "@ananya.rao",
    role: "Software engineer",
  },
  stats: [
    { value: "12", label: "Projects" },
    { value: "48", label: "Tasks" },
    { value: "9", label: "Skills" },
    { value: "4", label: "Awards" },
  ],
  workLog: [
    {
      title: "Added token-bucket rate limiting",
      status: "completed",
      date: "18 Oct",
    },
    {
      title: "Integration tests for ledger entries",
      status: "completed",
      date: "11 Oct",
    },
    {
      title: "Drafting architecture notes",
      status: "in_progress",
      date: "04 Oct",
    },
  ],
  skills: [
    { name: "TypeScript", evidence: "12 evidence links", level: 86 },
    { name: "PostgreSQL", evidence: "8 evidence links", level: 72 },
    { name: "Testing", evidence: "6 evidence links", level: 64 },
  ],
  badges: [
    { value: "100%", label: "Skills with evidence" },
    { value: "6", label: "Tasks this week" },
  ],
} as const;

export const problem = {
  eyebrow: "The problem",
  heading: "Resumes say a lot. They prove very little.",
  body: "Students and freshers have the ability — they just don't have a place to show it. Recruiters have inboxes full of claims and almost no evidence they can inspect.",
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
  closing: "Claims are cheap. Evidence gets people hired.",
} as const;

export const method = {
  eyebrow: "How it works",
  heading: "Build your record. Prove your skills. Get discovered.",
  steps: [
    {
      tag: "Build",
      title: "Build your record.",
      body: "Add projects, tasks and work history to a shareable public profile. Every entry is public by default, with a private switch when something is sensitive.",
    },
    {
      tag: "Prove",
      title: "Prove your skills.",
      body: "Link each skill to the work that supports it — a project, a task, an achievement or a demo video. Evidence, not adjectives.",
    },
    {
      tag: "Get discovered",
      title: "Get discovered.",
      body: "Recruiters search by demonstrated skill and inspect the evidence behind it. They shortlist, reach out and propose a meeting — you decide what to accept.",
    },
  ],
  link: {
    label: "Preview a profile",
    href: "#sample-record",
  },
} as const;

export const candidates = {
  eyebrow: "For candidates",
  heading: "A public record that does the talking.",
  intro:
    "Build once, share anywhere. Everything you add lives on one linkable profile that recruiters can actually read.",
  items: [
    {
      title: "Public profiles",
      body: "One clean, shareable page for your work — your handle, your track and your availability.",
      status: "live",
    },
    {
      title: "Projects",
      body: "Repositories, live demos and video walkthroughs, each with a short explanation of your choices.",
      status: "live",
    },
    {
      title: "Tasks & work history",
      body: "A live To do → In progress → Completed work log that shows how you actually work.",
      status: "live",
    },
    {
      title: "Skills & achievements",
      body: "Skills, awards and certifications — each one linked to the evidence that supports it.",
      status: "live",
    },
    {
      title: "Evidence links",
      body: "Every claim points to a project, a task or an achievement so it can be checked, not just read.",
      status: "live",
    },
    {
      title: "Role-based rankings",
      body: "See where your record stands against others on your track as the community grows.",
      status: "soon",
    },
  ],
  tracks: {
    label: "Built across tracks",
    items: [
      "Software",
      "AI / ML",
      "Data science",
      "Research",
      "Cloud / DevOps",
      "Security",
      "Design",
    ],
  },
  cta: {
    label: "Start your public profile",
    href: "/sign-in",
  },
} as const;

export const recruiters = {
  eyebrow: "For recruiters",
  heading: "Hire on evidence, not vibes.",
  intro:
    "Find people by what they have actually built. Every candidate record links claims to real work, so you can evaluate before the first call.",
  items: [
    {
      title: "Discover",
      body: "Search and browse public work records by skill, career track and activity — starting with project discovery today.",
      status: "live",
    },
    {
      title: "Evaluate",
      body: "Inspect projects, tasks and the evidence behind each skill, in context, before you reach out.",
      status: "live",
    },
    {
      title: "Shortlist",
      body: "Save and organise candidates for your team with private notes.",
      status: "soon",
    },
    {
      title: "Contact",
      body: "Reach out and propose a time. Nothing is confirmed until the candidate accepts.",
      status: "soon",
    },
    {
      title: "Manage hiring",
      body: "Track candidates through your pipeline, from first look to offer.",
      status: "soon",
    },
    {
      title: "Recruiter plans",
      body: "Optional paid tools for teams. Ranking is never for sale — payments never change who gets seen.",
      status: "soon",
    },
  ],
  cta: {
    label: "Browse public projects",
    href: "/projects",
  },
} as const;

export const sampleRecord = {
  eyebrow: "Profile preview",
  heading: "This is what recruiters see.",
  intro:
    "Projects, tasks, achievements and evidence on one public page. The preview below is illustrative.",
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
    note: "Public projects, tasks and achievements contribute to this view.",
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
      evidence: "2 projects · 4 tasks",
      lastActivity: "2 days ago",
    },
    {
      name: "PostgreSQL",
      evidence: "1 project · 3 tasks",
      lastActivity: "5 days ago",
    },
    {
      name: "Testing",
      evidence: "1 project · 2 tasks",
      lastActivity: "1 week ago",
    },
  ],
  recruiterNote: {
    text: "The project and work log show clear trade-off reasoning. Tests shipped with the API.",
    context: "Illustrative recruiter note",
  },
  disclaimer: "Illustrative profile. Names, links and activity are fictional.",
} as const;

export const roadmap = {
  eyebrow: "Roadmap",
  heading: "Where HireInPublic is going.",
  intro:
    "The public work record is live today. These are the pieces we are building next to connect candidates, evidence and real opportunities.",
  items: [
    {
      title: "GitHub integrations",
      body: "Connect your account so repositories, languages and contributions flow into your record automatically.",
      status: "soon",
    },
    {
      title: "Activity tracking",
      body: "Consistent work becomes visible over time, turning steady effort into a trackable signal.",
      status: "live",
    },
    {
      title: "Role-based rankings",
      body: "Opt-in rankings per career track, with a published method — no black boxes, no pay-to-rank.",
      status: "soon",
    },
    {
      title: "Recruiter candidate search",
      body: "Search and shortlist candidates across every track, with evidence attached to every result.",
      status: "soon",
    },
    {
      title: "Job listings",
      body: "Roles from teams hiring on evidence, matched to the records that fit them.",
      status: "soon",
    },
    {
      title: "Sponsorship & monetization",
      body: "Optional paid tools for teams that keep candidate ranking free and untouched.",
      status: "soon",
    },
  ],
  note: "Live items work today. Items marked “next” are in development.",
} as const;

export const principles = {
  eyebrow: "Principles",
  heading: "Built for trust, not just sign-ups.",
  quote: "Evidence should be public. Consent should be personal.",
  items: [
    {
      title: "Public by default, private when needed.",
      body: "Projects, tasks and work logs are public by default, with explicit controls for anything sensitive.",
    },
    {
      title: "Meetings need consent.",
      body: "Recruiters can reach out and propose a time, but a meeting is confirmed only when the candidate accepts.",
    },
    {
      title: "No invented rankings.",
      body: "Role-based rankings will only appear with real data and a published method you can inspect.",
    },
    {
      title: "Payments never buy rank.",
      body: "Recruiter tools may be paid, but they will never change who gets discovered or how candidates are ordered.",
    },
    {
      title: "Tracks, not assumptions.",
      body: "Software, AI/ML, data science, research, cloud/DevOps, security and design are all first-class.",
    },
    {
      title: "Honest about what's live.",
      body: "Anything still in development is labelled as such. No fake launches, no inflated claims.",
    },
  ],
} as const;

export const finalCta = {
  heading: "Put your work on the record.",
  subcopy:
    "Stop letting a one-page resume speak for years of work. Build a public record that makes your skills impossible to ignore.",
  candidateCta: {
    label: "Create your public profile",
    href: "/sign-in",
  },
  recruiterCta: {
    label: "Browse public projects",
    href: "/projects",
  },
  microcopy: "Free to start. Public by default, private when you choose.",
} as const;

export const footer = {
  tagline: "Make your work visible. Prove your skills. Get discovered.",
  groups: [
    {
      title: "Product",
      links: [
        { label: "Browse projects", href: "/projects" },
        { label: "How it works", href: "/#how-it-works" },
        { label: "Profile preview", href: "/#sample-record" },
        { label: "Roadmap", href: "/#roadmap" },
      ],
    },
    {
      title: "Candidates",
      links: [{ label: "Build your record", href: "/#candidates" }],
    },
    {
      title: "Recruiters",
      links: [{ label: "Hire on evidence", href: "/#recruiters" }],
    },
    {
      title: "Principles",
      links: [{ label: "Trust and privacy", href: "/#principles" }],
    },
  ],
  copyright: "© 2026 HireInPublic.",
  disclaimer:
    "HireInPublic is in active development. Sample profiles, links and activity are fictional.",
} as const;
