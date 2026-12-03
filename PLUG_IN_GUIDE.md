# Plug-in Guide

How to take this project into your company environment and connect it to the real Hakeem agent. Do the parts in order. Each part ends with a check so you know it worked before moving on.

Nothing in this guide needs a code change. Parts 2 to 6 are settings only.

| Part | What you do                        | Needs                     |
| ---- | ---------------------------------- | ------------------------- |
| 1    | Replace the logo                   | The official logo files   |
| 2    | Deploy to App Service in demo mode | Azure DevOps, App Service |
| 3    | Request the app registration       | IT / Entra admin          |
| 4    | Connect the real agent             | Copilot Studio            |
| 5    | Turn on sign-in                    | Part 3 done               |
| 6    | Optional: keep history in Azure    | A storage account         |

---

## Part 1 — Replace the logo

1. Open the folder `src/assets/brand/`.
2. Replace these three files, **keeping the same names**:

   | File                      | Content                                                          |
   | ------------------------- | ---------------------------------------------------------------- |
   | `logo-mark.svg`           | The ح symbol only                                                |
   | `logo-lockup.svg`         | Symbol + HAKEEM + حكيم, dark text (for the light opening screen) |
   | `logo-lockup-on-dark.svg` | Same, white text (for the sign-in screen)                        |

3. Copy `logo-mark.svg` over `public/favicon.svg` (the browser tab icon).
4. Commit.

**Check:** run the site; the new logo appears on the opening screen, in the header, next to each answer and in the browser tab.

If you only have PNG files, see `src/assets/brand/README.md`.

---

## Part 2 — Deploy to App Service in demo mode

Deploying in demo mode first proves the pipeline and hosting work before the agent and sign-in are involved.

New to Azure DevOps? `DEPLOY_GUIDE.md` covers this part in more detail, with explanations and troubleshooting. The steps below are the short version.

### 2.1 Put the code in Azure DevOps

1. In Azure DevOps, open your project, then **Repos**.
2. Create a repository named `hakeem_frontend` and push this project to it, on the `main` branch.

### 2.2 Check the App Service

1. In the Azure portal, open your App Service.
2. **Overview**: confirm **Operating System** is **Linux**.
3. **Settings > Configuration > Stack settings**: set **Stack** to **Node** and **Major version** to **Node 22 LTS** (or newer).
4. **Settings > Configuration > General settings**: set **Always on** to **On**, and **HTTPS Only** to **On**.
5. **Monitoring > Health check**: enable it with path `/api/health`.

If the App Service is Windows, stop here and tell the developer; the pipeline's deploy step needs a small change.

### 2.3 Create the service connection (skip if you already have one)

1. Azure DevOps > **Project settings** > **Service connections** > **New service connection**.
2. Choose **Azure Resource Manager**, then **Workload identity federation (automatic)**.
3. Select your subscription and the resource group that holds the App Service.
4. Give it a name and save. Note the name.

### 2.4 Set the pipeline values

1. Open `azure-pipelines.yml`.
2. Under `variables`, set:

   | Variable                 | Value                                                        |
   | ------------------------ | ------------------------------------------------------------ |
   | `azureServiceConnection` | The service connection name from 2.3                         |
   | `webAppName`             | Your App Service name (the part before `.azurewebsites.net`) |

3. Commit.

### 2.5 Create and run the pipeline

1. Azure DevOps > **Pipelines** > **New pipeline**.
2. **Azure Repos Git** > select `hakeem_frontend` > **Existing Azure Pipelines YAML file** > `/azure-pipelines.yml`.
3. Select **Run**.
4. On the first run, the Deploy stage asks for permission to use the service connection and the environment. Select **Permit**.

**Check:** open `https://<your-app>.azurewebsites.net`. You see the opening screen with a **Demo mode** badge, and the suggested questions return scripted answers. `https://<your-app>.azurewebsites.net/api/health` returns `{"status":"ok"}`.

If the build fails at "Install dependencies", the build agent cannot reach the npm registry. Ask your Azure DevOps admin for an Azure Artifacts feed with npmjs as an upstream source, then add an `.npmrc` file pointing to it.

---

## Part 3 — Request the app registration

Send this to whoever manages Entra ID. Replace `<your-app>` with your App Service name.

> **New app registration**
>
> - Name: `Hakeem Canvas`
> - Supported account types: this organisation only (single tenant)
> - Platform: **Single-page application**
> - Redirect URI: `https://<your-app>.azurewebsites.net/redirect.html`
> - Implicit grant: leave both boxes **off**
>
> **Change to the existing app registration used by the Hakeem agent for sign-in**
>
> - Under **Expose an API**, confirm a scope exists (for example `api://<agent-app-id>/Hakeem.Access`). Create one if not: who can consent = Admins and users, state = Enabled.
> - Under **Expose an API > Authorized client applications**, add the client ID of `Hakeem Canvas` and tick that scope.
>
> **Please send back**
>
> - The **Application (client) ID** of `Hakeem Canvas`
> - The **Directory (tenant) ID**
> - The full scope, in the form `api://<agent-app-id>/<scope-name>`

Notes:

- The redirect URI must match exactly, including `/redirect.html`.
- If you use a custom domain later, add its `/redirect.html` address as a second redirect URI.
- Microsoft's older Copilot Studio page says to turn on implicit grant. This project uses the current sign-in library, which does not need it.

---

## Part 4 — Connect the real agent

### 4.1 Collect values from Copilot Studio

1. Open Hakeem in Copilot Studio.
2. **Channels > Mobile app**: next to **Token Endpoint**, select **Copy**.
3. **Settings > Security > Web channel security**: note whether **Require secured access** is on.
   - If it is **on**: copy **Secret 1**. Treat it like a password.
   - If it is **off**: you do not need the secret.

