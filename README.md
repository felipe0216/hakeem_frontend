# Hakeem Front End

A custom website for the Hakeem Copilot Studio agent: a 3D opening scene, a chat interface with streaming answers, tables, charts and sources, a Scenario Analyst, dashboards and a Methodology page, English and Arabic, sign-in, and saved history.

It runs out of the box against a **mock agent**. Connecting the real agent, sign-in and Azure is done with settings only; see `PLUG_IN_GUIDE.md`.

## Documents

| File                         | What it is                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `DEPLOY_GUIDE.md`            | Beginner-friendly, step-by-step deployment to Azure in demo mode. **Start here.** |
| `PLUG_IN_GUIDE.md`           | Swap the logo, connect the real agent, turn on sign-in and Azure history.         |
| `PROJECT_SPEC.md`            | The master plan: architecture, modules, settings, checklist.                      |
| `DECISION_TRACKER.md`        | Log of decisions and open questions. Overrides the spec where they differ.        |
| `.env.example`               | Every setting, explained.                                                         |
| `src/assets/brand/README.md` | How to replace the logo.                                                          |

## Running it

Needs Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. With no settings it uses the mock agent ("Demo mode").

In demo mode, try asking about _sales_ (table and chart), a _policy_ (sources), _trends_ (long answer), or type _error_.

To change settings locally, copy `.env.example` to `.env` and edit it.

## Commands

| Command             | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`       | Starts the web app (port 5173) and the Node server (port 3001) with live reload. |
| `npm run build`     | Builds the web app and the server into `dist/`.                                  |
| `npm start`         | Runs the built server, which also serves the web app. This is what Azure runs.   |
| `npm run typecheck` | Checks types.                                                                    |
| `npm run lint`      | Checks code rules.                                                               |
| `npm test`          | Runs the tests.                                                                  |
| `npm run format`    | Formats the code.                                                                |

## How it fits together

- The chat talks to one interface, `AgentTransport` (`src/transport/types.ts`). `MockTransport` and `DirectLineTransport` implement it; the `AGENT_TRANSPORT` setting picks one.
- Settings are read by the server at start-up and sent to the browser from `/api/config`, so changing one needs a restart, not a rebuild.
- The logo is read from `src/assets/brand/` only.
- Scenario Analyst runs on illustrative models listed in `src/scenario/model.ts`; adding a model is one entry there. The dashboards run on illustrative data in `src/dashboards/`.
- The Methodology page's wording is in `src/methodology/content.ts` (English and Arabic).
