---
name: typescript-conventions
description: TypeScript conventions for vitest imports, it.each type annotations, recursive type workarounds, and package management. Use when writing or reviewing TypeScript/TSX files.
---

# TypeScript Conventions

## Vitest Globals

Test files must explicitly import vitest globals (`describe`, `it`, `expect`, `beforeEach`, `afterEach`, `vi`) — `tsgo` doesn't recognize auto-injected globals.

## `it.each` Type Annotations

`it.each` callback parameters need explicit type annotations — `tsgo` can't infer types from the test data array.

## Recursive Conditional Types

When a library uses deeply recursive conditional types that `tsgo` can't resolve (e.g., XState `matches()`), create a simple typed wrapper function rather than using `as any` at every call site.

## Dependencies

Prefer existing packages in package.json before adding new ones.

## Top-Level Declaration Order

This repo enforces `@dds/declaration-order` for most TypeScript/TSX files.
When inserting or rearranging top-level declarations, use this order:

1. exported functions
2. exported constants
3. exported types
4. local functions
5. local constants
6. local types

Imports remain at the top.

Rule-disabled exceptions in this repo:
- `convex/**/*.ts`
- `src/routes/**/*.{ts,tsx}`
- `**/ui/**/*.{ts,tsx}`
- `packages/*/src/index.ts`

