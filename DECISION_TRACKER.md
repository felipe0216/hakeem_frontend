# Decision Tracker

Running log of decisions and changes. Newest entries at the bottom. If an entry here conflicts with `PROJECT_SPEC.md`, this file wins.

| # | Date | Decision | Why | Alternatives rejected |
|---|---|---|---|---|
| D1 | 2026-11-21 | Build with React + TypeScript (Vite) and a small Node server, hosted as one Azure App Service. | Full control over visuals; Microsoft's Copilot Studio client libraries are JavaScript-first; deploys as plain files, no Docker. | Streamlit (cannot do the visuals), Power Apps (styling locked down), default iframe embed (colours and avatars only). |
| D2 | 2026-11-21 | Connect to Hakeem over Direct Line. | It is the documented route for a custom website when the agent uses "Authenticate manually". | Microsoft 365 Agents SDK client: needs a Power Platform API permission and the docs do not describe avoiding the in-chat sign-in card with manual authentication. |
| D3 | 2026-11-21 | Sign-in uses Entra single sign-on with token exchange: one new "canvas" app registration, plus the canvas app authorised on the existing authentication app's scope, plus the Token exchange URL set in Copilot Studio. | Users sign in once; no sign-in card in the chat. Follows Microsoft's SSO sample. | Letting the agent show its own sign-in card every conversation. |
| D4 | 2026-11-21 | The UI talks to an `AgentTransport` interface with a mock and a Direct Line implementation. | The project is built without access to the real agent, and must plug in later without code changes. | Coding directly against Direct Line. |
| D5 | 2026-11-21 | Settings are read at runtime from App Service settings through `/api/config`. | Changing a value needs a restart, not a rebuild and redeploy. | Vite build-time variables. |
| D6 | 2026-11-21 | The logo is redrawn as SVG from a photo and kept in `src/assets/brand/` only. | No clean logo file is available; one folder makes the official file a drop-in replacement. | Using the photos directly (too low quality). |
| D7 | 2026-11-21 | English / Arabic toggle with full right-to-left layout is in the first version. | Requested; matches the bilingual logo. | Adding it later (retrofitting right-to-left is expensive). |
| D8 | 2026-11-21 | Fonts and libraries are bundled; nothing loads from a CDN at runtime. | Company networks often block CDNs. | Google Fonts and CDN scripts. |
| D9 | 2026-11-21 | `package.json` replaces `requirements.txt`. | This is a Node project; `requirements.txt` is a Python convention. | Keeping an empty `requirements.txt`. |
| D10 | 2026-11-21 | Packages are installed by the Azure DevOps pipeline, not on a work laptop. The pipeline builds and deploys a ready-to-run zip. | Local installs at work are uncertain; Azure DevOps is available. | Relying on local `npm install` at work. |
| D11 | 2026-11-21 | Saved chat history is now in scope as the final item (10). It overrides assumption A5 and the "Out of Scope" line in the spec. | Requested, but it needs a database, per-user identity from sign-in and a data-retention decision, so it comes after sign-in works. | Building it first (blocks everything on sign-in). |
| D12 | 2026-11-21 | Toolchain: Node 22+, React 19, Vite 8, TypeScript 7, Express 5, Vitest, ESLint. Exact versions are locked in `package-lock.json`. | Current stable releases; the lock file makes the pipeline build identical to this one. | |
| D13 | 2026-11-21 | The server refuses to start when settings are inconsistent, and lists every problem. | A wrong setting is found at deploy time in the App Service log, not by a user. | Starting anyway and failing in the browser. |

## Open questions

| # | Question | Needed by |
|---|---|---|
| Q1 | Can Azure DevOps build agents reach the npm registry (directly or through Azure Artifacts)? Assumed yes. | Item 8 |
| Q2 | App Service is believed to be Linux; confirm in the Azure portal (App Service > Overview > Operating System). | Item 8 |
| Q3 | Is "Require secured access" on for Hakeem's web channel? | Item 6 |
| Q4 | Export is by GitHub push. Waiting for the Claude GitHub App to be installed on the repository. | Before the session ends |
| Q5 | Chat history: where to store it (for example Azure Cosmos DB or Table Storage) and how long to keep it. | Item 10 |
