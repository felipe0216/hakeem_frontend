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
  ├─ Serves the built React app
  ├─ GET /api/config            → non-secret settings read from App Service settings
  └─ GET /api/directline/token  → swaps the Direct Line secret for a short-lived token
                                  (only used if "Require secured access" is on)

Copilot Studio (company tenant)
  └─ Hakeem agent, standard harness, "Authenticate manually" (Entra ID)
```

Key ideas:

- **Transport adapter.** The UI only talks to an `AgentTransport` interface. Switching from mock to the real agent is a setting, not a code change.
- **Runtime config.** Settings are read by the server from App Service settings and sent to the browser at startup. Changing a value needs a restart, not a rebuild.
- **Single sign-on.** The user signs in once on the site. When Hakeem asks for sign-in, the site answers silently with a token (Direct Line token exchange), so no sign-in card appears in the chat.

## 3. Folder Structure (target)

```
hakeem_frontend/
├─ PROJECT_SPEC.md
├─ DECISION_TRACKER.md
├─ README.md
├─ PLUG_IN_GUIDE.md            # step-by-step: logo, agent, Azure (written in item 9)
├─ package.json                # dependencies (Node equivalent of requirements.txt)
├─ .env.example                # every setting, with explanations, no real values
├─ azure-pipelines.yml         # Azure DevOps build + deploy
├─ shared/
│  └─ config.ts                # shape of the settings the browser may see
├─ server/
│  ├─ index.ts                 # starts the server
│  ├─ app.ts                   # static hosting, /api/config, /api/health, /api/directline/token
│  └─ config.ts                # reads and validates settings
└─ src/
   ├─ main.tsx, App.tsx
   ├─ assets/brand/            # LOGO LIVES HERE — replace these files only
   │  ├─ logo-mark.svg         # the ح symbol
   │  ├─ logo-full-en.svg, logo-full-ar.svg, logo-full-bilingual.svg
   │  └─ README.md             # how to swap in the official logo
   ├─ theme/                   # colour tokens, fonts, global styles
   ├─ scene/                   # 3D ribbon, particle waves, static fallback
   ├─ chat/                    # message list, composer, thinking state, cards, tables
   ├─ transport/               # AgentTransport, MockTransport, DirectLineTransport
   ├─ auth/                    # MSAL setup, token exchange
   ├─ i18n/                    # en.json, ar.json, direction handling
   └─ config/                  # loads /api/config
```

## 4. Dataset

None. During development the mock agent returns scripted answers covering every content type the real agent can send: plain text, streamed text, markdown, a data table (NLP-to-SQL result), citations (RAG result), suggested actions, an error, and a sign-in request.

## 5. Specification

### Functional

| # | Requirement |
|---|---|
| F1 | Chat with the agent: send a message, see the reply stream in. |
| F2 | Show a "thinking" state while the agent works. |
| F3 | Render markdown, tables, citations, suggested actions and adaptive cards. |
| F4 | Toggle English / Arabic; Arabic flips the whole layout right-to-left. The choice is remembered and passed to the agent. |
| F5 | Start a new conversation; recover cleanly from a dropped connection or expired token. |
| F6 | Sign in with a company account once; no second prompt inside the chat. |
| F7 | Works with the mock agent with zero configuration. |

### Visual

| # | Requirement |
|---|---|
| V1 | Opening scene: off-white to navy split, 3D burgundy ribbon, particle wave field reacting to the cursor. |
| V2 | First message transitions the scene into a background behind a frosted-glass chat panel. |
| V3 | Thinking state animates the wave field and redraws the ح mark. |
| V4 | Static fallback when WebGL is unavailable or the user prefers reduced motion. |
| V5 | Usable from 360px phone width to large desktop. |

### Brand colours

| Name | Hex |
|---|---|
| Deep navy | `#001429` |
| Dark navy | `#000E23` |
| Burgundy | `#97002F` |
| Muted burgundy | `#845371` |
| Slate blue-grey | `#576472` |
| Light grey | `#CACED2` |
| Warm off-white | `#F3EEEA` |
| White | `#FFFFFF` |

## 6. Module Specifications

