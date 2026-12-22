# EcoGhar – Har ghar, hara ghar

A free web app that finds the money leaks in your home (electricity, water, gas, waste) and tracks your savings every month.

* Try it with sample data: open `index.html?demo=1`
* First-use screen with sample answers: `index.html?demo=start`

## What's in it
* A welcome screen, then a short habit check. Every page of questions has a **Skip** button, and skipped questions can be finished later from Home.
* Phone layout with a floating tab bar; on a laptop a sidebar menu and two columns of cards.
* Light and dark mode (Settings → Appearance), animations that switch off if the phone is set to reduce motion.
* Installs to the home screen and works offline once opened (`sw.js`, `manifest.json`, `icon-192.png`, `icon-512.png`). This needs the https link from GitHub Pages; it does not work when you open the file straight from your computer.

## Host it free (GitHub Pages)
1. Make a free GitHub account and a new **public** repository called `ecoghar`.
2. Upload every file in this folder, 11 in all (Add file → Upload files → Commit).
3. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save.
4. After a minute the app is live at `https://<your-username>.github.io/ecoghar/`.

## Optional: accounts and sync (free, about 5 minutes)
Without this, data stays on the phone (use **Download backup** to move it).
With it, families can create an account with a username and password, and see the same data on every phone they log in on.
The accounts are stored in **your own Google Sheet**, free with a normal Google account, and they are never deleted automatically.

**A. Make the Sheet**
1. Go to https://sheets.new and name the sheet `EcoGhar accounts`.
2. Click **Extensions → Apps Script**. Delete the code that is there and paste in everything from `sheet-sync.gs`. Click **Save** (the disk icon).

**B. Put it online**
3. Click **Deploy → New deployment**. Click the gear next to *Select type* and choose **Web app**.
4. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**.
5. Click **Authorize access** and pick your Google account. Google will warn "Google hasn't verified this app": click **Advanced → Go to (project name) (unsafe)** → **Allow**. This is normal for your own script. Google should only ask to *view and manage spreadsheets this application has been installed in*: that means this one Sheet, nothing else in your account.
6. Copy the **Web app URL** (it ends in `/exec`). Open it in a new tab: it should say *EcoGhar sync is running*.

**C. Connect the app**
7. Open `sync-config.js` and replace `null` with the link in quotes:
   `window.ECOGHAR_SHEET_URL = "https://script.google.com/macros/s/.../exec";`
8. Upload the changed file to GitHub.
9. In the app go to **Settings → Account and sync → Create account**. An **Accounts** tab appears in your Sheet with one row per account. Log in with the same username on a second phone to see the data sync.

If you change `sheet-sync.gs` later, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**, so the same link runs the new code.

**Demo only, not secure:** passwords are stored as a hash, but anyone who finds the link in the code could try usernames and passwords, and whoever owns the Sheet can read all the data. Tell testers to use a made-up password. Each sync takes 1 to 3 seconds.

**To switch it off** (for example after the project is marked): in Apps Script, **Deploy → Manage deployments → Archive**. The link then stops working and the app goes back to saving on the phone only. Keep the Sheet itself private: "Anyone" applies only to the link, not to the Sheet.
