# Explainer recipe: <project>

Confirmed by the user on <date>. Edit freely; /explain-branch reads this file before booting the app.

## Boot (branch)

- Command(s): `<e.g. just dev>`, run from the checkout root
- Ports: web `<3100>`, api `<3101>`
- Ready when: `curl -fsS http://127.0.0.1:<port>/<health>` returns 200
- First-run setup in a fresh checkout: `<e.g. pnpm install && bin/rails db:prepare>`

## Boot (base, second checkout)

- Ports: web `<3200>`, api `<3201>`
- Differences from the branch boot: `<e.g. PORT=3200 just dev, shares the dev database>`

## Sign in

- URL: `<…/login>`
- Safe seed accounts (local seed data only):
  - `<admin@example.test / password>`: role, what it can see
  - `<user@example.test / password>`: role, what it can see

## Flags and settings

- How to turn a flag on locally: `<e.g. bin/rails runner 'Flipper.enable(:x)'>`

## Browser automation

- Tool: `<T3 preview tools | repo Playwright (spa/node_modules) | puppeteer-core>`

## Teardown

- `<e.g. kill the foreground process; just stop>`

## Never

- Point at staging, preview or production.
