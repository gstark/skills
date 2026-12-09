---
name: dds-frontend
description: DDS frontend patterns for React, TanStack Router, XState, component extraction, className merging, icons, API types, and data loading. Use when working on DDS SPA frontend code in spa/.
---

# DDS Frontend (React / TanStack Router)

## Tailwind Version

This project uses Tailwind CSS **v4** (CSS-first config — no `tailwind.config.cjs`):

- Theme lives in `spa/src/index.css` under `@theme`; runtime theme values come from CSS variables in `spa/src/styles/themes/`
- Use v4 names: `bg-linear-*` (not `bg-gradient-*`), `shadow-xs`/`shadow-sm` (old `shadow-sm`/`shadow`), `rounded-xs`/`rounded-sm`, `outline-hidden` (old `outline-none`), `ring-3` (old `ring`)
- Important modifier is a suffix: `m-0!` NOT `!m-0`
- `bg-opacity-*` is gone — use slash opacity (`bg-black/60`)
- Custom utilities are defined with `@utility` in `index.css`

## Route + Component Pattern

Keep route files thin — only `createFileRoute` + `loader` + `RouteComponent` bridge. All UI logic lives in `@/components/<feature>/`.

When adding a new page:

1. Route file in `spa/src/routes/` — URL concerns only
2. Rendering component in `spa/src/components/<feature>/`
3. Query helper in `spa/src/queries/<feature>/`

Use the SPA Plop generator (`list-page`) as scaffolding, then replace stub types with generated OpenAPI types and move data fetching into the route loader.

## Data Loading

Load shared data at the route level using loaders. Components receive pre-loaded data via `useLoaderData` — never fetch their own initial data. Use `Promise.all()` for independent API calls.

## Component Extraction

- Extract to **local function components** in the same file, not nested render functions
- Each local component gets **explicit props** — no closing over parent state

## Class Name Merging

Always use `twMerge` instead of string interpolation for className.

## Icons

- Defined in `spa/src/constants/icons.ts` as Font Awesome class strings
- Don't reuse an icon ID across semantically different buttons — create a new entry

## API Types

Never create TypeScript types manually for API responses. Update the OpenAPI spec, run `bin/rails openapi:generate`, import generated types.

## Frontend vs Backend Visibility

Match frontend visibility to backend authorization. If the backend returns data, show it.

## API Design for Detail Views

Include related data in the parent API response rather than N separate frontend requests.

## RichMarkdown

Never import `react-markdown` directly in `src/`. Always use `RichMarkdown` from `@dds/dental-ai-components`.

## XState Machine Patterns

See [XSTATE.md](XSTATE.md) for detailed XState v5 patterns.
