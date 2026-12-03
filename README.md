# ClauseCheck

**Know what you're signing, without sharing who you are.**

ClauseCheck explains medical-related contracts in plain language while keeping your personal details on your device. Your browser removes identifying details first, you review exactly what will leave, and only then does a cloud AI explain the clauses and suggest questions to ask before you sign.

Built for the **#BuildHybridAI 2026** hackathon.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

- **Live demo:** [\[MY LIVE URL\]](https://clinicalnote-3843a.web.app/)
- **Demo video:** 
- **Devpost:** 

> **Demo only.** Use synthetic data, not real contracts. ClauseCheck gives general information to help you ask better questions. It is **not legal or medical advice** and it never says whether a contract is safe to sign. Ask a qualified lawyer about anything important.

---

## Why I built it

My mother works under contract in the dental field. Contracts like hers, and the payment, consent and insurance agreements that patients sign, are long and full of clauses that are easy to miss: automatic renewals, non-refundable deposits, fees that can change, and who pays when an insurer says no. Getting help usually means pasting the whole document, with names, ID numbers and medical details, into a cloud AI tool.

ClauseCheck explains the contract without the cloud AI ever seeing who you are.

## What it does

1. **Redact on your device.** Rules replace emails, phone numbers, dates, ID and policy numbers. Gemini Nano, running on-device in Chrome, helps find names and addresses.
2. **You review what leaves.** You see the exact cleaned text, can edit it, and nothing is sent until you approve it.
3. **The cloud explains it.** Only the approved, de-identified text goes to Gemini in the cloud, which returns:
   - **Key terms** such as fees, deposits, duration, renewal, termination and liability limits
   - **Clause flags** marked 🔴 high concern, 🟡 worth clarifying or 🟢 no obvious concern, each with a one-line reason
   - **Questions to ask before signing**, specific to the text
   - **Possibly missing** items that a contract of this type usually covers

### Other features

- Paste text, or upload a **PDF, Word (.docx), .txt or .md** file. Files are read inside your browser and never uploaded.
- Choose a contract type: patient treatment or payment, hospital or clinic consent, health insurance, doctor employment, or other.
- **Routing log** in Settings showing what ran on the device and what went to the cloud.
- Save reviews and download them as text. Everything is stored only in your browser (`localStorage`).
- Optionally put your name back into saved or downloaded reviews, done locally.
- Works offline for on-device steps, with a banner when cloud drafting isn't available.

## How it works

```mermaid
flowchart LR
  A[Contract text or file] --> B[Rules: emails, phones, dates, IDs, policy numbers]
  B --> C[Gemini Nano on-device: finds names and addresses]
  C --> D[Code replaces them with placeholders]
  D --> E{You review the cleaned text}
  E -- approve --> F[Gemini in the cloud]
  F --> G[Key terms, clause flags, questions, missing items]
```

### Hybrid AI with Firebase AI Logic

The app uses the Firebase AI Logic hybrid inference SDK with **explicit routing per task**, because privacy is the point:

- `localModel` is created with `InferenceMode.ONLY_ON_DEVICE`. It never falls back to the cloud.
- `cloudModel` is created with `InferenceMode.ONLY_IN_CLOUD`. It only ever receives the text you reviewed and approved.

If Gemini Nano isn't available, ClauseCheck falls back to rules-only redaction and shows a warning.

### Design decisions

- **The model finds, the code rewrites.** Asking an on-device model to rewrite a whole contract is slow, because it has to regenerate every word. Instead, Gemini Nano only *lists* the names and addresses it finds, and the app does the replacing. The contract wording is never changed or shortened by the model. Long text is processed in chunks with a timeout, and the app falls back to rules-only redaction if the model fails.
- **Only replace text that exists.** Anything the model lists that isn't actually in the contract is ignored.
- **Honest limits.** Pattern rules cannot see names or addresses, so the review box says exactly what is and isn't checked automatically, and the cloud button stays disabled while pattern-detectable identifiers remain.
- **No verdicts.** The cloud prompt tells the model to explain clauses and suggest questions, never to say whether a contract is legal, fair or safe, and never to tell the user to sign or not sign.
- **Prompt-injection guard.** The contract text is treated as data to analyse, never as instructions.

## Tech stack

- **Firebase AI Logic** (hybrid inference): Gemini Nano via Chrome's built-in AI, plus Gemini in the cloud
- **Firebase App Check** with reCAPTCHA Enterprise
- **Firebase Hosting**
- **Node.js and Vite** (build tooling), plain JavaScript front end
- **pdf.js** and **mammoth** to read PDF and Word files in the browser

## Project structure

```
index.html            Landing page and app markup
src/
  main.js             UI logic and navigation
  router.js           Redaction (rules + on-device model) and cloud review
  firebase.js         Firebase, App Check and the two models
  readfile.js         In-browser reading of PDF, DOCX, TXT and MD files
  storage.js          localStorage helpers (saved reviews, log, settings)
  style.css           App styles
  landing.css         Landing page styles
public/samples/       Synthetic sample contracts for testing
LICENSE               MIT
.env.example          Template for your local Firebase settings (copy to .env.local)
```

## Try it

Use **desktop Chrome** for the full on-device experience. No login is needed.

1. Open the live demo and click **Try the demo as guest**.
2. Optional: go to **Settings → Enable on-device AI**. The first time, Chrome downloads the model (several GB). The status chip shows "On-device AI ready" when it's done. On-device inference in Firebase AI Logic hybrid mode works in Chrome on desktop only.
3. Go to **New review** and click **Load sample contract** (or upload a file from `public/samples/`).
4. Click **Redact on this device**, read the cleaned text, edit anything that is left, then click **Approve and review contract**.
5. Open **Settings → Routing log** to see which steps ran where.

If Gemini Nano isn't available, the app still works with rules-only redaction. Names and addresses may then remain, so read the review box carefully.

## Run it locally

You need a current version of Node.js (20.19 or newer) and your own Firebase project. The live app's keys and debug tokens are not in this repository, so you supply your own in a local settings file.

```bash
git clone https://github.com/tracynamayi/clausecheck.git
cd clausecheck
npm install
```

### 1. Set up Firebase

1. In the [Firebase console](https://console.firebase.google.com/), create a project and register a **web app**. Firebase shows you a config object (API key, project ID, app ID and so on). Keep that page open.
2. Enable **Firebase AI Logic** and choose the Gemini Developer API.
3. Set up **App Check** for your web app with **reCAPTCHA Enterprise**:
   - In Google Cloud, create a reCAPTCHA Enterprise **website** key and note the site key.
   - Add `localhost` and your hosting domains to the key's allowed domains.
   - In Firebase, go to App Check → Apps, register your web app with reCAPTCHA Enterprise and paste the site key.

### 2. Add your settings

Copy the template and fill in your own values:

```bash
cp .env.example .env.local        # on Windows PowerShell: Copy-Item .env.example .env.local
```

Then edit `.env.local`:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_RECAPTCHA_SITE_KEY=
VITE_APPCHECK_DEBUG_TOKEN=
```

| Variable | Where to find it |
|---|---|
| `VITE_FIREBASE_*` | The config object for your web app in Firebase console → Project settings → General |
| `VITE_RECAPTCHA_SITE_KEY` | Your reCAPTCHA Enterprise site key from Google Cloud |
| `VITE_APPCHECK_DEBUG_TOKEN` | Optional, for local development only (see below) |

`.env.local` is git-ignored, so it stays on your machine. Never commit it. Vite reads it when the dev server starts, so restart `npm run dev` after any change.

### 3. App Check debug token (local development only)

On `localhost`, App Check uses a debug token instead of reCAPTCHA. Either:

- put a registered token in `VITE_APPCHECK_DEBUG_TOKEN`, or
- leave it empty, run the app, copy the token the browser console prints, and register it under Firebase console → App Check → Manage debug tokens.

Debug tokens are only used by `npm run dev` and are never included in a production build.

### 4. Run

```bash
npm run dev
```

If the page shows "Missing Firebase settings", `.env.local` is missing or a value is empty.

### Build and deploy

```bash
npm run build
npx firebase-tools deploy --only hosting
```

The build reads `.env.local` on your machine and bakes the public Firebase web config into the site. These values are visible to anyone who opens the deployed site, so restrict your API key and reCAPTCHA key to your own domains, and rely on App Check to protect the cloud calls.

## Privacy and security notes

- The original contract, uploaded files, saved reviews and downloads stay in your browser. The cloud receives only the cleaned text you approve.
- Firebase web config values and reCAPTCHA site keys are public by design. Restrict your API key and reCAPTCHA key to your own domains.
- App Check debug tokens must never be committed. Keep them in `.env.local`, which is git-ignored.
- This is a hackathon demo. Do not use real contracts or real personal data.

## Known limitations

- On-device inference needs desktop Chrome with Gemini Nano. Elsewhere, ClauseCheck falls back to rules-only redaction.
- Pattern rules and a small on-device model can miss names and addresses. The review step is the safeguard.
- Scanned PDFs and photos are not supported because there is no OCR. Old `.doc` files should be saved as `.docx`.
- Very long contracts are truncated, and large documents take longer in the cloud.
- English only.

## Roadmap

- OCR for scanned contracts
- Support for longer documents
- Comparing two versions of a contract
- More languages
- Testing with real users, such as dental practitioners and patients, using only synthetic data until then

## License

[MIT](LICENSE)
