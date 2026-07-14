# Room Share — deploy guide (free Spark plan)

No paid Firebase plan needed. Firestore itself runs on the free Spark plan;
the daily cleanup runs as a free GitHub Actions workflow instead of a paid
Firebase scheduled function.

## 1. Firebase project setup
1. In the [Firebase console](https://console.firebase.google.com), create a project (or reuse one).
2. Enable **Firestore Database** (Databases & Storage → Firestore Database → Create database → production mode).
3. Register a **Web app** (gear icon → Project settings → Your apps → `</>`) and copy the `firebaseConfig` object into `index.html`'s `<script type="module">` block, replacing the placeholder values.
4. Stay on the **Spark (free)** plan — no upgrade needed.

## 2. Deploy Firestore rules + indexes
Install the CLI once if you don't have it:
```bash
npm install -g firebase-tools
firebase login
```
From this project's folder:
```bash
firebase use --add        # pick your project, alias it "default"
firebase deploy --only firestore:rules,firestore:indexes
```

## 3. Set up the free daily cleanup (GitHub Actions)
This replaces the paid Cloud Functions approach entirely.

**a. Generate a service account key** (lets the cleanup script talk to Firestore):
1. Firebase console → gear icon → **Project settings** → **Service accounts** tab
2. Click **Generate new private key** → confirm → a `.json` file downloads
3. Keep this file private — treat it like a password. Don't commit it to the repo.

**b. Add it as a GitHub secret:**
1. In your GitHub repo → **Settings → Secrets and variables → Actions**
2. Click **New repository secret**
3. Name: `FIREBASE_SERVICE_ACCOUNT`
4. Value: paste the *entire contents* of the downloaded `.json` file
5. Save

**c. That's it.** The workflow file (`.github/workflows/cleanup.yml`) is already in this repo. Once you push it, GitHub runs it automatically every day at 8:00 AM UTC — no billing, no server, nothing to maintain.

You can also trigger it manually any time: repo → **Actions** tab → "Clean up expired room-share listings" → **Run workflow**.

## 4. Deploy the site itself
Same as your other projects:
1. Push this whole folder to a GitHub repo
2. Repo **Settings → Pages** → enable Pages pointing at the branch/folder with `index.html`
3. In Dynadot, add a CNAME record for your subdomain pointing at `<your-github-username>.github.io`
4. Add a `CNAME` file (just the subdomain text) to the repo root for the custom domain to stick

## 5. Smoke test
1. Visit your deployed URL
2. Create a test event with a throwaway code
3. Post a "have a room" and "need a room" listing, try +1 joined / remove sharer / delete post
4. Optionally trigger the cleanup workflow manually (Actions tab) to confirm it runs without errors
5. Clean up your test event's listing(s) once satisfied

## Adjusting later
- **Grace period for old events**: edit `GRACE_PERIOD_DAYS` in `scripts/cleanup.js` (currently 14 days after an event ends).
- **Run time**: edit the `cron` line in `.github/workflows/cleanup.yml` (currently `0 8 * * *`, UTC time — [crontab.guru](https://crontab.guru) helps translate).
