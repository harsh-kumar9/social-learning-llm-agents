# cowriting-llm-agent — essay-writing study

The divergent-thinking study from *Beyond the AI Tutor: Social Learning with LLM
Agents* ([arXiv:2604.02677](https://arxiv.org/abs/2604.02677)). Participants
write **argumentative** and **creative** essays while chatting with zero, one, or
two LLM assistants. The study examines whether two *different* models (Claude +
ChatGPT) preserve idea diversity that a single model tends to homogenize.

```
cowriting/
├── src/app/        # Next.js App Router: solo/single/group pages + /api routes
├── src/components/ # Chatbox, Scratchboard, Tetris, Sidebar, ...
├── src/services/   # AI.ts + ClaudeProvider / OpenAIProvider, firebase
├── src/data/       # Essay prompts: argumentative.tsx, creative.tsx
└── public/         # Avatars + question stimuli
```

## Conditions

Route folders under `src/app/`:

| Route    | AI assistance while writing                          |
| -------- | ---------------------------------------------------- |
| `solo`   | None (control)                                       |
| `single` | One LLM assistant (Claude *or* ChatGPT)              |
| `group`  | Two LLM assistants (Claude *and* ChatGPT) together   |

## AI layer

`src/services/AI.ts` defines a catalog of models (`AI_MODELS`) and a provider
abstraction. `providers/ClaudeProvider.ts` and `providers/OpenAIProvider.ts` each
POST to a server route (`/api/claude`, `/api/openai`) that holds the API key and
forwards the request — so keys stay server-side. Session data is written to the
Firestore `writing_data` collection via `/api/submit-data` (Firebase Admin SDK).

State (essays per condition, survey answers, MTurk ids) lives in
`src/context/FlowContext.tsx`.

## Run locally

```bash
cp .env.example .env.local   # Claude + OpenAI keys, Firebase config (see below)
npm install
npm run dev                  # http://localhost:3000
```

Env vars are documented in [`.env.example`](.env.example): `CLAUDE_API_KEY` /
`ANTHROPIC_API_KEY`, `GPT_API_KEY`, the `NEXT_PUBLIC_FIREBASE_*` client config,
and the Firebase Admin credentials for writes. Firestore rules are in
`firebase-security-rules.txt`.

> **Security note:** the original study was deployed as a static GitHub Pages
> export, which exposed the Claude key to the browser via
> `NEXT_PUBLIC_CLAUDE_API_KEY`. For any lasting deployment, run a normal Next.js
> server and keep keys server-side (do not set that variable).

## Key files

| File                                   | Role                                          |
| -------------------------------------- | --------------------------------------------- |
| `src/context/FlowContext.tsx`          | Experiment state + data collection             |
| `src/app/{solo,single,group}/`         | The three conditions                           |
| `src/services/AI.ts`                   | Model catalog + provider selection             |
| `src/services/providers/*Provider.ts`  | Claude / OpenAI client wrappers                |
| `src/app/api/{claude,openai}/route.ts` | Server-side LLM proxies (keys stay here)        |
| `src/app/api/submit-data/route.ts`     | Writes a session to Firestore                  |
| `src/data/{argumentative,creative}.tsx`| Essay prompts                                  |
| `extract.js` · `extractAnnotate.js`    | Firestore → CSV export utilities (bring creds)  |

After any change, run `npx tsc --noEmit` to verify types.

## Extending this app with an LLM

Hand **[`../docs/LLM_CONTEXT.md`](../docs/LLM_CONTEXT.md)** to any LLM or AI
coding agent: it's a complete explanation of the architecture and how to make
common changes (new prompts, conditions, models, datastore).
