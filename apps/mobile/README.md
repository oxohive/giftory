# Giftory Mobile (Expo / React Native)

Customer-facing mobile port of Phase 1 (catalog, cart, guest checkout via Razorpay, guest-scoped order history) calling the `apps/mercato` backend directly. Standalone Expo app — no monorepo workspace, no shared packages, zero coupling to `apps/storefront`.

**Status: implemented, on Expo SDK 58, and running on a physical Android phone** (Expo Go over an ngrok tunnel, against the deployed dev backend `admin.giftory.dev.oxohive.com`). Catalog, cart and navigation have been exercised end-to-end on-device; the redesigned tab bar, home screen and hide-on-scroll headers (2026-12-18, below) have been built, type-checked, unit-tested and bundled but their drag/scroll *feel* is still to be confirmed on a device. **Razorpay checkout has not been verified**: the native-SDK field mapping is still an inference from the web storefront's code. See [`spec/mobile/README.md`](../../spec/mobile/README.md) and [`spec/mobile/IMPLEMENTATION-NOTES.md`](../../spec/mobile/IMPLEMENTATION-NOTES.md) for the build history and every open item.

## Setup

```bash
cd apps/mobile
npm install
cp .env.example .env
```

Fill in `.env`:

| Var | Value |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Backend origin. Dev default is `http://localhost:3000` — **on a physical device/simulator, use your machine's LAN IP instead** (`localhost` resolves to the device itself, not your dev machine). |
| `EXPO_PUBLIC_ORG_ID` or `EXPO_PUBLIC_ORG_SLUG` | **Required** — the backend resolves storefront tenant/org scope via this query param since mobile has no custom domain. At least one must be set or the app refuses to start. Pull the real value from `apps/storefront/.env` (not committed) or re-seed with `yarn mercato gift_catalog seed-demo`. |
| `EXPO_PUBLIC_RAZORPAY_KEY_ID` | **Required** — Razorpay **publishable Key ID only**. The app refuses to start without it. **Never put the Key Secret here or anywhere in this app** — the secret stays backend-only, in `apps/mercato/.env`, for signature verification. |

## Run

```bash
npm start        # expo start — scan the QR code with Expo Go, or press a/i for a simulator
npm run android
npm run ios
npm run typecheck   # tsc --noEmit
```

No native linking step was run in this build — `react-native-razorpay` needs a native build (`expo prebuild` or EAS Build) to actually work on-device; Expo Go alone won't link it.

### Expo Go must match the SDK (SDK 58)

The app is on **Expo SDK 58** (React 19.3, React Native 0.88, Reanimated 4). Expo Go only runs one SDK at a time, so install the **current** Expo Go from the Play Store / App Store. An older Expo Go shows "Project is incompatible with this version of Expo Go". The SDK was upgraded from 51 on 2026-12-18 for exactly that reason; see the upgrade notes in [`spec/mobile/IMPLEMENTATION-NOTES.md`](../../spec/mobile/IMPLEMENTATION-NOTES.md). Run `npx expo-doctor` after any dependency change (20/20 checks pass today).

### Quickest way to test on a phone from a remote machine: ngrok

Used on 2026-12-18; needs an ngrok account configured once (`ngrok config add-authtoken …`):

```bash
ngrok http 8081                                   # note the https://<id>.ngrok-free.app URL (also at http://127.0.0.1:4040/api/tunnels)
cd apps/mobile
CI=1 EXPO_PACKAGER_PROXY_URL=https://<id>.ngrok-free.app npx expo start --port 8081 --clear
```

On the phone: Expo Go → "Enter URL manually" → `exp://<id>.ngrok-free.app` (`exp://`, not `https://`). Notes:
- **`CI=1` turns file watching off**, so Metro does not see code or dependency changes. Restart it (`--clear`) after every change.
- Free ngrok URLs change every run; if ngrok restarts you must restart Metro with the new URL.
- The small grey **gear button floating over the app is Expo Go's own developer-menu button**, not part of Giftory. It will not exist in a real build.
- Expo Go cannot run the Razorpay native module; that needs `expo prebuild` or an EAS build.

