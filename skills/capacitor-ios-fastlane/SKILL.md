---
name: capacitor-ios-fastlane
description: Set up command-line iOS builds and App Store / TestFlight uploads for a Capacitor app using fastlane. Use when the user wants to build and push an iOS app from the terminal, configure fastlane, set up match for code signing, automate TestFlight or App Store releases, or "replicate" an existing iOS release setup in a new Capacitor project.
---

# Capacitor iOS release via fastlane

Goal: give a Capacitor app a reproducible, command-line path to build a signed
`.ipa` and upload it to **TestFlight** (`beta`) or the **App Store** (`release`),
with code signing handled by [fastlane match](https://docs.fastlane.tools/actions/match/)
(certs + provisioning profiles stored in a private git repo, shared across machines).

This produces four files under the Xcode project directory (`<web>/ios/App/`):
`Gemfile`, `fastlane/Appfile`, `fastlane/Matchfile`, `fastlane/Fastfile`; plus
npm scripts and `.gitignore` entries.

## When to use

- "Set up fastlane for the iOS app" / "build and push to App Store from the CLI"
- "Replicate our iOS release setup in this new app"
- Adding TestFlight/App Store automation to a Capacitor (or plain Xcode) project

## Gather these facts first

Inspect the project and confirm with the user — never guess identifiers:

| Fact | How to find it |
|---|---|
| Xcode project dir | usually `<webRoot>/ios/App/App.xcodeproj` (Capacitor default) |
| **Scheme** | `xcodebuild -list -project App.xcodeproj` — Capacitor's default scheme is `App` |
| **Bundle id** | `grep PRODUCT_BUNDLE_IDENTIFIER App.xcodeproj/project.pbxproj` (e.g. `com.acme.app`) |
| App name | from `capacitor.config.ts` `appName`, or ask |
| **Developer Portal team id** | Apple Developer → Membership (10-char, e.g. `A1B2C3D4E5`) |
| **App Store Connect team id** | numeric `itc_team_id` (only needed if the account has multiple ASC teams) |
| Apple ID | the developer account login email |
| Web build + sync commands | e.g. `pnpm build` / `npm run build`, then `cap sync ios` |

Two decisions that change the output — **ask the user**:

1. **match cert storage** — reuse an existing certificates git repo (one match
   repo can hold profiles for many bundle ids on the same team) or create a new
   private repo. Whoever runs setup needs SSH/write access to it.
2. **App Store Connect record** — does the app already exist in ASC? If not,
   include the `create_app` lane (uses `produce`) to register it.

## Prerequisites

- macOS with Xcode + command line tools: `xcode-select --install`
- fastlane (Homebrew `brew install fastlane`, or the bundled Gemfile below)
- The match certificates git repo exists and the operator can push to it

## Files to create

All paths are relative to the Xcode project dir (`<web>/ios/App/`).

### `Gemfile`

```ruby
source "https://rubygems.org"

gem "fastlane"
```

### `fastlane/Appfile`

Replace the placeholders. Omit `itc_team_id` if the account has a single ASC team.

```ruby
app_identifier("com.acme.app")   # bundle id
apple_id("you@example.com")      # Apple Developer account login

itc_team_id("0000000")           # App Store Connect team id (optional)
team_id("A1B2C3D4E5")            # Developer Portal team id
```

### `fastlane/Matchfile`

```ruby
git_url("git@github.com:YOUR_ORG/ios-certificates.git")  # private certs repo
storage_mode("git")
type("appstore")                 # default; appstore | adhoc | enterprise | development
app_identifier("com.acme.app")
username("you@example.com")
```

### `fastlane/Fastfile`

Substitute `APP_NAME`, `SCHEME`, `BUNDLE_ID`, and the `SKU` throughout. The
profile env var that match exports is named
`sigh_<BUNDLE_ID>_appstore_profile-name` — keep it in sync with the bundle id.

```ruby
default_platform(:ios)

platform :ios do
  # ---- Setup (run once / per new machine) ----

  desc "Create app in App Store Connect (run once for new apps)"
  lane :create_app do
    produce(
      app_name: "APP_NAME",
      language: "English",
      app_version: "1.0",
      sku: "BUNDLE_ID.001",
      enable_services: { push_notification: "on" }  # drop if no push
    )
  end

  desc "Sync certificates and provisioning profiles via match"
  lane :sync_certs do
    match(type: "appstore")
    match(type: "development")
  end

  desc "Full setup for a new developer machine"
  lane :setup do
    sync_certs
  end

  # ---- Development ----

  desc "Register a new device and refresh provisioning profiles"
  lane :add_device do |options|
    register_devices(devices: { options[:name] => options[:udid] })
    match(type: "development", force_for_new_devices: true)
    match(type: "appstore", force_for_new_devices: true)
  end

  # ---- Release ----

  desc "Push a new beta build to TestFlight"
  lane :beta do
    _build_signed
    upload_to_testflight(skip_waiting_for_build_processing: true)
  end

  desc "Push a new release build to the App Store"
  lane :release do
    _build_signed
    upload_to_app_store(skip_metadata: true, skip_screenshots: true)
  end

  # Shared: fetch profile, force manual signing, bump build, archive
  private_lane :_build_signed do
    match(type: "appstore", readonly: true)

    update_code_signing_settings(
      use_automatic_signing: false,
      path: "App.xcodeproj",
      team_id: CredentialsManager::AppfileConfig.try_fetch_value(:team_id),
      profile_name: ENV["sigh_BUNDLE_ID_appstore_profile-name"],
      code_sign_identity: "iPhone Distribution"
    )

    increment_build_number(xcodeproj: "App.xcodeproj")

    build_app(
      scheme: "SCHEME",
      export_options: {
        provisioningProfiles: {
          "BUNDLE_ID" => ENV["sigh_BUNDLE_ID_appstore_profile-name"]
        }
      }
    )
  end
end
```

> The release lanes flip the Xcode project to **manual** signing so match's
> profile is used; this rewrites `project.pbxproj` on every run. That's expected.
> If the project is currently on Automatic signing, mention this to the user.

### npm scripts (in the web package's `package.json`)

Chain the web build → Capacitor sync → fastlane lane so it's one command. Adjust
`pnpm`/`npm`/`yarn` and the build command to the project:

```jsonc
"ios:build":   "pnpm build && cap sync ios",
"ios:beta":    "pnpm ios:build && cd ios/App && bundle exec fastlane beta",
"ios:release": "pnpm ios:build && cd ios/App && bundle exec fastlane release"
```

### `.gitignore` (in `ios/`)

```gitignore
# fastlane
App/fastlane/report.xml
App/fastlane/Preview.html
App/fastlane/test_output
App/fastlane/README.md
App/*.ipa
App/*.dSYM.zip
App/push_certs
App/vendor
App/.bundle
```

## Verify before handing off

From the Xcode project dir, confirm the config parses and lists every lane —
this catches typos without touching Apple's servers:

```bash
fastlane lanes   # expect: create_app, sync_certs, setup, add_device, beta, release
```

## One-time operator steps (the user runs these — interactive, hit Apple)

From `<web>/ios/App/`:

1. `bundle install` — install the pinned fastlane.
2. `bundle exec fastlane create_app` — register the app in ASC *(only if it didn't exist)*.
3. `bundle exec fastlane setup` — pull/create certs into the match repo (needs repo access + Apple login / 2FA).

Then ongoing, from the web package: `pnpm ios:beta` (→ TestFlight) or
`pnpm ios:release` (→ App Store).

## Notes & gotchas

- **Auth**: the above uses interactive Apple ID login (2FA). For unattended CI,
  switch to an App Store Connect **API key** (`app_store_connect_api_key` +
  `api_key` passed to match/pilot/deliver) so there's no 2FA prompt.
- **match readonly**: release lanes use `readonly: true` so a CI/dev run never
  mutates the certs repo; the initial `setup` run (without readonly) creates them.
- **Push certs**: if the app uses push notifications, a `pem` lane can generate
  the APNs certificate; otherwise drop `enable_services` from `create_app`.
- **Build number collisions**: `increment_build_number` bumps locally. If builds
  come from multiple machines/CI, prefer `latest_testflight_build_number` + 1, or
  a CI-provided number, to avoid "build already exists" rejections.
- Keep the bundle id consistent across Appfile, Matchfile, Fastfile, and the
  `sigh_<bundle>_appstore_profile-name` env var — a mismatch is the most common
  failure.
