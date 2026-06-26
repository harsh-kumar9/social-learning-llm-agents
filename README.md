# Social Learning with LLM Agents

Experimental interfaces and supporting code for the two randomized experiments in:

> **Beyond the AI Tutor: Social Learning with LLM Agents**
> Harsh Kumar, Zi Kang (Jace) Mu, Jonathan Vincentius, Ashton Anderson —
> University of Toronto, 2026
> 📄 [arXiv:2604.02677](https://arxiv.org/abs/2604.02677)

Decades of learning-science research suggest that **multi-party** interaction —
peer modeling, co-construction, exposure to diverse perspectives — produces
learning benefits that one-on-one tutoring cannot. This project asks whether the
same holds when the other parties are **LLM agents**: can a *configuration of
multiple* LLMs (a tutor plus peers, or two different models) beat a single LLM
assistant? Two controlled studies test this in a convergent and a divergent
domain.

> [!NOTE]
> **No participant data is shared here.** This repository open-sources the
> *apparatus* — the two web applications and their supporting code — so the
> setup can be reproduced and reused. Bring your own Firebase project and API
> keys to run it.

## The two studies

| App                         | Domain                  | Design                                                                     |
| --------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| [`teaching/`](teaching/)    | SAT-level math problems | 2×2: presence of an LLM **tutor** (Bob) × presence of LLM **peers** (Alice, Charlie) → `solo` / `single` / `group` / `multi` |
| [`cowriting/`](cowriting/)  | Argumentative & creative essays | No AI vs. a **single** LLM vs. **two** LLMs (Claude + ChatGPT) → `solo` / `single` / `group` |

Both are independent **Next.js 15 + React 19 + TypeScript** apps that share a
common shape: a staged experiment flow, server-side LLM API routes, Firebase for
data, MTurk/Prolific identifiers, and a Tetris distractor between phases.

## Repository structure

```
social-learning-llm-agents/
├── teaching/            # Math problem-solving study (Next.js app)
├── cowriting/           # Essay-writing study (Next.js app)
├── docs/
│   └── LLM_CONTEXT.md   # 👈 single-file brief to hand to any LLM/agent
├── LICENSE              # MIT
└── README.md
```

Each app is self-contained — install and run them independently.

## Quick start

```bash
cd teaching                 # or: cowriting
cp .env.example .env.local   # fill in your API keys + Firebase config
npm install
npm run dev                  # http://localhost:3000
```

You'll need an **OpenAI** and/or **Anthropic** API key and a **Firebase**
project (Firestore). See each app's `.env.example` for the full list of
variables, and `firebase-security-rules.txt` for the Firestore rules used.

## Configuration & security

Everything deployment-specific is an environment variable — there are **no
secrets in the code**. Keys are read server-side inside the `src/app/api/*`
routes so they never reach the browser.

> [!IMPORTANT]
> The original studies were deployed as **static exports to GitHub Pages**,
> which required exposing the Claude key to the browser
> (`NEXT_PUBLIC_CLAUDE_API_KEY`). That trade-off is fine for a short
> crowdsourcing run but **insecure for any lasting deployment**. To reuse this
> code, run it as a normal Next.js server so the keys stay server-side, and do
> not set the `NEXT_PUBLIC_*` key variable. Details in each `.env.example`.

## Working with an LLM or AI agent on this code

**[`docs/LLM_CONTEXT.md`](docs/LLM_CONTEXT.md)** is a self-contained brief you
can paste into ChatGPT / Claude — or point a coding agent at — that explains both
apps' architecture, the experiment flows, the data each records, and step-by-step
recipes for common changes (new problems/prompts, new agents, new conditions,
model swaps, changing the datastore). Start there before making changes. The
`teaching/` app also ships a detailed
[`.github/copilot-instructions.md`](teaching/.github/copilot-instructions.md).

## Citation

```bibtex
@misc{kumar2026sociallearning,
  title         = {Beyond the AI Tutor: Social Learning with LLM Agents},
  author        = {Kumar, Harsh and Mu, Zi Kang and Vincentius, Jonathan and
                   Anderson, Ashton},
  year          = {2026},
  eprint        = {2604.02677},
  archivePrefix = {arXiv},
  primaryClass  = {cs.HC}
}
```

## License

Code is released under the [MIT License](LICENSE).
