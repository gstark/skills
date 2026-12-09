---
name: convex-static-hosting
description: Host a built SPA's static assets directly from a Convex deployment using @convex-dev/static-hosting — serving the app at https://<deployment>.convex.site with SPA fallback, hashed-asset caching, and CLI-driven uploads. Use when the user wants to deploy/serve a frontend (Vite, React, TanStack, etc.) from Convex itself instead of a separate static host (Netlify/Vercel/S3), mentions static-hosting, registerStaticRoutes, exposeUploadApi, convex.site asset serving, or "host the frontend in Convex."
---

# Convex Static Hosting

Serve a built SPA's assets straight from a Convex deployment via the
`@convex-dev/static-hosting` component. The app is served from the deployment's
HTTP-actions domain (`https://<deployment>.convex.site`); assets are uploaded by
the static-hosting CLI on deploy and old ones are garbage-collected.

## When to Use

- Hosting a built frontend (Vite/React/TanStack/etc.) from Convex instead of a
  separate static host.
- Wanting one deploy that ships backend + frontend together.

## When Not to Use

- You need a CDN with edge caching, custom domains/redirects, or SSR — use a
  dedicated host (Vercel/Netlify/Cloudflare).
- The frontend is large and latency-sensitive across regions.

## Setup (4 files + scripts)

Assumes a Convex app with a built frontend at some `dist/` dir (e.g.
`apps/web/dist`).

### 1. Install

```bash
npm i @convex-dev/static-hosting   # or pnpm add / yarn add
```

### 2. Register the component — `convex/convex.config.ts`

```ts
import { defineApp } from "convex/server";
import staticHosting from "@convex-dev/static-hosting/convex.config";

const app = defineApp();
app.use(staticHosting);
export default app;
```

### 3. Serve the app — `convex/http.ts`

```ts
import { registerStaticRoutes } from "@convex-dev/static-hosting";
import { httpRouter } from "convex/server";
import { components } from "./_generated/api";

const http = httpRouter();

// spaFallback routes unknown paths to index.html so client-side
// (TanStack/React Router) routes resolve. Hashed assets get long-term
// caching; HTML stays fresh via ETag.
registerStaticRoutes(http, components.selfHosting, { spaFallback: true });

export default http;
```

### 4. Expose upload/GC + deployment APIs — `convex/staticHosting.ts`

```ts
import { exposeUploadApi, exposeDeploymentQuery } from "@convex-dev/static-hosting";
import { components } from "./_generated/api";

// Internal functions the static-hosting CLI drives during deploy — callable
// only via `convex run` or other Convex functions, never from the public client.
export const {
  generateUploadUrl,
  generateUploadUrls,
  recordAsset,
  recordAssets,
  gcOldAssets,
  listAssets,
} = exposeUploadApi(components.selfHosting);

// Optional: clients can subscribe to this for live-reload after a new deploy.
export const { getCurrentDeployment } = exposeDeploymentQuery(components.selfHosting);
```

### 5. Deploy scripts — `package.json`

```json
{
  "scripts": {
    "deploy:prod": "static-hosting deploy -d apps/web/dist",
    "deploy:prod:static": "static-hosting upload --prod -d apps/web/dist"
  }
}
```

- `deploy` = deploy Convex backend (`convex deploy`) **then** upload assets. Use
  for a full release.
- `upload` = upload assets only (skips backend). Flags: `--prod` / `--dev`
  (default dev), `-d <dir>` to point at the built output, `--build` to run the
  frontend build first.

## Critical Gotcha: the component name is `selfHosting`, not `staticHosting`

In `convex.config.ts` the import is aliased `staticHosting`, but the component's
internal name is fixed as **`selfHosting`**. So every reference is
`components.selfHosting` regardless of the import alias. Using
`components.staticHosting` will fail. Confirm in `convex/_generated/api.d.ts`:

```ts
selfHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"selfHosting">;
```

## Deploy & Verify

1. Build the frontend so `dist/` exists (`npm run build`, or use `--build`).
2. The deployment must have **HTTP actions enabled** — i.e. the Convex backend
   must already be deployed. The error "This Convex deployment does not have HTTP
   actions enabled" means run `convex deploy`/`convex dev` first.
3. Run the deploy script, then open `https://<deployment>.convex.site`.

## Security

The upload API is **internal functions** — reachable only via `convex run` or
other Convex functions, never the public client. Unauthorized users cannot
upload to your site even if they know the function names.
