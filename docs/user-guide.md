# User guide

Open **Apps > Blackout** in Jira. A badge on the Dashboard says whether you are looking at **Demo data** (the page was opened outside Jira) or **Live Jira data**. If Jira cannot be read, a red message says so instead of showing demo data. To see who can open a document, view the app as a Confluence administrator; for anyone else those checks show as unknown.

On an empty site, or just to see the story, press **Explore the sample company** (top right). It loads a fictional company locally: nothing is read from or written to your Jira, and **Back to live data** returns to your own data.

## The five views

**Dashboard.** The modeled resilience score out of 100, how many access checks are unknown, and the biggest single points of failure (the person, document or approval whose loss would block the most work). With too little evidence the score reads "Not enough evidence" instead of a number.

**Graph.** People and documents sit on top; the work that depends on them is below. Click a node to see what it needs. Dashed lines and borders are inferred from Jira and not yet confirmed. The checkboxes filter by kind.

**Confirm.** Jira does not record who the backup is, which document a task needs, or who else can approve. Add that here. Owners and approvers you add are alternatives that can step in; documents and prerequisites you add are all required. Press Confirm on anything inferred that is right, or Remove on something you added by mistake.

**Lab.** Tick what is unavailable and press Run simulation. Every affected item is listed as **Blocked** or **Unverified**, with its cause. "Unverified" means we could not tell, for example because access has not been checked. A pass means the modeled requirements are met, not a guarantee for the real release.

**Recovery.** Tick what is unavailable and Blackout suggests fixes, such as requesting access for a backup. Tick the ones to try: you see the items that change, how many remain blocked and the score before and after, all marked **Virtual, not done**. Nothing in Jira or Confluence is touched. To act on it, press **Create Jira issue**, check the exact text, enter a project key and press **Confirm and create**.

## A five-minute walkthrough

This works as written on the **sample company**. On your own seeded site, do step 0 first; item names differ and more items will be affected, because the seeded company has 36 issues.

0. Confirm: choose "Deploy payment gateway" (the sample company calls it Payment deployment), kind Owner, add Sarah. Jira does not record backups, so until you do, Sarah is not one and the result below will differ.
1. Dashboard: note the top single point of failure (Alex).
2. Lab: tick Alex, run. Payment deployment, Integration, Release QA and Product launch are Blocked, even though Sarah is the named backup.
3. Recovery: tick Alex. The suggested fix is "Request access for Sarah to Deployment runbook". Tick it: the four items go from Blocked to OK, as a virtual result.
4. Create Jira issue, review the text, confirm.
5. Once the access is really granted, refresh and run again to verify.

On live data, Sarah's lack of access only shows if you are a Confluence administrator and the runbook is restricted away from her. Otherwise the result is Unverified, not Blocked.

## Good to know

- Blackout assesses dependencies, not people. It never recommends action against an employee.
- A virtual fix is never treated as done.
- Documents you cannot open are shown as restricted, and Blackout never grants or changes access.
