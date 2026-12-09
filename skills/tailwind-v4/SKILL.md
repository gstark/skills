---
name: tailwind-v4
description: Tailwind CSS v4 utility conventions, class ordering, spacing, gradients, theming, and layout patterns. Use when writing or reviewing Tailwind CSS classes in any frontend file (tsx, jsx, css, html, erb).
---

# Tailwind CSS v4

**NOTE:** Check the project for its Tailwind version first. If the project uses v3, a project-level rule will override these.

## Syntax

- Use `bg-linear-*` not `bg-gradient-*` (renamed in v4)
- Use `/opacity` syntax: `bg-red-500/60` not `bg-opacity-60`
- Use line-height modifiers: `text-base/7` not `leading-7`
- Use fixed line heights from spacing scale, not named values
- `bg-radial`, `bg-conic` for other gradient types
- Access theme values: `var(--color-red-500)`, `var(--radius-lg)`
- Extend theme via `@theme { --color-mint-500: oklch(...); }`
- Spacing calculations: `calc(100vh - --spacing(16))`
- Never use `@apply` — use CSS variables, `--spacing()`, or framework components

## Class Ordering

- Light mode first, then `dark:` variants
- `dark:` before other variants: `dark:hover:bg-gray-800`

## Layout & Spacing

- Always use `min-h-dvh` instead of `min-h-screen`
- Always use gap utilities for internal flex/grid spacing, never `space-x-*` or `space-y-*`
- Prefer `size-*` over separate `w-*` and `h-*` when equal
- Prefer top and left margins over bottom and right
- Use padding on parent containers instead of bottom margins on last child
- Only add breakpoint variants when values actually change

## Code Quality

- Check for redundant classes — remove unnecessary ones
- Don't add utilities to parents that you override in children
- Use nesting only when parent has its own styles
- Extract repeated patterns into framework components, not CSS classes