### Connecting a physical device when the dev machine isn't on the same LAN

If Metro's dev server runs on a remote machine the phone can't reach directly (e.g. a cloud VM accessed over SSH), `npm start`'s default LAN QR code won't work. Two options, tried in this exact setup on 2026-10-11:

- **`npx expo start --tunnel` (ngrok) — confirmed broken, do not use.** `@expo/ngrok` bundles ngrok v2.3.41, which ngrok's servers now hard-reject (`ERR_NGROK_121`: minimum supported agent is v3.20.0) — no newer `@expo/ngrok-bin-*` package exists on npm to fix this by upgrading. Swapping in a real ngrok v3 binary gets further (the agent connects, the raw tunnel-creation API works correctly when called directly) but `@expo/ngrok`'s own JS client then fails with a reproducible "tunnel already exists" error on a fresh random tunnel ID — an unexplained incompatibility in that library against v3's API responses, not something worth patching blind. This is a dead end until `@expo/ngrok` is updated upstream.
- **`cloudflared` tunnel — worked on 2026-10-11, did NOT work on 2026-12-18** (the generated `*.trycloudflare.com` hostnames never resolved in public DNS, so the phone could not connect; use ngrok above). When it works: No account/signup needed for a quick tunnel:
  ```bash
  npm install -g --allow-scripts=cloudflared cloudflared        # one-time; --allow-scripts needed, postinstall downloads the real binary

  # terminal 2 first — get the tunnel URL before starting Metro, since Metro needs to know it upfront
  cloudflared tunnel --url http://localhost:8081                # prints a public https://*.trycloudflare.com URL — note it

  # terminal 1 — start Metro WITH that URL, via EXPO_PACKAGER_PROXY_URL (NOT REACT_NATIVE_PACKAGER_HOSTNAME,
  # which only overrides the hostname and leaves Metro's own port (8081) wrongly appended to the manifest's
  # bundle URL -- confirmed by reading apps/mobile/node_modules/@expo/cli/build/src/start/server/UrlCreator.js:
  # EXPO_PACKAGER_PROXY_URL is parsed as a full URL and its (empty) port wins, correctly producing a bare
  # https://<tunnel-host>/... bundle URL with no port at all)
  EXPO_PACKAGER_PROXY_URL=https://<your-tunnel-host>.trycloudflare.com npx expo start
  ```
  Without `EXPO_PACKAGER_PROXY_URL`, Metro embeds its own LAN hostname/port in the manifest it serves — the phone reaches the tunnel fine (gets a manifest, shows the app name) but then tries to fetch the actual JS bundle from an address only reachable on the VM's local network, and silently shows a blank white screen forever. This was confirmed directly: `curl`-ing the tunnel's manifest endpoint showed `launchAsset.url` pointing at `<host>:8081/...` — a port number that should never appear in a tunnel's public URL, since cloudflared/ngrok handle the host:8081 proxying invisibly.

  On the phone: Expo Go → "Enter URL manually" → `exp://<your-tunnel-host>.trycloudflare.com` (the `https://` form opens your phone's regular browser instead of Expo Go — use `exp://`).

  Cloudflare's free quick tunnels generate a **new random hostname every time you run the command** — if you restart `cloudflared`, you must also restart Metro with the new URL.
- VS Code's built-in **Remote-SSH port forwarding does not help here** — it only exposes a port back to the machine running the VS Code *client*, with no "Public visibility" option (that's a separate Dev Tunnels feature, not plain Remote-SSH forwarding) — confirmed by checking the actual right-click menu in this setup.

## Architecture

