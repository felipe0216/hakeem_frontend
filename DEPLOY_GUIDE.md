# How to Deploy Hakeem

A beginner-friendly, step-by-step guide to getting the Hakeem website running on Azure.

At the end you will have the site live at `https://<your-app>.azurewebsites.net` in **demo mode** (scripted answers). Connecting the real Hakeem agent and sign-in comes afterwards and is covered in `PLUG_IN_GUIDE.md`, Parts 3 to 6.

**Time needed:** about 45 minutes the first time.

Menu names in Azure change now and then. If a label is slightly different from what is written here, look for the closest match.

---

## The big picture

There are three pieces, and you connect them in a line:

```
Code repository  ──►  Pipeline  ──►  App Service
(Azure DevOps)        (Azure DevOps)   (Azure)
holds the files       builds and       runs the website
                      tests them
```

| Word                      | What it means                                                                                                              |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Repository** ("repo")   | A folder of project files with a full history of changes.                                                                  |
| **Commit**                | Saving a change into the repository.                                                                                       |
| **Pipeline**              | An automatic recipe that builds the project, tests it and sends it to Azure. The recipe is the file `azure-pipelines.yml`. |
| **App Service**           | The Azure service that runs the website.                                                                                   |
| **Service connection**    | The permission slip that lets Azure DevOps deploy into your Azure subscription.                                            |
| **Environment variables** | Settings stored on the App Service, such as which agent to talk to.                                                        |

You do not need to install anything on your computer. Everything is done in a web browser.

---

## Before you start

Have these ready:

| #   | You need                                               | How to check                                                                             |
| --- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 1   | Access to your **Azure DevOps** project                | You can open `https://dev.azure.com/<your-organisation>` and see the project.            |
| 2   | Access to the **App Service** in the Azure portal      | You can open `https://portal.azure.com`, search for the App Service by name and open it. |
| 3   | The App Service **name**                               | It is the first part of its address: `<name>.azurewebsites.net`.                         |
| 4   | Permission to create pipelines and service connections | If a step below says you lack permission, ask your Azure DevOps administrator.           |
| 5   | The project code                                       | In GitHub at `felipe0216/hakeem_frontend`, or the zip file.                              |

Write the App Service name down. You will type it in Step 4.

---

## Step 1 — Put the code into Azure DevOps

You are copying the project from GitHub into your company's Azure DevOps.

1. Open Azure DevOps and select your project.
2. In the left menu, select **Repos**.
3. At the top of the page, select the repository name (a dropdown), then **Import repository**.
4. Fill in:

   | Field           | Value                                               |
   | --------------- | --------------------------------------------------- |
   | Repository type | Git                                                 |
   | Clone URL       | `https://github.com/felipe0216/hakeem_frontend.git` |
   | Name            | `hakeem_frontend`                                   |

5. If the GitHub repository is private, tick **Requires Authentication** and enter your GitHub username and a GitHub personal access token as the password.

   To create a token: GitHub > your profile picture > **Settings** > **Developer settings** > **Personal access tokens** > **Fine-grained tokens** > **Generate new token**. Give it read access to **Contents** for this one repository. Delete the token when the import is done.

6. Select **Import** and wait a minute.

**Check:** under **Repos > Files** you see folders named `src`, `server` and `shared`, and a file named `azure-pipelines.yml`.

> **If your company blocks GitHub:** ask a colleague with Git installed to push the zip's contents into a new, empty Azure DevOps repository named `hakeem_frontend`, on a branch named `main`.

---

## Step 2 — Check the App Service

The site needs a Linux App Service that runs Node.js.

1. Open the Azure portal and open your App Service.
2. On the **Overview** page, find **Operating System**. It must say **Linux**.

   > If it says **Windows**, stop. The deploy step needs a small change; ask the developer before continuing.

