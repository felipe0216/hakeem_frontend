# Hakeem Front End

A custom chat website for the Hakeem Copilot Studio agent.

**Status:** scaffold in place; see the checklist in `PROJECT_SPEC.md`.

## Documents

| File | What it is |
|---|---|
| `PROJECT_SPEC.md` | The master plan: architecture, modules, settings, checklist. |
| `DECISION_TRACKER.md` | Log of decisions and open questions. Overrides the spec where they differ. |
| `PLUG_IN_GUIDE.md` | Steps to swap the logo, connect the real agent and deploy to Azure. Written at the end of the build. |

## Running it

Needs Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. With no settings it uses the mock agent.

To change settings locally, copy `.env.example` to `.env` and edit it. Every setting is explained in that file.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the web app (port 5173) and the Node server (port 3001) with live reload. |
| `npm run build` | Builds the web app and the server into `dist/`. |
| `npm start` | Runs the built server, which also serves the web app. This is what Azure runs. |
| `npm run typecheck` | Checks types. |
| `npm run lint` | Checks code style. |
| `npm test` | Runs the tests. |
