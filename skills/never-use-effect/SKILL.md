---
name: never-use-effect
description: Avoid useEffect in React. Use when writing or reviewing React code that reaches for useEffect, to pick a derived value, event handler, data loader, useSyncExternalStore, or useRef instead.
---

## Avoiding `useEffect`

`useEffect` is almost always the wrong solution. It is a last resort, not a
default tool. Before writing any `useEffect`, you MUST exhaust every alternative
and be able to justify why none of them work.

### Required alternatives to evaluate first (in order):

1. **Derived / computed values** — Can this be calculated inline or with
   `useMemo`? If the value is derived from existing state or props, compute it
   — never sync it with an effect.

2. **Event handlers** — Is this triggered by a user action? Put the logic
   directly in the handler (`onClick`, `onSubmit`, etc.).

3. **Data fetching** — Use TanStack Query, SWR, or the framework's data loading
   primitives (Next.js/React Router loaders). Never fetch in `useEffect`.

4. **`useSyncExternalStore`** — For subscribing to any external store or
   browser API that exposes a subscribe pattern.

5. **`useRef`** — For tracking mutable values that don't need to trigger
   re-renders, or for storing instance-like values across renders.

6. **Lazy initialization** — For one-time setup, prefer `useState(() => init())`
   or module-level singletons over an effect that runs on mount.

7. **React Query / state machines** — For complex async workflows, prefer
   explicit state machines or a query library over chained effects.

### If and only if `useEffect` is truly necessary:

You MUST add a comment block directly above the `useEffect` that:
- States why `useEffect` is the only viable option here
- Lists each alternative you considered and why it was ruled out
- Names the external system being synced (effects exist only to sync with
  external systems: the DOM, WebSockets, third-party libraries, etc.)

Example format:

// useEffect justification:
// - Purpose: Sync the MapboxGL instance position with the `center` prop
// - External system: Mapbox GL JS (non-React, imperative DOM library)
// - Derived value: Not applicable — this is a command, not a computation
// - Event handler: Not applicable — this must respond to prop changes, not
//   user events
// - useSyncExternalStore: Mapbox does not expose a subscribe interface
// - useRef: Ref alone cannot trigger the imperative map.setCenter() call
//   when `center` changes
useEffect(() => {
  mapRef.current?.setCenter(center);
}, [center]);

### Absolute rules:

- NEVER use `useEffect` to set state in response to other state changing
- NEVER use `useEffect` to fetch data on mount
- NEVER use `useEffect` to sync one state variable to another
- NEVER use `useEffect` to respond to user events
- If you find yourself writing `useEffect`, stop and reconsider the architecture
