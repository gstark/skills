---
name: null-object-optional-arguments
description: Null Object pattern for optional function and callback arguments, which gives a no-op default instead of null checks. Use when writing or reviewing code with optional callbacks or options objects guarded by repeated null or undefined checks.
---

# SKILL: Null Object Pattern for Optional Function Initialization Arguments

## Overview

Use the **null object pattern** to provide safe, no-op defaults for optional function/callback arguments instead of repeatedly checking for `null` or `undefined`.

## Problem

```ts
function createLogger(options?: { onLog?: (msg: string) => void }) {
  // Littered with guards everywhere it's used
  if (options?.onLog) {
    options.onLog("started");
  }
}
```

## Solution

Define a null object (a no-op default) at the initialization boundary:

```ts
const noop = () => {};

function createLogger({ onLog = noop }: { onLog?: (msg: string) => void } = {}) {
  // Call unconditionally — the default is safe
  onLog("started");
}
```

## Guidelines

- **Define no-op defaults at the parameter level** using destructuring with defaults.
- **Match the expected interface** — the null object must be type-compatible (e.g., return neutral values like `0`, `""`, `[]`, `false` where needed).
- **Never use `null`** as a default when a no-op implementation works.
- For object interfaces, create a full null object:

```ts
interface Cache {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

const nullCache: Cache = {
  get: () => undefined,
  set: noop,
};

function createApp({ cache = nullCache }: { cache?: Cache } = {}) {
  cache.set("key", "value"); // always safe
}
```

## When to Use

- Optional callbacks (`onSuccess`, `onError`, `onLog`, etc.)
- Optional strategy/service objects (cache, logger, metrics)
- Any optional dependency where the consumer shouldn't care if it's provided

## When NOT to Use

- When the absence of a value is semantically meaningful and must be handled differently
- When you need to distinguish between "not provided" and "provided but empty"
