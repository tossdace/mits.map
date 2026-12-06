# MITS Campus Map

A responsive campus information and navigation site for Muthoot Institute of Technology & Science.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Firebase Web App configuration

The Firebase Web App configuration is public client configuration, not a service-account credential. In Firebase Console, open **Project settings → General → Your apps → Web app → SDK setup and configuration**.

Copy `.env.example` to `.env.local` and put the six Web App values in the matching `VITE_FIREBASE_*` fields. Vite loads `.env.local` at startup; restart the dev server after changing it. The file is ignored by Git.

Never put a service-account key, private key, or Admin SDK credential in `.env.local`, frontend code, GitHub variables, or committed files.

## Authentication setup

Authentication uses Firebase Authentication and Firestore on the Firebase Spark plan, with a Cloudflare Worker Free backend for operations that must stay private or use trusted server time.
No Blaze upgrade is required. Firebase and Cloudflare free-tier quotas and email delivery limits still apply. Cloudflare Workers Free currently includes 100,000 Worker requests per day; protected page/API requests use that quota, while `/assets/*` is served as static assets. Exceeding free-tier limits can stop requests until quotas reset.
Check the current [Firebase pricing](https://firebase.google.com/pricing) and [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) before deployment.

In Firebase Console:

1. Enable **Email/Password** authentication. Also enable **Email link (passwordless sign-in)** for guests.
2. Add `localhost` and the deployed Worker host (for example, its `workers.dev` hostname) under Authentication → Settings → Authorized domains.
3. Deploy `firestore.rules` and `firestore.indexes.json`:

   ```sh
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_FIREBASE_PROJECT_ID
   ```

The Firestore rules deny client writes and keep Student ID mappings, teacher registration state, and guest data private. The Worker uses a least-privilege service account for trusted Firestore operations; it bypasses Firestore rules as a server identity.

### Worker secrets and variables

Do not commit these values or send them in chat. Configure the Worker secrets in Cloudflare after its first deployment:

```sh
wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
wrangler secret put SESSION_SIGNING_SECRET
wrangler secret put TEACHER_ALLOWLIST
```

- `FIREBASE_SERVICE_ACCOUNT_JSON`: a service-account JSON key from the same Firebase project. Grant only the Firestore role needed for document access (for example, `roles/datastore.user`). This powerful key belongs only in Cloudflare's encrypted Worker secret store or an ignored local `.dev.vars` file.
- `SESSION_SIGNING_SECRET`: generate a random secret of at least 32 characters. Keep it private.
- `TEACHER_ALLOWLIST`: a JSON array of official teacher email addresses. Keep the list private; it is never bundled into the site.

Student registration also requires an admin-managed Firestore collection named `studentRoster`. For each eligible student, create a document whose ID is the lowercase SHA-256 hex digest of `student-id:` followed by the uppercase Student ID. Each document must contain `email` (the student's official college email, lowercase) and `active: true`. The Worker checks this roster before account creation, email verification/resend, profile completion, login, and session issuance. Missing or inactive records are rejected. Calculate a document ID locally with:

```sh
node -e "const c=require('node:crypto'); console.log(c.createHash('sha256').update('student-id:'+process.argv[1].trim().toUpperCase()).digest('hex'))" STUDENT_ID
```

Only college administrators should provision or deactivate these documents in Firebase Console or through a trusted admin process. Do not expose roster writes through the public client. Existing student accounts must be added to the roster before they can continue using the app.

The Worker also needs `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY` as Worker variables. The deployment workflow supplies them from the existing GitHub Actions repository variables. `STUDENT_EMAIL_DOMAIN` is currently set to `@mgits.ac.in` in `wrangler.toml`; change it there if the college changes domains.
Locally, the Worker can reuse `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY` from `.env.local`; production must still configure the unprefixed Worker variables.

### Deploying the protected site

The Worker serves the Vite build and checks a signed, short-lived session on every map-page request. The workflow at `.github/workflows/deploy-worker.yml` deploys to Cloudflare Workers, not GitHub Pages. Add these GitHub Actions **secrets**:

- `CLOUDFLARE_API_TOKEN` with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID`.

The existing Firebase Web App values remain GitHub Actions **variables** named `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID`.

After confirming the Worker is deployed and configured, disable GitHub Pages in the repository settings. The old GitHub Pages URL serves static files publicly and would bypass the Worker if left enabled.

## Local development

Copy `.dev.vars.example` to `.dev.vars` and fill it with local Worker configuration, including a single-line JSON value for the service-account secret. `.dev.vars` is ignored by Git. Never commit it.
For student registration, the service-account secret is needed for the private Student ID uniqueness check before Firebase Authentication creates an account. Local registration failures log only the operation, error code, HTTP status, and a sanitized message in the browser console; passwords, tokens, and email addresses are not logged.

```sh
npm run worker:dev
```

This builds the site and starts Wrangler with the Worker in front of the static pages. For API calls from the separate Vite dev server (`npm run dev`, port 5173), keep the local origins in `.dev.vars`. Vite-only hosting does not enforce the server-side page gate; use Wrangler to test direct-route protection.
With `VITE_AUTH_API_URL` unset, Vite pages on port 5173 call the Worker on the same host at port 8787 (for example, `http://127.0.0.1:8787/api/...`). Production uses the same-origin Worker by default. The Worker allows its own origin plus only the explicit origins in `DEV_ORIGINS`; the example lists `localhost:5173` and `127.0.0.1:5173` for development. Restart `npm run worker:dev` after changing `.dev.vars` so Wrangler reloads the CORS allowlist.

## Registration behavior

- Student registration requires a verified `@mgits.ac.in` address and a matching active `studentRoster` record. Student IDs are checked against that admin-managed roster and then claimed atomically in the private uniqueness index. Registration fails closed if the roster record is missing or its email does not match.
- The official department list has not been supplied. Student and teacher department fields accept text; the teacher field is no longer an empty dropdown.
- Students can update their year and semester from the student-only Academic Details page without creating another account. The Worker validates year/semester pairing and updates only those profile fields.
- Teacher registration is checked against the private `TEACHER_ALLOWLIST` secret. The Worker assigns the teacher role only after email verification and allowlist validation.
- Guests authenticate by email link. Their visit starts only after link sign-in, and Worker sessions stop at the server-calculated expiry. Phone numbers are collected but never marked verified.
- Passwords are sent over HTTPS to Firebase Authentication and are never written to Firestore or Worker logs.
- Students and teachers can use the map routes; guests can use map routes while their temporary visit is active. The student academic-details route is student-only. The current code does not define separate teacher-only pages; confirm the intended role/page matrix before adding stricter restrictions.

## Build

```sh
npm run build
```

The generated site is written to `dist/`.
