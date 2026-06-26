# LLM context: how this codebase works

> **Purpose of this file.** Paste it into an LLM (ChatGPT, Claude, etc.) — or
> point an AI coding agent at it — before asking for changes. It is a compact,
> accurate map of the whole repository: the two experiment apps, their shared
> architecture, the data each records, and recipes for common changes. It is
> written to be understood by a model with no prior knowledge of the project.

---

## 1. What this repository is

This repo contains the **web interfaces and supporting code** for the two
randomized experiments in:

> **Beyond the AI Tutor: Social Learning with LLM Agents.** Harsh Kumar, Zi Kang
> (Jace) Mu, Jonathan Vincentius, Ashton Anderson. University of Toronto, 2026.
> [arXiv:2604.02677](https://arxiv.org/abs/2604.02677)

The research question: can **multi-agent** LLM configurations improve learning
and creative outcomes beyond a single LLM tutor/assistant, echoing social-
learning effects (peer modeling, co-construction, diverse perspectives) from the
learning sciences? Two studies test this:

| Folder        | Study                         | Domain                | Core manipulation                                                            |
| ------------- | ----------------------------- | --------------------- | --------------------------------------------------------------------------- |
| `teaching/`   | Convergent problem-solving    | SAT-level math        | 2×2: presence of an LLM **tutor** × presence of LLM **peers**               |
| `cowriting/`  | Divergent composition         | Argumentative/creative essays | No AI vs. a **single** LLM vs. **two** LLMs (Claude + ChatGPT) together |

**No participant data is included** in this repository by design. The code is
shared to document the apparatus and make it reusable.

## 2. Shared technology stack

Both apps are independent **Next.js 15 (App Router) + React 19 + TypeScript**
projects styled with **Tailwind CSS** and Radix/MUI components. Both:

- Drive an experiment as a linear **flow of stages** held in a React context
  (`src/context/FlowContext.tsx`).
- Call LLMs through **server-side API routes** under `src/app/api/*` so provider
  keys stay on the server.
- Persist a participant's full session to **Firebase Firestore** via a route
  using the Firebase Admin SDK (`teaching` additionally has optional MongoDB).
- Read query-string identifiers (MTurk/Prolific `assignmentId`, `workerId`, …)
  to link sessions to a recruitment platform.
- Include a short arcade **distractor** (Tetris) between phases.
- Are configured entirely through environment variables — **no secrets in code**
  (see each app's `.env.example`).

## 3. Repository layout

```
social-learning-llm-agents/
├── teaching/      # Math problem-solving study (Next.js app)
│   ├── src/app/           # App Router: pages + /api routes
│   ├── src/components/    # Chat UIs, problem display, scratchpad, Tetris
│   ├── src/lib/           # agents.ts, firebase.ts, mongodb.ts, storage-service.ts
│   ├── src/services/      # AI + session/test/user services, provider classes
│   ├── public/            # Stimuli: agents.json, questions.json, prompts.json, ...
│   └── .github/copilot-instructions.md   # detailed teaching-app notes
├── cowriting/     # Essay-writing study (Next.js app)
│   ├── src/app/           # App Router: solo/single/group pages + /api routes
│   ├── src/components/    # Chatbox, Scratchboard, Tetris, ...
│   ├── src/services/      # AI.ts + ClaudeProvider/OpenAIProvider, firebase
│   ├── src/data/          # Essay prompts: argumentative.tsx, creative.tsx
│   └── public/            # Avatars + question stimuli
├── docs/LLM_CONTEXT.md    # this file
├── LICENSE                # MIT
└── README.md
```

## 4. The `teaching/` app (math, 2×2 tutor × peers)

**Conditions** (assigned deterministically by `userId` hash → one of four route
folders under `src/app/`):

| Route     | Configuration                                              | Cell in 2×2          |
| --------- | --------------------------------------------------------- | -------------------- |
| `solo`    | Participant works alone, no agents                        | no tutor, no peers   |
| `single`  | + **Bob** (accurate tutor)                                | tutor, no peers      |
| `group`   | + **Charlie** & **Alice** (peer agents)                   | no tutor, peers      |
| `multi`   | + Bob, Charlie, **and** Alice                             | tutor + peers        |

**Agents** (`public/agents.json`, loaded via `src/lib/agents.ts`):
- **Bob** — mathematically accurate tutor; encouraging; asks follow-ups.
- **Charlie** — *concept-gap* peer: correct arithmetic, wrong approach, confident.
- **Alice** — *arithmetic-gap* peer: correct concepts, calculation slips, confident.
- Constraint enforced in prompts: agents use single `$…$` LaTeX only and never
  acknowledge their own errors.

**Flow** (`FlowContext.tsx`, ~9 stages): terms → intro → pre-survey → pretest →
lesson (one of the four routes) → break (Tetris) → posttest → final test →
completed. Each lesson page runs a dual-phase timer (short solo work window,
then a timed multi-agent chat) and records messages, scratchpad content, timings
and answers.

**APIs** (`src/app/api/*`): `openai` (GPT-4o agent responses), `firebase-submit`
(writes the session via Firebase Admin SDK), plus test/survey endpoints.
**Stimuli**: `public/questions.json`, `test-questions.json`, `prompts.json`.
**Math** is rendered with `react-katex`.

> The app's own `.github/copilot-instructions.md` is an excellent, detailed
> companion to this section — read it before editing lesson flows or agents.

## 5. The `cowriting/` app (essays, 0 / 1 / 2 LLMs)

**Conditions** (route folders under `src/app/`):

| Route     | AI assistance while writing                         |
| --------- | --------------------------------------------------- |
| `solo`    | None (control)                                      |
| `single`  | One LLM assistant (Claude *or* ChatGPT)             |
| `group`   | Two LLM assistants (Claude *and* ChatGPT) together  |

Participants write **argumentative** and **creative** essays (prompts in
`src/data/argumentative.tsx` and `src/data/creative.tsx`) while chatting with the
assigned assistant(s). The key result the study looks for is whether two
distinct models preserve idea diversity that a single model homogenizes.

**AI layer** (`src/services/`): `AI.ts` defines a catalog of models
(`AI_MODELS`) and a provider abstraction; `providers/ClaudeProvider.ts` and
`providers/OpenAIProvider.ts` each POST to a server route (`/api/claude`,
`/api/openai`) that holds the key and forwards to the provider.
**Data**: `/api/submit-data` writes the whole session to the Firestore
`writing_data` collection via the Firebase Admin SDK.
**State**: `FlowContext.tsx` accumulates `soloEssays`, `singleEssays`,
`groupEssays`, survey answers, and MTurk ids.
**Distractor**: `components/Tetris.tsx`.
**Data-export utilities** (repo root): `extract.js` / `extractAnnotate.js` pull
sessions from Firestore to CSV (service-account creds via env); `apiTest.js` is a
Claude connectivity check. These are dev tools and require your own credentials.

## 6. Configuration & secrets

Everything deployment-specific is an environment variable; copy each app's
`.env.example` to `.env.local` and fill it in. Categories:

- **LLM keys** (server-side): `OPENAI_API_KEY`/`GPT_API_KEY`,
  `ANTHROPIC_API_KEY`/`CLAUDE_API_KEY`.
- **Firebase client** (`NEXT_PUBLIC_FIREBASE_*`): safe to expose; protected by
  Firestore security rules (`firebase-security-rules.txt`), not secrecy.
- **Firebase admin** (`FIREBASE_SERVICE_ACCOUNT_KEY` or
  `FIREBASE_PROJECT_ID`/`CLIENT_EMAIL`/`PRIVATE_KEY`): **secret**, server-only.
- **MongoDB** (`teaching`, optional): `MONGODB_URI`.

> **Security caveat.** The original studies were deployed as static exports to
> GitHub Pages, which forced the Claude key to be exposed to the browser via
> `NEXT_PUBLIC_CLAUDE_API_KEY`. That is fine for a throwaway crowdsourcing run
> but unsafe for any lasting deployment. For reuse, run a normal Next.js server
> so keys stay server-side in the `/api` routes, and do not set the
> `NEXT_PUBLIC_*` key variable.

## 7. How to make common changes (recipes)

**Run an app locally.**
```bash
cd teaching            # or cowriting
cp .env.example .env.local   # fill in keys
npm install
npm run dev            # http://localhost:3000
```

**Change the math problems / essay prompts.** Teaching: edit
`public/questions.json` and `public/test-questions.json`. Cowriting: edit
`src/data/argumentative.tsx` / `src/data/creative.tsx`.

**Change an agent's persona or error pattern (teaching).** Edit its entry in
`public/agents.json` and the corresponding system prompt in
`public/prompts.json`. Keep the single-`$` LaTeX constraint.

**Add or change a condition.** Each condition is a route folder under
`src/app/`. Duplicate the closest existing one and adjust which agents/models it
loads; update the assignment logic (the `userId`-hash switch in teaching, or the
flow wiring in cowriting).

**Swap the LLM model.** Teaching: change the model id in the `/api/openai`
route / agent config. Cowriting: pick a different entry from `AI_MODELS` in
`src/services/AI.ts`, or add one.

**Change where data is stored.** Both write through a single API route
(`/api/firebase-submit` or `/api/submit-data`). Repoint that route at your own
datastore; the request body is the full session object.

**Verify types after edits.** Run `npx tsc --noEmit` in the app you changed.

## 8. Conventions and gotchas

- LLM calls always go through `/api/*` routes — add new providers there, never
  call providers directly from client components (keeps keys server-side).
- Condition assignment in `teaching` is **deterministic** from `userId` (hash
  mod 4); don't randomize it ad hoc or you'll desync analysis.
- Firestore writes auto-sanitize (Dates → ISO strings, `undefined` → `null`);
  emergency `localStorage` backups are written if a submit fails.
- `public/*.json` are **stimuli**, not data — safe to edit and commit.
- The repo deliberately contains **no participant data**; the export scripts
  assume you point them at your own Firestore with your own credentials.
