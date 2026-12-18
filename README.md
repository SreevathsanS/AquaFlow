# AquaFlow

**Water purifier shopping, wholesale orders and after-sales service on Android and the web.**

[Open the storefront](https://aquaflow-1e8c7.vercel.app/) · [Admin dashboard](https://aquaflow-1e8c7.vercel.app/admin) · [Run locally](#run-locally) · [Build for Android](#build-for-android)

A customer places an order, an administrator confirms it, and the customer sees the new status without refreshing. Approved dealers use the same catalog with wholesale pricing. All three views share the same Firestore order ID.

| Customer catalog | Product detail | Order management |
|:---:|:---:|:---:|
| ![Customer catalog with product categories and prices](docs/images/catalog.png) | ![Onyx purifier product page with zoom and add-to-bag controls](docs/images/product.png) | ![Admin view of a sample order with status controls](docs/images/admin.png) |

*Screenshots from the local demo with fictional data. The hosted dashboard requires an administrator account. Use the local demo to explore all roles without credentials.*

## Run locally

Use Node.js 24 and npm. Chrome is needed for browser tests and social previews. The local storefront needs no Firebase account or API keys.

```sh
git clone https://github.com/SreevathsanS/AquaFlow.git
cd AquaFlow
npm ci
npm run dev -- --strictPort
```

Open [localhost:5173](http://localhost:5173) in two independent tabs. Choose **Customer** in one and **Admin** in the other.

1. Add **Cove RO · 6 L** to the bag. Enter a fictional delivery address and a ten-digit test number. Tap the map to add an optional pin.
2. Place a cash-on-delivery order. Find its `AF-` ID under **Admin → Orders**, then select **Confirmed**. Check the matching order in the customer tab.
3. Open a third tab as **Dealer** and request access. Approve it under **Admin → Dealers**. Ten units of the same purifier should total **₹70,120** at the wholesale price of ₹7,012 each.
4. Open **Service** to book an installation, filter change or repair. Manage the request in the admin service desk.

The local demo stores records in `.demo.json` and polls every 1.2 seconds. It allows unrestricted role switching. Keep it on localhost and use fictional data. To start fresh, stop Vite and rename the file. Map tiles require internet access.

## What works

| Area | Implementation and verification |
|---|---|
| Storefront | 64 catalog variants across 16 product designs, search, category filters, zoom, dark mode, quantity controls and order history |
| Dealers | Approval workflow, 22% wholesale discount rounded to whole rupees, bulk checkout and account-specific order history |
| Administration | Live order updates, dealer decisions and service scheduling. Customer access to the hosted admin page was tested and denied. |
| Android | Signed release built for Android 7.0+ with bundled web assets. Signature, package contents and mobile browser checkout verified. Physical-device testing remains pending. |
| Payments | Cash on delivery verified against the hosted backend. Razorpay test checkout is gated by test credentials. Signature, pricing and duplicate callback tests use simulated responses. |
| Social posting | Local image and caption previews work. The scheduler reuses AI-generated catalog images. Fresh daily image generation and end-to-end Instagram publishing remain unverified. |
| Notifications | In-app status updates are available. Push, email and SMS delivery are pending. |

## How an order moves through the system

```mermaid
flowchart LR
    A[Android or web storefront] -->|Sign in| B[Firebase Auth]
    C[Admin dashboard] -->|Sign in| B
    A -->|ID token and cart| D[Vercel API]
    C -->|ID token and status| D
    D -->|Validate role and prices| E[(Cloud Firestore)]
    E -->|Own orders| A
    E -->|Live order queue| C
```

- **Client** — Capacitor 8 packages the Vite and JavaScript storefront for Android. Leaflet displays OpenStreetMap tiles. The mobile bundle uses Capacitor HTTP for API calls.
- **Writes** — [The API](api/write.js) verifies the Firebase ID token, checks dealer or administrator records and recomputes prices from [the catalog](catalog.js). The client cannot grant itself a role or choose its own price.
- **Reads** — [Firestore rules](firestore.rules) restrict records to their owner or an administrator. [Snapshot listeners](firebase-client.js) update the store and dashboard. Direct client writes are denied.
- **Payment safety** — [The payment handler](server/razorpay.js) accepts test keys only. It checks the signature and captured INR amount against the stored payment intent before creating an order.

## Firebase emulator workflow

Use this mode to test authentication and security rules without touching the hosted project. The bundled Firebase CLI requires Java 25 or later for the emulators. Use JDK 21 separately for the Android build.

| Terminal | Command |
|---|---|
| 1 | `npm run emulators` |
| 2, once the emulators are ready | `npm run seed` followed by `npm run firebase` |
| 3, once the app is running | `npm run check` |

Open [the emulator app](http://127.0.0.1:5174) and [the emulator console](http://127.0.0.1:4000). The seed script creates `customer@aquaflow.test`, `dealer@aquaflow.test` and `admin@aquaflow.test` with the **emulator-only** password `LocalDemo42!`. These accounts are separate from the hosted project. Run the seed again after an emulator reset.

## Run your own Firebase deployment

1. Create a Firebase web app, enable email/password authentication and create a Firestore database in production mode. Publish [firestore.rules](firestore.rules) to your project.
2. Copy `.env.example` to `.env.live`. Set `VITE_FIREBASE_CONFIG` to your web app's single-line JSON configuration. Only public browser configuration belongs in this variable.
3. For local development, set `GOOGLE_APPLICATION_CREDENTIALS` to a protected service account JSON path outside the repository. The backend needs Firestore data access. Keep the private key out of the client bundle.
4. Run `npm run live` and register a user at [localhost:5175](http://127.0.0.1:5175). To authorize an administrator, create `admins/<Firebase Auth UID>` in Firestore with `enabled: true`. The current authorization check uses document existence. Remove that document to revoke access.
5. For Vercel, run `npm run build:live` and `node prepare-vercel.mjs`. Link the resulting `vercel-release` directory to your Vercel project. Store the service account JSON as a **sensitive production variable** named `FIREBASE_SERVICE_ACCOUNT`. Deploy that directory with `vercel deploy --prod`. The storefront is at `/` and the dashboard is at `/admin`.

The release packager pins Firebase Admin 13.10.0 for Vercel runtime compatibility. It screens staged files before upload. Keep all private credentials out of Git, including test account lists, signing passwords and payment secrets.

## Build for Android

The project includes the native [Android wrapper](android/) and [Capacitor configuration](capacitor.config.json). Use JDK 21, Android SDK Platform 36 and Build Tools 35.0.0. Set `ANDROID_HOME` or configure `android/local.properties` for your machine.

For your own deployment, set the HTTPS API URL in [firebase-client.js](firebase-client.js) and the corresponding assertion in [check-apk.py](check-apk.py). The checked-in defaults target the hosted AquaFlow API.

```powershell
$env:VITE_ANDROID_RELEASE = "1"
npx vite build --mode live --outDir android-dist
Remove-Item Env:VITE_ANDROID_RELEASE
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

Find the debug APK under `android/app/build/outputs/apk/debug/`. For a signed Windows release, [Build-Android.ps1](Build-Android.ps1) expects a local JDK under `jdk/jdk-21.0.13.1+2`, an SDK under `sdk/` and a protected `%LOCALAPPDATA%\AquaFlow\Credentials` directory. Adjust those paths as needed. Keep the signing key for future updates. Run `python check-apk.py` to compare the signed APK with the bundled assets.

## Tests and optional integrations

| Command | What it checks |
|---|---|
| `npm test` | Customer checkout, admin confirmation, service booking and dealer pricing. Start the local demo on port 5173 first. This writes sample data. |
| `npm run test:payments` | Rejected payment proofs, credentials, amounts, capture status and idempotent callbacks. No external payment requests. |
| `npm run check` | Firebase emulator sign-in, live sync, role isolation, price validation and dealer approval |
| `npm run build` | Web compilation. The local demo middleware runs only through the Vite dev server. |

**Razorpay** — Configure `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the server using a test account. The checkout button remains disabled without them.

**Instagram** — Run `node daily.mjs` for a JPEG and caption in `posts/YYYY-MM-DD/`. Run `node schedule.mjs` to check for a daily run from 09:00 Asia/Kolkata while the process stays active. Default previews use template captions. An OpenAI-compatible caption provider uses `CAPTION_URL`, `CAPTION_MODEL` and `CAPTION_KEY`. Publishing also needs `CLOUD_NAME`, `UPLOAD_PRESET`, `GRAPH_BASE`, `IG_ID` and `IG_TOKEN`. The `--publish` flag sends a real post to the configured account. Leave it off when testing locally.
