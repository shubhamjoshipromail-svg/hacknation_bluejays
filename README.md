# The Negotiator

**An AI voice agent that phones auto-glass shops for you, collects itemized windshield quotes, negotiates using only verified competing offers, and recommends the best deal. A human approves every binding decision.**

Built in 24 hours by team Blue Jays at Hack-Nation (MIT) for the ElevenLabs *"The Negotiator"* challenge. It uses ElevenLabs Conversational AI and Twilio for the phone calls, a deterministic TypeScript backend that owns all money math and negotiation policy, and a React dashboard that follows each run live.

---

## Where everything is

| If you're looking for… | Go to |
|---|---|
| **The dashboard (what users see)** | [`frontend/`](frontend/), with pages in [`frontend/src/routes/`](frontend/src/routes/) |
| **The backend API server** | [`src/server.ts`](src/server.ts) |
| **The negotiation "honesty" rules** (no bluffing) | [`src/policy.ts`](src/policy.ts) |
| **What the voice agent is told to say** | [`src/prompts.ts`](src/prompts.ts) |
| **The tools the agent calls mid-conversation** | [`src/tools.ts`](src/tools.ts), [`src/call-intelligence.ts`](src/call-intelligence.ts) |
| **The end-to-end workflow** (intake → calls → negotiation → recommendation) | [`src/workflow-service.ts`](src/workflow-service.ts), [`src/negotiation-service.ts`](src/negotiation-service.ts) |
| **The three simulated shops** we negotiate against | [`config/personas/`](config/personas/) |
| **Named negotiation tactics** (and the forbidden ones) | [`config/negotiation-playbook.yaml`](config/negotiation-playbook.yaml) |
| **Market price estimates** before calling | [`benchmarking/`](benchmarking/) |
| **Automated tests** | [`tests/`](tests/) and [`benchmarking/test/`](benchmarking/test/) |
| **13-scenario evaluation suite** | [`evaluation/`](evaluation/) and the [write-up](docs/testing-and-evaluation.md) |
| **Architecture and design docs** | [`docs/`](docs/) |
| **Hackathon brief and the research behind picking auto glass** | [`research/`](research/) |

### Full layout

```
.
├── frontend/                 React + TanStack Start dashboard (the final product UI)
│   └── src/
│       ├── routes/           One file per page: index (Your Job), calls, compare, negotiation, recommendation
│       ├── components/       Guided intake form, sidebar, shared UI pieces
│       └── hooks/use-runs-data.ts   Polls the backend for the live run
│
├── src/                      Backend (Node + Fastify + Zod)
│   ├── server.ts             HTTP API, ElevenLabs tool endpoints, signed webhook
│   ├── workflow-service.ts   Orchestrates a run automatically after intake
│   ├── negotiation-service.ts  Run state, offers, approvals, recommendation
│   ├── elevenlabs-call-service.ts  Places calls through ElevenLabs + Twilio
│   ├── call-intelligence.ts  Tracks which facts are known/missing during a call
│   ├── tools.ts              The webhook tools the voice agent calls
│   ├── policy.ts             Deterministic money math, red flags, verified leverage, ranking
│   ├── prompts.ts            Voice-agent prompts (intake + negotiation + shop personas)
│   ├── playbook.ts           Loads negotiation tactics and filters what is allowed
│   ├── vin-service.ts        VIN decoding via the official NHTSA vPIC API
│   ├── benchmark-service.ts  Bridge to the benchmarking module
│   ├── provider-search-service.ts  Sandbox "shop discovery" (your own test numbers)
│   ├── store.ts              Atomic JSON persistence (.data/current-run.json)
│   ├── domain.ts             Zod schemas: the data contract for everything
│   ├── config.ts             Demo job spec (2021 VW Tiguan)
│   ├── textloop.ts           Text-only simulation of a full run (no phone needed)
│   └── shared/contracts.ts   Types shared by the backend and the dashboard
│
├── config/                   Negotiation playbook + 3 shop personas (YAML)
├── tests/                    Backend tests (Vitest)
├── evaluation/               Scenario-based evaluation harness + saved reports
├── benchmarking/             Standalone price-benchmark module (source-backed estimates)
├── scripts/                  setup.sh, ElevenLabs agent provisioning, call runner
├── docs/                     Architecture, project documentation, audit, testing write-up
└── research/                 Challenge brief + vertical selection research
```

---

## How it works

1. **Guided intake.** You describe the job once: vehicle (optionally by VIN, decoded through NHTSA so ADAS camera equipment is detected), damage, ZIP and schedule. That spec is frozen and reused on every call, so every shop quotes the same job.
2. **Quote calls.** The voice agent calls each configured shop. It opens with an AI disclosure and collects an itemized, evidence-backed quote covering glass and install, ADAS calibration, mobile fee, moldings, disposal, tax and warranty. Every number is tied to the transcript turn where the shop said it.
3. **Negotiation.** Once at least two comparable quotes reconcile, the agent calls the higher shop back. It may cite a competing offer **only** if a deterministic policy gate (`request_leverage`) approves it, and then only with the exact wording the gate returns. With no verified fact, it can't imply another offer exists.
4. **Recommendation.** Quotes are ranked on price, completeness, scope, schedule and terms, with red flags such as *calibration omitted*, *suspicious lowball* and *total mismatch*. Accepting an offer requires an explicit human `ACCEPT_OFFER` approval.

