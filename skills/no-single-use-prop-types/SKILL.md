---
name: no-single-use-prop-types
description: "Never create a single-use type/interface just to type a component's props — inline the prop shape on the parameter. Use when writing or reviewing React/TSX component signatures."
---

# SKILL: No Single-Use Prop Types

## Rule

**NEVER** create a standalone `type` or `interface` whose only purpose is to type one component's props. Inline the object type directly on the destructured parameter.

This is a hard rule, not a preference. A `FooProps` type that is referenced exactly once — by `Foo` — is pure ceremony: it pushes the prop shape away from the signature, adds a name nobody needs, and makes the component harder to read in one glance.

## Always do this

```tsx
function UserCard({ name, email, onEdit }: { name: string; email: string; onEdit: () => void }) {
  ...
}
```

## NEVER do this

```tsx
// ❌ Single-use type — DELETE IT and inline the shape
type UserCardProps = {
  name: string;
  email: string;
  onEdit: () => void;
};

function UserCard({ name, email, onEdit }: UserCardProps) {
  ...
}
```

```tsx
// ❌ interface is no better — same violation
interface UserCardProps {
  name: string;
  email: string;
}

function UserCard({ name, email }: UserCardProps) { ... }
```

The `React.FC<UserCardProps>` form is the same violation wearing a different hat — inline it too.

## The only exceptions

Keep a named props type **only** when it genuinely earns its existence:

- **Reused.** The exact same shape types two or more components, or is imported elsewhere. (A type used once is never reused — by definition.)
- **Exported as public API.** A library/shared component whose props type consumers import.
- **Genuinely complex and shared.** The shape is built from generics, unions, or `extends` and naming it removes real duplication — not just to "give it a name."

If you can't point to a second reference site, there is no exception. Inline it.

## When reviewing / refactoring

If you see a `*Props` type or interface, check its references. If it has exactly one (the component itself), inline the shape onto the parameter and delete the type. Don't ask whether to remove single-use prop types — remove them.

## Why

- The prop contract lives **at the signature**, where it's read.
- One fewer name to invent, scroll to, and keep in sync.
- Makes the "is this reused?" question answerable instantly: a named type signals reuse; an inline type signals "local, single-use."
