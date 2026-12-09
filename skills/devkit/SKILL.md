---
name: devkit
description: Set up or change devkit in a repository — the Go CLI (github.com/gstark/devkit, pinned via mise) that gives each git worktree a port slot, runs local servers (RustFS S3, LiveKit, generic command services) for dev and test suites, and clones a pristine Postgres database per worktree. Use when adding devkit to a repo, editing devkit.toml, wiring just dev / Procfile / test adapters / CI to devkit, debugging a devkit-started server, or when a repo still carries hand-written worktree, RustFS, or LiveKit scripts that devkit replaces.
---

# devkit

One binary plus a `devkit.toml` at the repo root. The source of truth for how
to adopt it is the guide built into the binary. Read it before changing
anything:

```sh
devkit docs adopting
```

It covers step-by-step adoption, the full `devkit.toml` field reference,
template variables, the database build-hook contract, and the gotchas the
first consumers hit, and it matches the installed version. `devkit --help`
and `devkit <command> --help` cover the flags. Without devkit on PATH, the
latest guide is at https://github.com/gstark/devkit/blob/main/doc/adopting.md,
and `mise install` in a repo that pins `github:gstark/devkit` installs it.

The guide carries a complete worked example. For a second one, look at any
repo that already has a `devkit.toml` at its root and the files it names.

## The three integration points

1. **`just dev`**: `eval "$(devkit env --format sh)"` before the process
   runner, and one Procfile line `services: devkit services up`.
2. **Test suites**: `devkit services start --profile test --ephemeral --owner <pid> --format json`
   before the app boots; apply BOTH `env` and `unset` from the JSON; stop with
   `devkit services stop <devkit_pid_file>` at exit.
3. **Worktrees**: justfile recipes `devkit db pristine`, `devkit setup`,
   `devkit complete`. The database build hook must create the database named
   by `DEVKIT_DATABASE` and preserve that name if it also evals `devkit env`.

## Rules that are easy to get wrong

- Shell scripts pass `--owner $$` to `services start`. A `$(...)` subshell
  exits at once and `--stale` would kill the servers.
- Never strip `DEVKIT_ENABLED_SERVICES` between `devkit env` and
  `devkit services up`; `up` trusts it over `skip_if_set`.
- Check what a preset exports against what the app reads. The rustfs preset
  exports `AWS_REGION`; an app that reads its region elsewhere unsets it with
  `AWS_REGION = ""` in `extra_env`.
- A profile that runs next to `just dev` must give services their own
  `default_port` or use `--ephemeral`, or the ports collide.
- Docker services need `container_name`; `stop` runs `docker stop` on it.
- In CI put the real binaries on PATH (`mise bin-paths`), not mise shims; a
  shim run from a temp dir finds no `mise.toml` and exits.
- Releases: tag `vX.Y.Z` and push the tag on its own; a tag pushed together
  with a workflow-adding commit does not trigger the Release workflow.
  Consumers pin `"github:gstark/devkit" = "X.Y.Z"` in `mise.toml`.

## Checklist after a change

```sh
devkit services doctor
devkit env
devkit services start --profile test --ephemeral --owner $$ --format json && devkit services stop tmp/devkit/test-$$.pids.json
```

Then a scratch worktree through `devkit setup` and `devkit complete`, each
test suite, and a live `just dev`.