- `src/navigation/` — typed React Navigation (bottom tabs + nested native-stacks). See `types.ts` for every route's param list. The tab bar is our own **`FloatingTabBar`** (`FloatingTabBar.tsx`): a floating pill you can touch and drag across, built on Reanimated 4 + Gesture Handler (see "Tab bar" below). It replaced `react-native-animated-nav-tab-bar` on 2026-12-18.
- `src/lib/api/` — the whole backend client: `http.ts`/`env.ts`/`money.ts`/`idempotency.ts`/`errors.ts` (core) plus one file per domain (`catalog`, `occasions`, `cart`, `checkout`, `orders`, `addresses`, `payments`). Ported from `apps/storefront/src/lib/api/*`, adapted to call the backend directly instead of through the web app's same-origin BFF proxy. No cookie-jar shim — relies on React Native's native HTTP stack (OkHttp/NSURLSession) persisting the backend's session cookies automatically, same as a browser would.
- `src/lib/queryClient.ts` — the single app-wide TanStack Query client, mounted once in `App.tsx`. Every feature's data hooks share this one cache.
- `src/theme/`, `src/components/ui/` — design tokens and shared primitives (Button, Input, Card, PriceText, Loading/Empty/ErrorState, Badge, **ScreenHeader**, **CollapsingHeader** / `useCollapsingHeader`, Toast). See "Design system" below.
- `src/features/{catalog,cart,checkout,account,orders}/` — one directory per feature, each with its own `screens/`, `hooks/`, `components/`.

## Design system

Restyled against commissioned mockups in [`Supporting-document/`](../../Supporting-document/) (the "Giftory — Atelier India" direction: warm ivory canvas, shadow-lifted white cards, deep-red brand accent). A few decisions worth knowing before touching styling:

- **`theme/index.ts`** is the single source for color/spacing/radii/typography — `background` (the screen canvas) and `surface` (card fill) are deliberately inverted from a flat-UI default: cream canvas, bright white cards, so every card reads as lifted rather than blending in.
- **`ScreenHeader`** (`components/ui/ScreenHeader.tsx`) is the *only* header every screen renders. All three stack navigators set `headerShown: false` — themeing React Navigation's native header (an earlier, insufficient attempt) can't fully match a custom one; it's a structurally different platform component regardless of color/font.
- **`Toast`** is a top icon banner, not a bottom box — nothing else on any screen occupies that space, so it can't collide with a screen's own bottom CTA or the tab bar the way a bottom-anchored toast repeatedly did during testing.
- Small chips/badges carry **no shadow** — Android's `elevation` renders as a visible halo on small shapes; shadows are reserved for genuinely elevated surfaces (cards, buttons, the tab bar).

## Tab bar, headers and home screen (2026-12-18)

