# Hakeem Front End — Project Spec

Master plan for the project. Changes made after this was agreed are logged in `DECISION_TRACKER.md`, which wins if the two disagree.

## 1. Summary

A custom chat website for **Hakeem**, a Copilot Studio agent. It replaces the default Copilot Studio chat window with a branded, animated interface (3D ribbon scene, English/Arabic toggle).

It is built outside the company network with a **mock agent**, then exported and plugged into the company's Azure and the real agent by filling in configuration values only. No code changes should be needed to plug in.

## 2. Architecture Overview

```
Browser (React app)
  ├─ UI: hero scene, chat, language toggle
  ├─ Agent transport (one interface, two implementations)
  │     ├─ MockTransport        → fake answers, used during development
  │     └─ DirectLineTransport  → real Hakeem agent
  └─ Sign-in (MSAL)             → only active with the real agent

Node server (same App Service)
  ├─ Serves the built React app and the sign-in return page (/redirect.html)
  ├─ GET  /api/config            → non-secret settings read from App Service settings
  ├─ GET  /api/health            → health check
  ├─ POST /api/directline/token  → swaps the Direct Line secret for a short-lived token
  │                                (only used if "Require secured access" is on)
  └─ /api/history                → saved conversations per signed-in user
                                   (only when HISTORY_STORE=azure-table)

Copilot Studio (company tenant)
  └─ Hakeem agent, standard harness, "Authenticate manually" (Entra ID)
```

Key ideas:

- **Transport adapter.** The UI only talks to an `AgentTransport` interface. Switching from mock to the real agent is a setting, not a code change.
- **Runtime config.** Settings are read by the server from App Service settings and sent to the browser at startup. Changing a value needs a restart, not a rebuild.
- **Single sign-on.** The user signs in once on the site. When Hakeem asks for sign-in, the site answers silently with a token (Direct Line token exchange), so no sign-in card appears in the chat.

## 3. Folder Structure

```
hakeem_frontend/
├─ PROJECT_SPEC.md, DECISION_TRACKER.md, README.md, PLUG_IN_GUIDE.md
├─ package.json                # dependencies (Node equivalent of requirements.txt)
├─ .env.example                # every setting, with explanations, no real values
├─ azure-pipelines.yml         # Azure DevOps build + deploy
├─ index.html                  # the app
├─ redirect.html               # sign-in return page
├─ shared/                     # types used by both browser and server
│  ├─ config.ts                # settings the browser may see
│  └─ history.ts               # saved-conversation shapes and limits
├─ server/
│  ├─ index.ts                 # starts the server
│  ├─ app.ts                   # routes, security headers, static hosting
│  ├─ config.ts                # reads and validates settings
│  ├─ auth.ts                  # checks Entra ID tokens
│  ├─ directLineToken.ts       # secret-for-token exchange
│  ├─ rateLimit.ts
│  └─ history/                 # history API, in-memory store, Azure Table store
└─ src/
   ├─ main.tsx, App.tsx, app.css
   ├─ assets/brand/            # LOGO LIVES HERE — replace these files only
   ├─ theme/                   # colour tokens, fonts, global styles
   ├─ components/              # Logo, Header, ErrorBoundary
   ├─ scene/                   # 3D ribbon, particle waves, static fallback
   ├─ chat/                    # screen, message list, composer, tables, cards, state
   ├─ transport/               # AgentTransport, MockTransport, DirectLineTransport
   ├─ auth/                    # sign-in client, sign-in screen, return page script
   ├─ history/                 # history panel and browser/server clients
   ├─ nav/                     # page addresses and navigation tabs
   ├─ analytics/               # shared page frame, tiles, charts, number formatting
   ├─ scenario/                # Scenario Analyst page, model list and interface, illustrative models
   ├─ dashboards/              # the three dashboard pages and their illustrative data
   ├─ methodology/             # Methodology page; all its wording is in content.ts
   ├─ i18n/                    # English and Arabic strings, direction handling
   └─ config/                  # loads /api/config
```

## 4. Dataset

None. During development the mock agent returns scripted answers covering every content type the real agent can send: plain text, streamed text, markdown, a data table (NLP-to-SQL result), citations (RAG result), suggested actions, an error, and a sign-in request.

## 5. Specification

### Functional