### 4.2 Enter the settings

1. Azure portal > your App Service > **Settings > Environment variables > App settings**.
2. Add these:

   | Name                        | Value                                      |
   | --------------------------- | ------------------------------------------ |
   | `AGENT_TRANSPORT`           | `directline`                               |
   | `DIRECTLINE_TOKEN_ENDPOINT` | The token endpoint from 4.1                |
   | `DIRECTLINE_SECRET`         | Secret 1, **only if** secured access is on |

3. Select **Apply**. The app restarts.

Recommended: store `DIRECTLINE_SECRET` in Azure Key Vault and use a Key Vault reference as the value, so the secret is not visible in the portal.

**Check:** reload the site. The **Demo mode** badge is gone. Ask a question; Hakeem answers. Until Part 5 is done, Hakeem will show a **Sign-in needed** box with a **Sign in** button before answering; that is expected.

If the site shows "Hakeem could not be reached":

| Where to look                                                      | What it means                                                                                      |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| App Service > **Log stream** shows `Invalid settings:`             | A setting is missing or mistyped; the message names it.                                            |
| Log stream shows `Direct Line refused the request with status 403` | The secret is wrong, or secured access changed in the last two hours and has not taken effect yet. |
| Browser console shows a blocked request                            | Tell the developer which address was blocked.                                                      |

If your agent is in a regional Direct Line service and you use the secret, also set `DIRECTLINE_DOMAIN` (see `.env.example`).

---

## Part 5 — Turn on sign-in

Needs the three values from Part 3.

### 5.1 Set the token exchange URL in Copilot Studio

1. Hakeem > **Settings > Security > Authentication**.
2. In **Token exchange URL (required for SSO)**, paste the full scope (`api://<agent-app-id>/<scope-name>`).
3. **Save**, then **Publish** the agent.

### 5.2 Enter the settings

1. App Service > **Settings > Environment variables > App settings**. Add:

   | Name                         | Value                                |
   | ---------------------------- | ------------------------------------ |
   | `AUTH_ENABLED`               | `true`                               |
   | `ENTRA_TENANT_ID`            | The Directory (tenant) ID            |
   | `ENTRA_CANVAS_CLIENT_ID`     | The client ID of `Hakeem Canvas`     |
   | `ENTRA_TOKEN_EXCHANGE_SCOPE` | The full scope, same value as in 5.1 |

2. Select **Apply**.

**Check:** open the site in a private browser window. You see **Sign in to continue**. After signing in you reach the opening screen, and Hakeem answers **without** showing the Sign-in needed box.

If the Sign-in needed box still appears after signing in:

| Check                                                                                   | Fix                                                              |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `ENTRA_TOKEN_EXCHANGE_SCOPE` and the Token exchange URL in Copilot Studio are identical | Make them match exactly.                                         |
| `Hakeem Canvas` is listed under the agent app's **Authorized client applications**      | Ask IT to add it (Part 3).                                       |
| The agent was published after 5.1                                                       | Publish it.                                                      |
| Browser console shows "asked for a different scope"                                     | The agent's scope differs from the setting; correct the setting. |

If Microsoft shows a `redirect_uri` error, the redirect URI in the app registration does not match `https://<your-app>.azurewebsites.net/redirect.html` exactly.

---

## Part 6 — Optional: keep history in Azure

By default, past conversations are saved in each user's own browser. To keep them per user in Azure instead (so they follow the user across devices):

1. Azure portal > create or choose a **Storage account**. Note its name.
2. App Service > **Settings > Identity > System assigned**: set **Status** to **On** and save.
3. Storage account > **Access control (IAM) > Add role assignment**: role **Storage Table Data Contributor**, assign to **Managed identity** > your App Service.
4. App Service > **Environment variables**. Add:

   | Name                     | Value                                              |
   | ------------------------ | -------------------------------------------------- |
   | `HISTORY_STORE`          | `azure-table`                                      |
   | `HISTORY_TABLE_ENDPOINT` | `https://<storage-account>.table.core.windows.net` |
   | `HISTORY_RETENTION_DAYS` | Number of days to keep conversations (default 90)  |

5. Select **Apply**.

This needs sign-in (Part 5). The table is created automatically on first use. Role assignments can take a few minutes to take effect.

**Check:** have a conversation, then open the site on another device or browser, sign in, and open **History**; the conversation is listed.

To turn history off entirely, set `HISTORY_STORE` to `off`.

---

## Other settings

| Name               | Default | Purpose                                                                          |
| ------------------ | ------- | -------------------------------------------------------------------------------- |
| `DEFAULT_LANGUAGE` | `en`    | Language on first visit: `en` or `ar`.                                           |
| `AGENT_GREETING`   | `false` | `true` makes Hakeem greet the user on page load, which skips the opening screen. |

Arabic: the language toggle changes the interface and tells Hakeem the user's language (`ar-SA`). Whether Hakeem replies in Arabic is decided by the agent's own languages and instructions in Copilot Studio.

## What was not tested against real systems

The project was built outside your tenant. These parts were tested against stand-ins and may need small adjustments on first contact:

| Part                   | How it was tested                                                       | What to watch for                                            |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Direct Line connection | Real client library against a local stand-in service                    | Streaming format and citation format of your agent's replies |
| Sign-in                | Up to the hand-off to Microsoft's sign-in page                          | The return from sign-in and the silent token exchange        |
| Azure Table history    | Against Microsoft's local storage emulator                              | Managed identity permissions                                 |
| Pipeline               | Each step run by hand; the YAML file itself has not run in Azure DevOps | Service connection and App Service names                     |
