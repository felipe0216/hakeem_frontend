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
| D14 | 2026-11-21 | Sign-in uses the current Microsoft library (MSAL Browser v5) with a dedicated return page, `/redirect.html`. The app registration's redirect URI must be `https://<app>/redirect.html`, and implicit grant stays off. | v5 requires a return page for every sign-in flow; it uses the authorization code flow, so implicit grant is not needed. | The older sample in the Copilot Studio docs (implicit grant, redirect to the home page). |
| D15 | 2026-11-21 | The app only requests a token for the scope in `ENTRA_TOKEN_EXCHANGE_SCOPE`. If the agent asks for a different one, the visible sign-in prompt is shown instead. | The app cannot be talked into fetching a token for another resource. | Requesting whatever scope the agent names (what Microsoft's sample does). |
| D16 | 2026-11-21 | With a Direct Line secret, the server issues tokens bound to a user ID; with sign-in on, the request must carry a valid Entra ID token and the ID is the user's directory ID. | Stops user-ID spoofing and anonymous token minting. | Unbound tokens. |
| D17 | 2026-11-21 | Direct Line tokens are only sent to Microsoft Direct Line hosts over HTTPS. | A wrong or malicious address cannot receive a token. | Trusting any address returned by a settings call. |
| D18 | 2026-11-21 | Chat history: saved in the browser by default (`HISTORY_STORE=browser`); optional per-user storage in Azure Table Storage (`azure-table`) using the App Service's managed identity. Retention default 90 days, 100 conversations per user. Closes Q5. | Browser mode needs no setup; Table Storage is cheap, exists in any storage account and needs no keys. | Cosmos DB (more setup and cost for this volume); storing keys in settings. |
| D19 | 2026-11-21 | Reopening a saved conversation shows the old messages and starts a fresh agent conversation; a notice says the agent does not remember the earlier messages. | A Direct Line conversation cannot be reliably resumed after its token expires, and the agent's own memory of it expires too. | Pretending the conversation resumes. |
| D20 | 2026-11-21 | The agent's greeting is off by default (`AGENT_GREETING=false`). | A greeting on load would skip the opening screen. | Always sending the start event. |
| D21 | 2026-11-21 | The thinking indicator animates around the logo image; it does not redraw the logo as a stroke. Changes V3 in the spec. | Keeps the logo a drop-in file; a stroke animation would need the logo's paths in code. | Stroke animation. |
| D22 | 2026-11-21 | Only the server's own packages ship to App Service: express, helmet, zod, jose, compression and the Azure storage clients; everything else is build-only. A transitive `uuid` advisory is closed with an npm override. | Small deployment package (about 15 MB) and a clean `npm audit`. | Shipping all dependencies. |
| D23 | 2026-11-21 | Item 10 (history) was built before item 9 (hardening and guide). | The guide and hardening needed to cover history. | Original order. |

## Open questions

| # | Question | Needed by |
|---|---|---|
| Q1 | Can Azure DevOps build agents reach the npm registry (directly or through Azure Artifacts)? Assumed yes. | Plug-in, Part 2 |
| Q2 | App Service is believed to be Linux; confirm in the Azure portal (App Service > Overview > Operating System). | Plug-in, Part 2 |
| Q3 | Is "Require secured access" on for Hakeem's web channel? Both cases are supported; it decides whether `DIRECTLINE_SECRET` is needed. | Plug-in, Part 4 |
| Q4 | Export is by GitHub push. Waiting for the Claude GitHub App to be installed on the repository. | Before the session ends |
| Q5 | Closed by D18. Confirm 90 days retention suits your data policy. | Before go-live |
| Q6 | Does browser-stored history meet company policy on shared computers, or should `HISTORY_STORE` be `azure-table` or `off`? | Before go-live |
