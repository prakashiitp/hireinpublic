# HireInPublic — Project Handoff

Last updated: 2026-10-20  
Project location: `C:\Users\Prakash Kumar Jha\Desktop\hireinpublic`

## Current status

The approved static, responsive HireInPublic landing page is implemented and verified.

- Single-page App Router site built with Next.js 16.4.2, React 19.3.1, TypeScript 5.9.3 and Tailwind CSS 4.3.3.
- Production build passes and generates static routes `/`, `/_not-found` and `/icon.svg`.
- Local production-server smoke test returned HTTP 200.
- All in-page anchor targets were verified in the rendered HTML.
- The page is intentionally limited to the public landing page. No authentication, backend APIs, database, dashboards, recruiter features, payments, analytics or deployment configuration exist.
- The workspace is not a Git repository, so no commit has been created.
- Nothing has been deployed.

## Landing page sections

1. **Header** — sticky header with wordmark, desktop navigation, “View sample record” CTA and a mobile menu.
2. **Hero** — “Skills are easy to claim. Harder to prove.” headline, supporting copy, two anchor CTAs and a compact illustrative evidence sheet.
3. **The gap / Why evidence** (`#why-evidence`) — resume claims compared with the evidence a recruiter actually needs.
4. **How it works** (`#how-it-works`) — three-step method: do the work, build the record, get discovered.
5. **Sample record** (`#sample-record`) — full illustrative candidate profile containing a verified project, code excerpt, challenge score, skill-evidence table and recruiter note.
6. **For candidates / For recruiters** (`#for-candidates`, `#for-recruiters`) — two-sided value proposition with small product artifacts.
7. **Principles** (`#principles`) — ranking and fairness rules, including “Payment never buys rank.”
8. **Final CTA** — candidate and recruiter paths, both anchor-based.
9. **Footer** — product/navigation links, tagline and fictional-data disclaimer.

## Design decisions

- Dark editorial “public record” direction: near-black canvas, warm off-white type, oxide-orange accent and verified green used only for evidence states.
- Typography: Newsreader for display, IBM Plex Sans for UI text and IBM Plex Mono for evidence metadata.
- Design tokens and custom layout utilities live in `src/app/globals.css`.
- All landing copy and illustrative sample data live in `src/content/landing.ts`.
- The evidence sheet, code excerpt and other artifacts are rendered in HTML/CSS rather than screenshots.
- All CTAs are in-page anchors. There are no forms, signup flows or dead `href="#"` links.
- The sample candidate, scores and recruiter note are fictional and clearly labelled. No invented customer testimonials, company logos or aggregate statistics were added.
- Sample GitHub/LinkedIn/Portfolio labels are intentionally non-interactive text because the profile is fictional.
- Only `mobile-nav.tsx` is a client component; all page sections are server-rendered.
- Accessibility considerations include a skip link, semantic headings, visible focus styles, a focus-managed mobile menu, a focusable code excerpt, table headers and reduced-motion-aware smooth scrolling.

## Files created

### Project and tooling

```text
package.json
package-lock.json
tsconfig.json
next.config.ts
postcss.config.mjs
eslint.config.mjs
.prettierrc
.prettierignore
.editorconfig
.gitignore
README.md
```

### Application

```text
src/app/layout.tsx
src/app/page.tsx
src/app/globals.css
src/app/icon.svg
```

### Layout components

```text
src/components/layout/site-header.tsx
src/components/layout/mobile-nav.tsx
src/components/layout/site-footer.tsx
```

### Landing sections

```text
src/components/landing/hero.tsx
src/components/landing/evidence-sheet.tsx
src/components/landing/problem-section.tsx
src/components/landing/method-section.tsx
src/components/landing/sample-record.tsx
src/components/landing/audience-section.tsx
src/components/landing/principles-section.tsx
src/components/landing/final-cta.tsx
```

### Shared UI and utilities

```text
src/components/ui/button-link.tsx
src/components/ui/eyebrow.tsx
src/components/ui/section-heading.tsx
src/components/ui/proof-mark.tsx
src/content/landing.ts
src/lib/cn.ts
```

