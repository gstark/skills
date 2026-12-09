---
name: convex-auth
description: Convex backend rule that auth-derived data must be looked up server-side, never sent from the frontend. Use when working on Convex queries, mutations, or API handlers.
---

# Backend Owns Auth-Derived Data

The frontend must never send data the backend can derive from the authenticated user:

- **Convex:** Don't accept `placeId`, `profileId`, or other user-owned IDs as args. Look them up via `requireAuth` + profile query.
- **API handlers:** Don't accept serialized profile data, user settings, or other auth-derived content in request bodies. Query it server-side using the auth token (e.g., `ConvexHttpClient.setAuth(accessToken)`).

The frontend should send *intent* (e.g., `contextEnabled: true`), not *data the backend already has*.