| Module | Responsibility | Notes |
|---|---|---|
| `transport/AgentTransport` | Interface: `connect`, `send`, `onActivity`, `onStatus`, `end`. | The only thing the chat UI depends on. |
| `transport/MockTransport` | Scripted replies with realistic delays and streaming. | Default. |
| `transport/DirectLineTransport` | Real agent over Direct Line (WebSocket). Handles token refresh, reconnect, the `startConversation` event, and the sign-in card. | Uses `botframework-directlinejs`. |
| `auth` | Sign-in with MSAL; silently gets a token and answers the agent's sign-in request. Falls back to the visible sign-in card if that fails. | Off in mock mode. |
| `chat` | Conversation state, message rendering, composer, thinking state. | Markdown is sanitised before display. |
| `scene` | 3D scene and its transitions; detects WebGL and reduced-motion. | three.js via react-three-fiber. |
| `i18n` | Strings for `en` and `ar`, sets `dir` and `lang` on the page. | |
| `theme` | Colour tokens, type scale, fonts (bundled, not loaded from a CDN). | |
| `server` | Static hosting, `/api/config`, `/api/directline/token`, security headers, health check. | Express. |

## 7. Environment & Configuration

All settings live in App Service **Environment variables** in production and in a local `.env` file in development. Only one of them is a secret.

| Setting | Secret? | Purpose | Default |
|---|---|---|---|
| `AGENT_TRANSPORT` | No | `mock` or `directline` | `mock` |
| `DIRECTLINE_TOKEN_ENDPOINT` | No | Copilot Studio token endpoint (Channels > Mobile app) | empty |
| `DIRECTLINE_SECRET` | **Yes** | Only if "Require secured access" is on | empty |
| `AUTH_ENABLED` | No | Turns sign-in on | `false` |
| `ENTRA_TENANT_ID` | No | Company tenant ID | empty |
| `ENTRA_CANVAS_CLIENT_ID` | No | Client ID of the new "canvas" app registration | empty |
| `ENTRA_TOKEN_EXCHANGE_SCOPE` | No | `api://<auth-app-id>/<scope>` | empty |
| `DEFAULT_LANGUAGE` | No | `en` or `ar` | `en` |

Runtime: Node.js LTS on Azure App Service (Linux), deployed as a zip from Azure DevOps. No containers.

## 8. Known Constraints & Limitations

- Built without access to the real agent or the company tenant. The Direct Line and sign-in code is written against Microsoft's documentation and tested against a mock, so first contact with the real agent may need small fixes.
- The logo is redrawn from a photograph. It is an approximation until the official file replaces it.
- The Arabic toggle changes the interface. Whether the agent answers in Arabic depends on the agent's own configuration.
- Docker is not available. Everything deploys as plain files.
- The company network may block CDNs, so fonts and libraries are bundled into the build.
- The Direct Line secret must never be committed or sent to the browser.

## 9. Assumptions

| # | Assumption | If wrong |
|---|---|---|
| A1 | The company network can reach the npm registry (directly or through an internal mirror) to install dependencies. | Ship a pre-built zip instead. |
| A2 | App Service runs Linux with a built-in Node runtime. | Windows needs a small `web.config`; pipeline task changes. |
| A3 | Hakeem's manual authentication uses "Microsoft Entra ID V2" and an app registration already exists for it. | Sign-in steps change. |
| A4 | Users are internal employees on modern Edge or Chrome. | Wider browser testing needed. |
| A5 | No chat history needs to be stored by this site. | Needs a database and a privacy review. |

## 10. Out of Scope

- Changes to the Hakeem agent, its Power Automate flows, or its child agents.
- Saved conversation history across sessions.
- File upload, voice input, live-agent handoff.
- Usage analytics.
- Creating Azure resources (they already exist).

## 11. Evaluation

| Check | How |
|---|---|
| Works with zero setup | `npm install && npm run dev` shows a working chat against the mock. |
| Plug-in is config-only | Switching to the real agent touches settings only. |
| Logo swap is file-only | Replacing files in `src/assets/brand/` updates every place the logo appears. |
| Content types | Each mock scenario renders correctly in English and Arabic. |
| Resilience | Token expiry, network drop and agent error each show a clear message and recover. |
| Fallback | With WebGL off or reduced motion on, the static version loads. |
| Security | No secret in the repo or the browser bundle; markdown from the agent cannot run scripts. |
| Quality | Type check, lint, unit tests and a production build all pass in the pipeline. |

## 12. Checklist (build order)

- [x] 0. Planning documents
- [x] 1. Project scaffold: Vite + React + TypeScript, Node server, config loading, lint and tests
- [ ] 2. Brand foundation: colour tokens, fonts, redrawn logo
- [ ] 3. 3D opening scene and static fallback
- [ ] 4. Chat interface on the mock agent
- [ ] 5. English / Arabic toggle with right-to-left layout
- [ ] 6. Direct Line transport and token endpoint
- [ ] 7. Sign-in and silent token exchange
- [ ] 8. Azure DevOps pipeline and App Service settings
- [ ] 9. Hardening and `PLUG_IN_GUIDE.md`
- [ ] 10. Saved chat history (added later, see D11 in `DECISION_TRACKER.md`)
