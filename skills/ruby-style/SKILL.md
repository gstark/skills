---
name: ruby-style
description: Ruby style conventions covering naming, idioms, require ordering, FactoryBot usage, StandardRB linting, and enum prohibitions. Use when writing or reviewing Ruby code.
---

# Ruby Style

## Naming

- `snake_case` for variables/methods, CamelCase for classes/modules, `ALL_CAPS` for constants

## Idioms

- Prefer safe navigation (`&.`) over `obj && obj.method`
- Prefer `if array.exclude?(x)` over `unless array.include?(x)`
- Prefer `compact_blank` over `compact` for NOT NULL database columns (empty strings vs nil)
- Never use `require_relative`
- Keep require statements in alphabetical order
- Never use ActiveRecord enum or postgres enum

## Dependencies

- Prefer existing gems in the Gemfile before adding new ones

## Testing

- Always use `FactoryBot.create` / `FactoryBot.build`, never the shorthand `create` / `build`

## Linting

- Run StandardRB (`bundle exec standardrb`) on any Ruby file you change or create
