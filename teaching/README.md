# teaching-llm-agent — math problem-solving study

The convergent-thinking study from *Beyond the AI Tutor: Social Learning with
LLM Agents* ([arXiv:2604.02677](https://arxiv.org/abs/2604.02677)). Participants
solve SAT-level math problems and then take an unassisted test. During the lesson
phase they are placed in one of four agent configurations — a **2×2** crossing
the presence of an LLM **tutor** with the presence of LLM **peers**.

```
teaching/
├── src/app/        # Next.js App Router: flow pages + /api routes
├── src/components/ # Chat UIs, problem display, scratchpad, Tetris
├── src/lib/        # agents.ts, firebase.ts, mongodb.ts, storage-service.ts
├── src/services/   # AI + session/test/user services
├── public/         # Stimuli: agents.json, questions.json, prompts.json, ...
└── .github/copilot-instructions.md   # detailed architecture notes
```

## Conditions (the 2×2)

Each participant is assigned **deterministically** (a hash of their `userId`) to
one of four lesson routes under `src/app/`:

| Route    | Agents present                          | Cell                |
| -------- | --------------------------------------- | ------------------- |
| `solo`   | none                                    | no tutor, no peers  |
| `single` | Bob (tutor)                             | tutor, no peers     |
| `group`  | Charlie + Alice (peers)                 | no tutor, peers     |
| `multi`  | Bob + Charlie + Alice                   | tutor + peers       |

**Agents** (`public/agents.json`): **Bob** is an accurate, encouraging tutor;
**Charlie** is a confident peer with conceptual errors; **Alice** is a confident
peer with arithmetic errors. Agents are constrained (in `public/prompts.json`) to
single-`$` LaTeX and never acknowledge their own mistakes.

## Flow

terms → intro → pre-survey → pretest → lesson (one route above) → break (Tetris)
→ posttest → final test → completed. Orchestrated by `src/context/FlowContext.tsx`,
which collects all session, test, and survey data and submits it at the end.

## Run locally

```bash
cp .env.example .env.local   # OpenAI key + Firebase config (see below)
npm install
npm run dev                  # http://localhost:3000
```

Required env vars are documented in [`.env.example`](.env.example): an
`OPENAI_API_KEY` (GPT-4o powers the agents), the `NEXT_PUBLIC_FIREBASE_*` client
config, a `FIREBASE_SERVICE_ACCOUNT_KEY` for server-side writes, and an optional
`MONGODB_URI`. Firestore rules are in `firebase-security-rules.txt`; the expected
document shape is in `docs/firebase-schema.json`.

## Key files

| File                                  | Role                                            |
| ------------------------------------- | ----------------------------------------------- |
| `src/context/FlowContext.tsx`         | Experiment progression + data collection         |
| `src/app/{solo,single,group,multi}/`  | The four lesson conditions                        |
| `src/lib/agents.ts`                   | Loads agent configs from `public/agents.json`     |
| `src/app/api/openai/route.ts`         | Server-side GPT-4o calls for agent responses      |
| `src/app/api/firebase-submit/route.ts`| Writes a session to Firestore (Admin SDK)         |
| `public/questions.json` · `test-questions.json` | Math stimuli                          |
| `src/components/*ScenarioChat.tsx`    | Single / multi / group chat UIs                   |

After any change, run `npx tsc --noEmit` to verify types.

## Extending this app with an LLM

Hand **[`../docs/LLM_CONTEXT.md`](../docs/LLM_CONTEXT.md)** (and this app's
[`.github/copilot-instructions.md`](.github/copilot-instructions.md)) to any LLM
or AI coding agent — together they fully explain the architecture and how to make
common changes (new problems, agent personas, conditions, model swaps).