3. In the left menu, open **Settings > Configuration**, then the **Stack settings** tab (in some portals this is under **General settings**).
4. Set:

   | Setting       | Value                  |
   | ------------- | ---------------------- |
   | Stack         | Node                   |
   | Major version | Node 22 LTS (or newer) |

5. On the **General settings** tab, set:

   | Setting    | Value                               |
   | ---------- | ----------------------------------- |
   | HTTPS Only | On                                  |
   | Always on  | On (if your pricing tier offers it) |

6. Select **Save** at the top, and confirm the restart.
7. In the left menu, open **Monitoring > Health check**. Turn it on, enter the path `/api/health`, and save.

**Check:** the Overview page shows Operating System **Linux**, and the stack shows **Node**.

---

## Step 3 — Create the service connection

This gives Azure DevOps permission to deploy to your App Service. If your team already has one for this subscription, note its name and skip to Step 4.

1. In Azure DevOps, select **Project settings** (bottom-left corner).
2. Under **Pipelines**, select **Service connections**.
3. Select **New service connection** (or **Create service connection**).
4. Choose **Azure Resource Manager**, then **Next**.
5. Choose **Workload identity federation (automatic)**. This is the recommended option and needs no passwords.
6. Fill in:

   | Field                   | Value                                          |
   | ----------------------- | ---------------------------------------------- |
   | Scope level             | Subscription                                   |
   | Subscription            | The subscription that holds your App Service   |
   | Resource group          | The resource group that holds your App Service |
   | Service connection name | `hakeem-azure` (or any name you like)          |

7. Leave **Grant access permission to all pipelines** unticked, and select **Save**.

**Check:** `hakeem-azure` appears in the list of service connections.

> **If you get a permission error:** creating this needs rights in both Azure DevOps and Azure. Ask your administrator to create it and tell you its name.

---

## Step 4 — Tell the pipeline where to deploy

The pipeline file has two placeholder values. You replace them with your own.

1. In Azure DevOps, go to **Repos > Files** and open `azure-pipelines.yml`.
2. Select **Edit** (top right).
3. Find these two lines near the top:

   ```yaml
   azureServiceConnection: 'CHANGE-ME-service-connection'
   webAppName: 'CHANGE-ME-app-service-name'
   ```

4. Replace the text inside the quotes:

   | Line                     | New value                                     | Example          |
   | ------------------------ | --------------------------------------------- | ---------------- |
   | `azureServiceConnection` | The service connection name from Step 3       | `'hakeem-azure'` |
   | `webAppName`             | Your App Service name from "Before you start" | `'hakeem-prod'`  |

   Keep the quotes and the spaces at the start of each line exactly as they are. This file is sensitive to spacing.

5. Select **Commit**, then **Commit** again in the box that opens.

**Check:** the file no longer contains the words `CHANGE-ME`.

> **If Commit is refused because the branch is protected:** choose "Create a new branch" in the commit box, tick "Create a pull request", and have a colleague approve it.

---

## Step 5 — Create the pipeline

1. In the left menu, select **Pipelines**, then **New pipeline** (or **Create Pipeline**).
2. **Where is your code?** Select **Azure Repos Git**.
3. **Select a repository:** select `hakeem_frontend`.
4. **Configure your pipeline:** select **Existing Azure Pipelines YAML file**.
5. In the panel that opens, set **Branch** to `main` and **Path** to `/azure-pipelines.yml`, then **Continue**.
6. You now see the file's contents. Select **Run**.

---

## Step 6 — Watch it run and grant permission

The run has two stages. Select the run to watch it.

| Stage                     | What it does                                                                         | Typical time   |
| ------------------------- | ------------------------------------------------------------------------------------ | -------------- |
| **Build and test**        | Downloads dependencies, checks the code, runs 84 tests, builds the site, packages it | 3 to 5 minutes |
| **Deploy to App Service** | Sends the package to Azure and starts it                                             | 1 to 3 minutes |

The **first time only**, the Deploy stage pauses and shows a message such as "This pipeline needs permission to access a resource".

