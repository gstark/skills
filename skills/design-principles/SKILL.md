---
name: design-principles
description: General software design principles including backwards compatibility policy, composition over inheritance, separation of concerns, and single responsibility. Use when making architectural or structural decisions.
---

# Design Principles

## Backwards Compatibility

Don't unilaterally keep code for backwards compatibility — always ask first. If something is unused, delete it completely. No `_var` renames, no re-exports, no `# removed` comments.

## Composition Over Inheritance

Only inherit when the child truly "is-a" type of the parent. Don't inherit just to reuse methods — use composition instead.

## Separation of Concerns

Don't mix unrelated concepts in the same class. Each concept should have its own class.

## Single Responsibility

Each class should have one reason to change.
