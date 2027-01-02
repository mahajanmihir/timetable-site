# Project
Timetable and attendance web app for 1st-year college students (Pool A and B).
Mobile first. Timezone: Asia/Kolkata. The owner is a 2nd-semester student who is
new to these tools: explain in simple words.

# Features, in priority order
1. Pick a batch, see today and week timetable: subject code, name, room, type.
2. Live "Now / Next class in X min" card.
3. Separate attendance section: attended, absent, proxy; percentage per subject.
4. Installable app, works offline.

# Stack
Next.js, TypeScript, Tailwind, shadcn/ui, Motion, Supabase, Playwright. Deploy on Vercel.

# Data: timetable.xlsx (verify this against the file)
- Use sheets "FIRST YEAR A" and "FIRST YEAR B".
- Header rows: 5 lecture group (1A1), 6 tutorial group (1A17), 7 practical batch (1A1G).
  Let students pick by these names. A group can span several columns.
- Days are Monday to Saturday. Monday starts at row 8; each day is 28 rows.
- 14 slots a day, 2 rows each, 50 minutes, starting 08:00.
- Merged cells matter: one lecture spans many batches.
- Suffix L = lecture, T = tutorial, P = practical (sometimes after a space).
- Room and teacher sit below the code, sometimes split across columns.
- Practicals can last two slots. Keep evening and Saturday classes.
- Never invent data. List unclear cells (for example "UES1012") in data/problems.md.

# Subjects
UES103 Programming for Problem Solving
UES013 Electrical & Electronics Engineering
UCB009 Chemistry
UEN008 Energy and Environment
UMA022 Calculus for Engineers
UHU003 Professional Communication
UPH013 Physics
UES102 Manufacturing Processes
UES101 Engineering Drawing
UMA023 Differential Equations and Linear Algebra
UAI201 Programming Essentials for AI and ML
UES012 Engineering Materials

# Data checks (must pass)
- 1B17 Monday 08:50: UCB009 lecture.
- 1B17 Wednesday 11:20-13:00: UES013 practical, H221/B105.
- 1B17 Saturday 10:30-12:10: UES103 lecture.
- 1A17 Wednesday 08:00: UMA023 tutorial, E310.
- 1A17 Friday 13:50-15:30: UPH013 practical, G325.

# Design
Use [the interactive layout guide](docs/interactive-layout-guide.md) for future Daybook UI work. Apply its responsive layout, typography, interaction states and motion guidance to the timetable and attendance screens. Use its marketing-specific sections only when designing a landing page.
Own visual identity. No purple gradients or generic hero section.
Short, smooth animations; respect reduced-motion. Dark and light mode.

# Your freedom
Add loading, empty and error states, accessibility, validation and tests
without being asked. Suggest new features, but ask before building them.

# Rules
- Plan first and wait for approval before large changes.
- Each student can read and write only their own attendance (row-level security).
- No secret keys in code or Git. Keep .env.local ignored.
- Ask before deleting files or changing the database schema.

# Done means
Build, tests and data checks pass, and you have checked it at phone width.
Say what changed and how I can test it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
