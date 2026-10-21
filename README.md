# HireInPublic

The public landing page for HireInPublic — an evidence-backed professional record for early-career candidates and recruiters.

> Skills are easy to claim. Harder to prove.

## Scope

This milestone is a **static, responsive landing page only**. It includes:

- The public marketing page
- Responsive navigation and mobile menu
- Hero and evidence-record visuals
- Candidate and recruiter sections
- Product principles
- Anchor-based calls to action

It deliberately does **not** include authentication, backend APIs, a database, dashboards, recruiter features, payments, analytics or deployment configuration. All calls to action are in-page anchors. The sample candidate and recruiter note are fictional and clearly labelled.

## Requirements

- Node.js 24 or newer
- npm 11 or newer

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

No environment variables, API keys or paid services are required.

## Verification

```bash
npm run lint
npm run typecheck
npm run build
```

For a local production check:

```bash
npm run build
npm run start
```

## Design notes

- Dark, editorial direction: near-black canvas, warm off-white type, oxide accent and a verified green used only for evidence states.
- Newsreader for display type, IBM Plex Sans for UI text and IBM Plex Mono for evidence metadata.
- The evidence sheet and code excerpt are rendered with HTML and CSS, not screenshots.
- Typography and colour tokens live in `src/app/globals.css`.
- Landing copy and illustrative sample data live in `src/content/landing.ts`.

## Project structure

```text
src/
  app/                 App Router entry, layout, global styles and icon
  components/
    landing/           Landing-page sections
    layout/            Header, mobile navigation and footer
    ui/                Shared primitives
  content/             Typed landing copy and sample data
  lib/                 Class-name utility
```