| #    | Requirement                                                                                                                                                                                                                                                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1   | Chat with the agent: send a message, see the reply stream in.                                                                                                                                                                                                                                                                                                                               |
| F2   | Show a "thinking" state while the agent works.                                                                                                                                                                                                                                                                                                                                              |
| F3   | Render markdown, tables, citations, suggested actions and adaptive cards.                                                                                                                                                                                                                                                                                                                   |
| F4   | Toggle English / Arabic; Arabic flips the whole layout right-to-left. The choice is remembered and passed to the agent.                                                                                                                                                                                                                                                                     |
| F5   | Start a new conversation; recover cleanly from a dropped connection or expired token.                                                                                                                                                                                                                                                                                                       |
| F6   | Sign in with a company account once; no second prompt inside the chat.                                                                                                                                                                                                                                                                                                                      |
| F7   | Works with the mock agent with zero configuration.                                                                                                                                                                                                                                                                                                                                          |
| F8   | Past conversations are saved; the user can reopen, continue and delete them.                                                                                                                                                                                                                                                                                                                |
| F9   | Navigation: Home, Ask Hakeem, Scenario Analyst (ENOWA Energy model, Oxagon model), Dashboards (Population, Insurance Claims & Recovery, Insurance Premium Budget Forecast), Methodology.                                                                                                                                                                                                    |
| F10  | Scenario Analyst: change model drivers by slider, preset or plain-language question, run the model, and compare results with the base case. Illustrative model until the real one is connected.                                                                                                                                                                                             |
| F11  | Dashboards: three pages mirroring Tableau Server dashboards, with filters, charts and a table view for every chart. No chatbot. Illustrative data until the real dashboards are connected.                                                                                                                                                                                                  |
| F11a | Insurance Premium Budget Forecast: editable assumptions (new awards per year, rate discount), four headline tiles, premium by year split into existing work, new awards and OPEX renewals, plus CAPEX vs OPEX, Policy Register and Methodology tabs. Insurance Claims & Recovery: timing basis and recovery-rate assumption, four tiles, cumulative monthly cash-in, and a Methodology tab. |
| F12  | Methodology: what Hakeem is, how it differs from a general chatbot, how an answer is produced, and which sources are connected, with example questions that open in Ask Hakeem.                                                                                                                                                                                                             |

### Visual

| #   | Requirement                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------- |
| V1  | Opening scene: off-white to navy split, 3D burgundy ribbon, particle wave field reacting to the cursor. |
| V2  | First message transitions the scene into a background behind a frosted-glass chat panel.                |
| V3  | Thinking state speeds up the ribbon and waves and shows the ح mark with a spinning ring.                |
| V4  | Static fallback when WebGL is unavailable or the user prefers reduced motion.                           |
| V5  | Usable from 360px phone width to large desktop.                                                         |

### Brand colours

| Name            | Hex       |
| --------------- | --------- |
| Deep navy       | `#001429` |
| Dark navy       | `#000E23` |
| Burgundy        | `#97002F` |
| Muted burgundy  | `#845371` |
| Slate blue-grey | `#576472` |
| Light grey      | `#CACED2` |
| Warm off-white  | `#F3EEEA` |
| White           | `#FFFFFF` |

## 6. Module Specifications

| Module                          | Responsibility                                                                                                                          | Notes                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `transport/AgentTransport`      | Interface: `connect`, `send`, `onActivity`, `onStatus`, `end`.                                                                          | The only thing the chat UI depends on.                   |
| `transport/MockTransport`       | Scripted replies with realistic delays and streaming.                                                                                   | Default.                                                 |
| `transport/DirectLineTransport` | Real agent over Direct Line (WebSocket). Handles token refresh, reconnect, the `startConversation` event, and the sign-in card.         | Uses `botframework-directlinejs`.                        |
| `auth`                          | Sign-in with MSAL; silently gets a token and answers the agent's sign-in request. Falls back to the visible sign-in card if that fails. | Off in mock mode.                                        |
| `chat`                          | Conversation state, message rendering, composer, thinking state.                                                                        | Markdown is sanitised before display.                    |
| `scene`                         | 3D scene and its transitions; detects WebGL and reduced-motion.                                                                         | three.js via react-three-fiber.                          |
| `i18n`                          | Strings for `en` and `ar`, sets `dir` and `lang` on the page.                                                                           |                                                          |
| `theme`                         | Colour tokens, type scale, fonts (bundled, not loaded from a CDN).                                                                      |                                                          |
| `history`                       | History panel; saves finished conversations to the browser or to the server.                                                            | Reopened conversations start a fresh agent conversation. |
| `server`                        | Static hosting, settings, token exchange, token validation, history API, security headers, rate limits, health check.                   | Express.                                                 |

## 7. Environment & Configuration

All settings live in App Service **Environment variables** in production and in a local `.env` file in development. `.env.example` explains each one. Only `DIRECTLINE_SECRET` is a secret. The server refuses to start, naming the problem, if settings are inconsistent.