1. Select **View**.
2. Select **Permit** for each item listed (the service connection and the environment), and confirm.

The stage then continues by itself.

**Check:** both stages show a green tick.

---

## Step 7 — Open the site

1. Open `https://<your-app>.azurewebsites.net` in your browser.

   The first load after a deploy can take up to a minute while the app starts.

2. Run through this list:

   | Check                                                  | Expected                                                                  |
   | ------------------------------------------------------ | ------------------------------------------------------------------------- |
   | The opening screen appears                             | Logo, "Your knowledge, one conversation away", and an animated red ribbon |
   | A **Demo mode** badge is at the top                    | Yes                                                                       |
   | Select a suggested question                            | An answer types itself out                                                |
   | Ask about "sales"                                      | A table appears, with a **Chart** button                                  |
   | Select **العربية**                                     | The whole page flips to Arabic                                            |
   | Open `https://<your-app>.azurewebsites.net/api/health` | You see `{"status":"ok"}`                                                 |

If all six pass, the deployment is complete.

**Next:** `PLUG_IN_GUIDE.md`, Part 3, to connect the real Hakeem agent and sign-in.

---

## If something goes wrong

### Where to look

| Problem is in    | Where to look                                                                                                                |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| The pipeline     | Azure DevOps > **Pipelines** > select the run > select the step with the red cross. The error is near the bottom of the log. |
| The running site | Azure portal > your App Service > **Monitoring > Log stream**.                                                               |

### Common problems

| What you see                                                                | Likely cause                                                                       | What to do                                                                                                                              |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Pipeline fails immediately with "service connection ... could not be found" | The name in `azure-pipelines.yml` does not match the service connection            | Repeat Step 4 and check the spelling and capital letters.                                                                               |
| Pipeline fails at **Install dependencies** with a network error             | The build machine cannot reach the public package registry                         | Ask your Azure DevOps administrator for an Azure Artifacts feed with "npmjs" as an upstream source, and tell the developer its address. |
| Pipeline says "No hosted parallelism has been purchased or granted"         | The organisation has no free build minutes enabled                                 | Ask your Azure DevOps administrator to enable parallel jobs or provide a self-hosted agent.                                             |
| Deploy stage fails with "Resource ... doesn't exist"                        | `webAppName` is wrong, or the service connection covers a different resource group | Check the App Service name; check Step 3's resource group.                                                                              |
| Deploy stage is stuck on "Waiting"                                          | It is waiting for the permission from Step 6                                       | Select **View**, then **Permit**.                                                                                                       |
| Site shows "Application Error" or a blank Azure page                        | The app did not start                                                              | Open **Log stream**. A line starting `Invalid settings:` names the setting to fix. Also confirm the stack is Node 22 or newer (Step 2). |
| Site loads but shows "The app could not load its settings"                  | The app is still starting, or it restarted                                         | Wait a minute and select **Try again**.                                                                                                 |
| The red ribbon does not animate                                             | The browser has graphics acceleration off, or "reduce motion" is on                | This is expected; a still version is shown instead.                                                                                     |

---

## Deploying a change later

Once this is set up, you never repeat these steps. Every change committed to the `main` branch runs the pipeline and deploys by itself.

To deploy again without changing anything: **Pipelines** > select the pipeline > **Run pipeline** > **Run**.

## Going back to an earlier version

1. **Pipelines** > select the pipeline.
2. Select an earlier run that worked.
3. Select the **Deploy to App Service** stage, then **Rerun stage** (it may be under the three-dot menu).

The earlier version is live again within a few minutes.

## Changing a setting

Settings such as the agent connection are not in the code. They are on the App Service:

1. Azure portal > your App Service > **Settings > Environment variables**.
2. On the **App settings** tab, add or edit a setting.
3. Select **Apply**, and confirm. The app restarts with the new value; no redeploy is needed.

The full list of settings, with explanations, is in the file `.env.example`.