- **`FloatingTabBar`** (`src/navigation/FloatingTabBar.tsx`). A floating pill: the focused tab is a white pill holding its icon and label, the others are icon-only. **Touch and drag** the pill across the bar and it follows your finger; tabs widen and reveal their labels as it passes, a haptic tick fires per tab crossed, and on release it springs to the nearest tab (a flick carries it further). Plain taps still work (a pan only starts after ~8 px sideways). Everything is a pure function of one shared value `t` (the pill's continuous position), so dragging, flicking and tapping cannot fall out of sync. The bottom offset is the real safe-area inset on both platforms; the bar hides while the keyboard is open; it respects the OS reduce-motion setting. Light mode uses a brand maroon (`navBarBackground: #4A0D1B`); one token to change.
- **Hide-on-scroll headers** (`useCollapsingHeader` + `CollapsingHeader`, `src/components/ui/`). On every screen with a scrolling body the `ScreenHeader` slides away completely as you scroll down (it follows the finger 1:1) and slides back as you scroll up, then settles fully open/closed when you let go (Google Photos style). Pattern: render the scroll view as `Animated.ScrollView` / `Animated.FlatList` with `onScroll={collapse.onScroll}`, `scrollEventThrottle={16}` and `paddingTop: collapse.height`, then render `<CollapsingHeader collapse={collapse}>{screenHeader}</CollapsingHeader>` AFTER it. Loading/error/empty states keep a normal fixed header. Android pull-to-refresh needs `progressViewOffset={collapse.height}`. Scroll views also set `showsVerticalScrollIndicator={false}` (no visible scrollbar).
- **Search**: the Home search bar opens Products with its search box focused (navigates with a `focusSearch` nonce param; `ProductList` scrolls to the top and focuses the input). A round search button beside the tab bar was tried on 2026-12-18 and removed: it was heavy, squeezed the four tabs and duplicated the search bars.
- **Home polish (2026-12-18):** the occasion strip is now round tiles with the label underneath (`OccasionChip.tsx`: the occasion's photo when it has one, otherwise a tinted circle with a per-occasion line icon, `occasionIcon(code)`, unknown codes fall back to a gift); the hero is shorter (1.6:1 image), tappable all over, with the overline in the darker `selectedText` gold (the old gold was 2.94:1 on white, below the 4.5:1 AA minimum); product card titles are 15/21 px (`TITLE_LINE_HEIGHT`, the text slot reserves two lines); "View all" is vertically centred with its section title; Home supports pull-to-refresh.
- **Photo-first cards (2026-12-18):** product photos are now big and wide. `ProductCard` is edge-to-edge: a square image (`IMAGE_ASPECT_RATIO = 1`, as wide as the card, was a 120 px strip inside a padded card) with the text in a padded area below; Home's "More to discover" rail cards are 228 px wide (was 168), the hero image runs full-bleed at 1.25:1, and the product detail gallery is square and full-width (was a fixed 240 px). Skeletons match. The grid keeps equal-height cards through the fixed text/badge slots.
- **`ScrollContextPill`** (`src/components/ui/`): a small warm-tonal "where you are" pill at the top of Products ("Birthday", "All gifts", or the search text, plus "16 gifts") that appears while scrolling and fades about a second after you stop. Driven by `useCollapsingHeader().activity`.
- **`StatusBarFade`** (mounted once in `App.tsx`): a soft fade of the app background behind the system status bar, so content scrolling under the now fully hidden header never collides with the clock/icons. Built from stacked translucent bands, no gradient library.
- **Home** is one scrolling page: a time-of-day greeting and a large "Find the perfect gift" headline, a single search bar (the duplicate header search icon was removed), occasion chips, the "Curator's pick" hero, and the "More to discover" rail, with 32 px between sections.
- **Cards are flat** (no shadow) on the ivory page. **`ProductCard` has fixed-size slots**: the text area always holds exactly two lines (a 2-line title, or a 1-line title plus its subtitle) and the badge row is reserved even with no "Customizable" badge, so card height never depends on title length or optional fields. `ProductCardSkeleton` matches.
- **`ProductImage` placeholder**: a product with no image shows a warm accent-tinted tile with an accent glyph instead of grey-on-grey.

## Loading and error handling (2026-12-18)

Every screen shows a **skeleton** shaped like the real page while it loads, and a **friendly error screen** with a "Try again" button when it fails.

- **Cold backend.** `apps/mercato` scales to zero when idle, so the first request after a quiet period returns 502/503/504 until it is up (the screen used to show "Request failed with status 503"). Reads now retry automatically with backoff (1 s, 2 s, 4 s, 8 s, ..., about 63 s in total, `src/lib/api/retryPolicy.ts`) while the skeleton stays on screen; after 6 s the skeleton adds "Still loading... the server may be waking up". React Query uses `shouldRetryQuery`/`retryDelayMs` (`src/lib/queryClient.ts`); screens that load with their own `try/catch` wrap the call in `retryTransient()`. Writes (POST/PUT/DELETE) are never auto-retried.
- **The wake-up page is HTML served with HTTP 200** (the load balancer's "Giftory - Waking up" page), so a status check alone misses it. `apiRequest` treats any HTML reply (this API only returns JSON) as `ApiError(code 'server_waking', status 503)`, which the retry rules and the friendly screen then handle. Before this, a cold backend showed "Response failed schema validation" on Home.
- **Retry rules.** Network failures and 502/503/504 (and the wake-up page): up to 10 retries. Other 5xx: one retry. 4xx: none.
- **Classification** (`classifyApiError` in `src/lib/api/errors.ts`) returns `{ kind, title, message, retryable, waking }`: *Oops! We'll be right back* (502/503/504 or the wake-up page; `reason: 'waking'`), *Looks like you're offline* (fetch failed), *Oops, that's on us* (other 5xx), *A little hiccup* (a successful reply the app could not parse), *We couldn't find that* (404), *Session expired* (401/403), *That didn't work* (other 4xx). `ClassifiedError.reason` drives the icon and the auto-retry. A raw "Request failed with status N" text is never shown to a customer; a real server-provided message is kept.
- **`ErrorState`** (`src/components/ui/ErrorState.tsx`): pass `error={error}` (preferred) or `message`; optional `title`, `onRetry` (hidden for non-retryable errors such as 404), `fill` (centres it when it replaces a whole screen) and `autoRetry`. It shows a softly pulsing icon, a human title and explanation; for "waking up" and "offline" it also counts down "Trying again in 8s..." and retries by itself every 10 s (`AUTO_RETRY_SECONDS`), with a "Try now" button. Always render it under the screen's header.
- **Skeletons** (`src/components/ui/skeletons.tsx`): `HomeSkeleton`, `HeroSkeleton`, `ProductRailSkeleton`, `RowListSkeleton`, `ProductDetailSkeleton`, `DetailSkeleton`, all wrapped in `SkeletonScreen` (announces "loading" to screen readers and shows the slow-load note). The Products grid uses `ProductCardSkeleton`; the Cart uses its own row skeleton.
- Home shows its header in the loading, error and empty states, and the hero and the "More to discover" rail each have their own skeleton and inline error with retry (before, a failed hero was silently hidden).

## Known limitations (read before testing)

- **Guest-only.** No login/signup/password-reset screens. Account tab shows a guest-mode banner; order history is tracked locally per-device (via `expo-secure-store`) from orders placed in this app, not a real account's full history; the address book UI is complete but gated behind a "sign in" message since its endpoints require a signed-in customer.
- **Razorpay only.** No Stripe integration in this app (the backend/web storefront support both).
- **4 wire-shape assumptions need live-backend verification**: product tax rate (defaults to 0), cart validation-error line attribution (renders as a banner, not per-line, since the real error shape doesn't carry a line id), order detail's payment/shipping-address fields (optional with safe defaults), Razorpay confirm response fields (defensively defaulted). Full detail in `spec/mobile/IMPLEMENTATION-NOTES.md`.
- **Razorpay's native-SDK field mapping (`order_id`, `amount`) is a best-effort inference** from reading the web storefront's code, not a live response — verify this first on an actual payment attempt, since a wrong field name breaks checkout silently. This is the one major flow never exercised on-device.
- **Tab bar drag, flick distance, haptics and the hide-on-scroll headers are unverified on a device** (built, type-checked, unit-tested, and the Android bundle was served to a phone, but not yet felt). Jest uses stubs for Gesture Handler / Reanimated / Worklets, so it checks the tab geometry and tap behaviour, not the gestures. `react-native-gesture-handler` 3.x labels the `Gesture.Pan()` builder as legacy; it bundles fine, but if the drag does not respond the newer `usePanGesture` hooks are the fallback.
- **Verified so far** (2026-12-18, SDK 58): `tsc --noEmit` 0 errors; Jest 81/81 (was 44); `npx expo-doctor` 20/20; Android dev bundle builds (~9.4 MB) and was served to a physical Android phone over ngrok against the deployed dev backend. Earlier (SDK 51, 2026-10-10/13): catalog browsing (search/filter/sort), cart (add/update/remove/gift options) and navigation across every screen were exercised on-device. Checkout has only been verified up to the payment screen rendering, not a completed payment.