| Setting                      | Purpose                                            | Default         |
| ---------------------------- | -------------------------------------------------- | --------------- |
| `AGENT_TRANSPORT`            | `mock` or `directline`                             | `mock`          |
| `DIRECTLINE_TOKEN_ENDPOINT`  | Copilot Studio token endpoint                      | empty           |
| `DIRECTLINE_SECRET`          | **Secret.** Only if "Require secured access" is on | empty           |
| `DIRECTLINE_DOMAIN`          | Direct Line address used with the secret           | global service  |
| `AGENT_GREETING`             | Agent greets on page load                          | `false`         |
| `AUTH_ENABLED`               | Turns sign-in on                                   | `false`         |
| `ENTRA_TENANT_ID`            | Company tenant ID                                  | empty           |
| `ENTRA_CANVAS_CLIENT_ID`     | Client ID of the "Hakeem Canvas" app registration  | empty           |
| `ENTRA_TOKEN_EXCHANGE_SCOPE` | `api://<agent-app-id>/<scope>`                     | empty           |
| `DEFAULT_LANGUAGE`           | `en` or `ar`                                       | `en`            |
| `HISTORY_STORE`              | `off`, `browser` or `azure-table`                  | `browser`       |
| `HISTORY_RETENTION_DAYS`     | Days to keep conversations                         | `90`            |
| `HISTORY_TABLE_ENDPOINT`     | Table Storage address (azure-table only)           | empty           |
| `HISTORY_TABLE_NAME`         | Table name (azure-table only)                      | `hakeemhistory` |

Runtime: Node.js 22 or newer on Azure App Service (Linux), deployed as a zip from Azure DevOps. No containers. Start command: `node dist/server/index.js`.

## 8. Known Constraints & Limitations

- Built without access to the real agent or the company tenant. The Direct Line and sign-in code is written against Microsoft's documentation and tested against a mock, so first contact with the real agent may need small fixes.
- The logo is redrawn from a photograph. It is an approximation until the official file replaces it.
- The Arabic toggle changes the interface. Whether the agent answers in Arabic depends on the agent's own configuration.
- Docker is not available. Everything deploys as plain files.
- The company network may block CDNs, so fonts and libraries are bundled into the build.
- The Direct Line secret must never be committed or sent to the browser.
- A reopened saved conversation starts a fresh conversation with the agent, so the agent does not remember the earlier messages.
- Rate limits are counted per App Service instance, not across instances.

## 9. Assumptions

| #   | Assumption                                                                                                       | If wrong                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| A1  | The company network can reach the npm registry (directly or through an internal mirror) to install dependencies. | Ship a pre-built zip instead.                              |
| A2  | App Service runs Linux with a built-in Node runtime.                                                             | Windows needs a small `web.config`; pipeline task changes. |
| A3  | Hakeem's manual authentication uses "Microsoft Entra ID V2" and an app registration already exists for it.       | Sign-in steps change.                                      |
| A4  | Users are internal employees on modern Edge or Chrome.                                                           | Wider browser testing needed.                              |
| A5  | Superseded by D11: chat history is stored.                                                                       | —                                                          |

## 10. Out of Scope

- Changes to the Hakeem agent, its Power Automate flows, or its child agents.
- File upload, voice input, live-agent handoff.
- Usage analytics.
- Creating Azure resources (they already exist).

## 11. Evaluation

| Check                  | How                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| Works with zero setup  | `npm install && npm run dev` shows a working chat against the mock.                             |
| Plug-in is config-only | Switching to the real agent touches settings only.                                              |
| Logo swap is file-only | Replacing files in `src/assets/brand/` updates every place the logo appears.                    |
| Content types          | Each mock scenario renders correctly in English and Arabic.                                     |
| Resilience             | Token expiry, network drop and agent error each show a clear message and recover.               |
| Fallback               | With WebGL off or reduced motion on, the static version loads.                                  |
| Security               | No secret in the repo or the browser bundle; markdown from the agent cannot run scripts.        |
| Quality                | Type check, lint, unit tests, dependency audit and a production build all pass in the pipeline. |

## 12. Checklist (build order)

- [x] 0. Planning documents
- [x] 1. Project scaffold
- [x] 2. Brand foundation: colour tokens, fonts, redrawn logo
- [x] 3. 3D opening scene and static fallback
- [x] 4. Chat interface on the mock agent
- [x] 5. English / Arabic toggle with right-to-left layout
- [x] 6. Direct Line transport and token endpoint
- [x] 7. Sign-in and silent token exchange
- [x] 8. Azure DevOps pipeline
- [x] 9. Hardening and `PLUG_IN_GUIDE.md`
- [x] 10. Saved chat history

- [x] 11. Navigation, Scenario Analyst and Population Dashboard (illustrative data)
- [x] 12. Drop-down navigation, two scenario models, three dashboards, Methodology page
- [x] 13. Insurance dashboards rebuilt to match the real dashboards' layout (assumptions, tiles, tabs)

Remaining work happens in the company environment and is described in `PLUG_IN_GUIDE.md`.
