# KindEase iOS + Codemagic TestFlight

KindEase ships as a Capacitor 7 app. Android stays on Play Store identity `com.davidhendrya.mindfulspace`. iOS uses App Store bundle ID **`com.kindease.app`**.

You do not need a Mac or an iPhone. Codemagic builds and signs the IPA on a Mac mini and uploads it to TestFlight.

## One-time setup

1. **App Store Connect** — create an iOS app with bundle ID `com.kindease.app` (already registered in Apple Developer with Sign in with Apple enabled).
2. **Codemagic** — connect this Git repo. Add an App Store Connect API key integration named exactly **`codemagic`** (same name as Limbahguna).
3. **Environment group `kindease_env`** — create it in Codemagic Team settings and attach it to the `ios-release` workflow. Variable **names** (values stay in Codemagic only):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `APP_STORE_APPLE_ID` — numeric Apple ID from App Store Connect → App Information (paste after the app record exists; first builds fall back to Codemagic `BUILD_NUMBER`)
4. **Supabase Auth redirect allow-list** — add both native callbacks (keep the existing Android one):
   - `com.davidhendrya.mindfulspace://auth/callback`
   - `com.kindease.app://auth/callback`
5. **Supabase Apple provider** — enable Apple under Authentication → Providers. Use the Services ID / key material from Apple Developer for the KindEase App ID `com.kindease.app`. Do not invent keys in the repo.
6. **Apple Developer** — confirm Sign in with Apple is enabled on App ID `com.kindease.app` (already done per owner). The Xcode entitlement `com.apple.developer.applesignin` is in the repo.

## Start a build

1. Push or select branch `deploy/mindful-space-vps` (or the branch that contains `codemagic.yaml`).
2. In Codemagic, run workflow **`ios-release`**.
3. On success, the IPA appears in TestFlight. Install via the TestFlight app on any iPhone you can borrow for QA.

Marketing version is **1.0.24**. Codemagic overwrites `CURRENT_PROJECT_VERSION` from TestFlight + 1 (or `BUILD_NUMBER`).

## App Privacy (paste into App Store Connect)

Declare truthfully. On-device mic/speech that never leaves the device is generally **not** “collected”.

- **Microphone / speech recognition:** on-device only, optional, not stored, not shared. Used for Voice Companion and Teman Curhat.
- **Account:** email (and Apple/Google identifiers as applicable).
- **Health / wellness:** mood check-ins, Stress Check estimates, journal — for app functionality, tied to the account, not used for ads, deletable via in-app delete-account.
- **Other user content:** Teman Curhat messages and a short memory summary, **only if the user consents** to saving history; otherwise session-only on device. Deletable in curhat settings and via delete-account.

Privacy policy: `https://kindease.app/privacy`  
Terms: `https://kindease.app/terms`

## App Review notes (paste for the reviewer)

- KindEase is a wellness companion, **not** a medical device or a substitute for professional care. The Teman Curhat non-clinical disclaimer must remain visible.
- Crisis messages use a fixed human-written response and Indonesian helplines, not a model reply.
- In-app account deletion is available at the delete-account screen.
- Sign in with Apple is offered on iOS alongside Google and email/password (Guideline 4.8).
- Provide a demo account in App Review notes (create one yourself; do not invent passwords in docs or commits).
- Deep link used for OAuth: `com.kindease.app://auth/callback`.

## Local commands (Windows)

From the repo root:

```bash
pnpm --filter @workspace/mindful-productivity run ios:prepare
pnpm --filter @workspace/mindful-productivity run ios:icons
```

`pod install` and IPA signing only run on Codemagic (macOS). Do not open Xcode on Windows.