### Generated

```text
node_modules/
.next/
next-env.d.ts
```

## Commands already run and verification results

```bash
npm install
npm run format
npm run lint
npm run typecheck
npm run build
npm run format:check
npm audit --omit=dev
npm ls --depth=0
```

Results:

- `npm install` — 354 packages installed locally; `package-lock.json` created.
- `npm run format` — completed; final `npm run format:check` passes.
- `npm run lint` — passed with no errors.
- `npm run typecheck` — passed with no errors.
- `npm run build` — passed. Static routes generated: `/`, `/_not-found`, `/icon.svg`.
- Production smoke test — started with `node node_modules/next/dist/bin/next start -p 3100`; returned HTTP 200. Verified the rendered title contains the em dash, the hero headline rendered, and all anchor IDs were present.
- `npm audit --omit=dev` — `found 0 vulnerabilities`.
- `npm ls --depth=0` — expected direct dependency versions resolved.
- Port `3100` was cleared after the smoke test.

## Known warnings or issues

1. **Development-only audit advisories** — `npm audit` reports five high-severity advisories in the dev-only chain:
   `eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch → braces@3.0.3`.
   There is currently no patched `braces` release. npm’s suggested force fix would downgrade `eslint-config-next` to `14.2.35`, which is incompatible with the Next 16 toolchain. Do not run `npm audit fix --force`; the production dependency audit is clean.
2. **Skipped optional postinstall** — npm 11 reported that `unrs-resolver@1.12.2`’s postinstall script was not auto-approved. Lint and build both pass, and no impact has been observed.
3. **Peer-dependency override warnings** — npm emitted “ERESOLVE overriding peer dependency” warnings during install, but the expected versions resolved and all checks pass.
4. **Visual QA still recommended** — automated lint, typecheck, build and HTTP smoke checks pass, but browser-based visual and interaction QA has not been recorded.
5. **Sample links are labels** — the sample profile’s GitHub/LinkedIn/Portfolio entries are non-interactive because the candidate is fictional. Replace them with real links only when real, consented profile data exists.
6. **No Git history or deployment** — the project is not initialized as a Git repository and has not been deployed.
7. **Fonts are build-time fetched** — Newsreader, IBM Plex Sans and IBM Plex Mono are loaded through `next/font/google`; a clean first build needs access to Google Fonts.

## Exact next steps to continue HireInPublic

1. **Run the site locally**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

2. **Complete visual and interaction QA**
   - Check widths around 320, 375, 768, 1024, 1280 and 1440 px.
   - Verify anchor scrolling clears the sticky header.
   - Test the mobile menu with keyboard only: open, Tab cycle, Escape, and link selection.
   - Test the skip link, focus states, text contrast, browser zoom and reduced-motion preference.

3. **Create the baseline repository when ready**

   ```bash
   git init
   git add .
   git commit -m "Build HireInPublic landing page"
   ```

   Confirm `.next/` and `node_modules/` remain ignored.

4. **Decide the next product milestone**
   The landing page is ready as a static marketing page. The next major work should be planned as a separate milestone: authentication, candidate profiles, challenge engine, recruiter search, backend schema/security and moderation. None of these are implemented.

5. **Deploy only after approval**
   Use the hosting platform approved for the project. A standard Next.js build uses `npm run build`; run `npm start` for the production server. No deployment has been performed.

6. **Replace placeholders when real infrastructure exists**
   - Replace the fictional sample record only with consented real data.
   - Keep the illustrative-data labels until then.
   - Add real profile/project links.
   - Add `metadataBase`, an Open Graph image, additional icon sizes, `robots.txt` and a sitemap once the production domain and brand assets are known.

7. **Dependency follow-up**
   - Re-check the `braces` advisory periodically and update `eslint-config-next` when a compatible patched release is available.
   - Do not force a downgrade to fix the development-only audit.
   - Consider running `npm ci` in CI for reproducible installs.

8. **Optional quality automation**
   Add Playwright/axe or Lighthouse checks for accessibility, responsive layout and anchor navigation once the project’s testing scope and dependencies are approved.