**Design principle: policy-heavy, model-light.** All money math, red flags, leverage checks and ranking are plain TypeScript. The LLM only handles conversation, so it can't invent a price or a competitor bid.

### The dashboard pages

| Step | Page | What it shows |
|---|---|---|
| 01 | **Your Job** (`/`) | Guided intake form and run status |
| 02 | **Live Calls** (`/calls`) | Each call's status, transcript and extracted facts |
| 03 | **Compare Quotes** (`/compare`) | Side-by-side itemized quotes with red flags |
| 04 | **Negotiation** (`/negotiation`) | Policy decisions (ALLOW/DENY) and revised offers |
| 05 | **Recommendation** (`/recommendation`) | Ranked result and the final approval step |

---

## Running it

Requires **Node.js 20+**.

```bash
npm run setup          # installs backend + dashboard dependencies, creates .env
```

Then, in two terminals:

```bash
npm run server         # backend API on http://localhost:3000
```

```bash
cd frontend
npm run dev            # dashboard on http://localhost:8080
```

Open **http://localhost:8080**. The dashboard and API run **without any API keys**, so you can click through the product and decode VINs right away. Keys are only needed to place real phone calls.

### Try it without a phone

```bash
npm start              # text-only simulation: 3 shops quoted, 1 negotiated, ranked, gate-checked
npm run eval           # 13-scenario evaluation suite (deterministic, no keys needed)
```

### Placing real calls (optional)

1. Copy `.env.example` to `.env` and fill in your ElevenLabs and Twilio keys. Keep `CALL_MODE=SANDBOX`, which only ever dials numbers **you** put in `SANDBOX_PROVIDER_*`.
2. Expose the backend publicly, e.g. `ngrok http 3000`, and set `PUBLIC_BASE_URL`.
3. `npm run provision` creates or updates the ElevenLabs agents and tools.
4. In ElevenLabs, point the post-call webhook to `PUBLIC_BASE_URL/webhooks/elevenlabs`.
5. Submit an intake in the dashboard and answer the calls yourself, playing the shop.

| Variable | Purpose |
|---|---|
| `ELEVENLABS_API_KEY`, `ELEVENLABS_PHONE_NUMBER_ID` | ElevenLabs account and outbound number |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Telephony |
| `PUBLIC_BASE_URL` | Public HTTPS URL of the backend (tunnel) |
| `TOOL_SHARED_SECRET` | Authenticates the agent's tool calls |
| `ELEVENLABS_WEBHOOK_SECRET` | Verifies the signed post-call webhook |
| `CALL_MODE`, `SANDBOX_PROVIDER_*` | Sandbox mode and the test numbers to call |
| `PORT`, `FRONTEND_ORIGIN` | Backend port and allowed dashboard origin |
| `OPENAI_API_KEY` | Optional: plain-language recommendation text in the simulation |

The dashboard reads `VITE_API_URL` (see `frontend/.env.example`) if the backend isn't on `localhost:3000`.

---

## API

The dashboard is just one client. The backend is a plain HTTP API:

| Endpoint | Purpose |
|---|---|
| `POST /api/runs` | Submit intake and start the automatic call workflow |
| `GET /api/negotiations/current` | The full live run (calls, transcripts, offers, red flags, recommendation) |
| `GET /api/vin/:vin` | NHTSA VIN decode with ADAS evidence |
| `POST /api/negotiations/:id/approvals` | Record an explicit human approval |
| `POST /api/negotiations/:id/close` | Close the run (accepting requires `ACCEPT_OFFER`) |
| `POST /api/negotiations/:id/reservation-call` | After you choose, call the shop back to confirm the offer (never books or pays) |
| `POST /tools/:toolName` | Authenticated tool endpoints used by the voice agent |
| `POST /webhooks/elevenlabs` | Signed post-call transcript ingestion |
| `GET /health` | Health check |

The lower-level `/api/negotiations/*` endpoints (documents, offers, recommendation, follow-ups) are listed in [`src/server.ts`](src/server.ts).

---

## Tests

```bash
npm test               # 48 backend + benchmarking tests
npm run typecheck
npm run eval           # scenario evaluation
cd frontend && npm run build
```

The tests cover policy honesty (leverage is denied without a verified fact), money handling in integer cents, VIN normalization, approval enforcement, tool and webhook authentication, red flags, recommendation logic and failure outcomes.

---

## Project status

What works end to end: intake, sandbox calls, itemized evidence-backed quotes, policy-gated negotiation, ranked recommendation, and the explicit approval boundary.

Known limitations, left visible on purpose:
- Document intake accepts pasted text only (no OCR or file upload).
- Voice-interview intake isn't provisioned as a separate agent.
- Call recording URLs aren't kept in the final report.
- A full live three-call run needs valid telephony credentials and a reachable webhook.

---

## Acknowledgements

Built at Hack-Nation × MIT (July 2026) for the ElevenLabs "The Negotiator" challenge. The original challenge brief is in [`research/`](research/).
