# Slate

Personal OLED dark-mode iOS media aggregator built with **Expo SDK 58**, **React Native**, **TypeScript**, and **Expo Router**. Developed on Windows and compiled into an unsigned `.ipa` via GitHub Actions (`macos-latest`) for sideloading.

## Features

- **Modular Provider Layer (`src/services/providers/`)** — Ships with the public Eporner API v2 (`video/search/` and `video/id/`) normalized into a shared `MediaItem` interface.
- **Hybrid Hardened Playback** — `react-native-webview` running in non-persistent `incognito` mode with domain-locked navigation, `window.open` / `target="_blank"` blocking, invisible overlay removal, cosmetic CSS hiding, **plus** a native iOS `WKContentRuleList` via Expo Config Plugin (`plugins/withSlateNative.js`).
- **Zero-Leak Privacy** — Synchronous native `UIApplicationWillResignActiveNotification` blackout/blur shield for the iOS App Switcher, optional Face ID / Touch ID + custom 4-digit Keychain-backed PIN lock with configurable re-lock timer, Incognito history toggle, and one-tap local data wipe.
- **OLED Native iOS UI** — 4 tabs (`Feed`, `Search`, `Library`, `Settings`), 1-column / 2-column toggle, custom local Collections, Watch History, and an immediate fullscreen auto-rotating Player with an auto-hiding floating HUD and live blocked-request shield counter.

## Local Development (Windows)

```powershell
npm install
npm run typecheck
npm test
npm run prebuild:ios   # verifies Expo config plugin & Xcode project generation locally
```

`ios/` is gitignored and generated fresh by `npx expo prebuild --platform ios --clean` in CI.

## Adding a New Provider

1. Create `src/services/providers/<provider>.ts` implementing `MediaProvider` (from `./types.ts`), including its `webViewPolicy` allowlist and optional CSS hide selectors.
2. Register the new provider inside `PROVIDERS` in `src/services/providers/registry.ts`.
3. The Feed and Search header switcher pill and Settings provider list pick it up automatically.

## Building & Sideloading `app-unsigned.ipa`

1. Push this repository to GitHub.
2. Open **Actions → Build Unsigned iOS IPA → Run workflow** (`workflow_dispatch`).
3. Optionally override `app_name` (default `Slate`) and `bundle_id` (default `com.personal.slate`).
4. Download the `slate-unsigned-ipa` artifact containing `app-unsigned.ipa`.
5. Re-sign and install with Feather, ESign, LiveContainer, or your Paid Apple Developer certificate.
