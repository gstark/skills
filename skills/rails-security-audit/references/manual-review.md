# Manual review: the bugs scanners miss

Most real Rails breaches come from these classes. Scanners find few of them. Each section gives the question to answer, the searches that find the candidate sites, and what a pass looks like.

Run the searches from the Rails root. They use `rg` (ripgrep). Add the app's other request layers (Raxon routes, Grape, GraphQL, ActionCable channels, API engines under `engines/`) to every search path. `app/` alone is not enough.

The custom Semgrep rules in `config/semgrep/` flag many of the same sites. Their hits land in `semgrep.json` with rule ids that start with `rails-`.

## 1. Authorization (IDOR)

Question: can user A read or change a record that belongs to user B, or to another tenant, by changing an id?

1. List every entry point:
   - `bundle exec rails routes` (controllers)
   - the app's other route trees (for example `backend/routes/**`)
   - `rg -n 'class .*Channel' app/channels` (ActionCable)
   - `rg -n '^\s*mount ' config/routes.rb` (engines, admin dashboards, job UIs)
2. For each entry point, find the authorization call (`authorize`, `policy_scope`, a scoped association such as `current_user.projects.find`, or the app's own guard).
3. Find record lookups that use request ids directly:

   ```sh
   rg -n '\b[A-Z]\w*(::[A-Z]\w*)*\.(find|find_by!?|where)\(\s*(id:\s*)?params' app lib engines backend
   rg -n 'params\[:\w*_?ids?\]' app lib engines backend
   rg -n 'signed_id|find_signed' app lib engines backend
   ```

4. Check that every mounted admin UI (GoodJob, Sidekiq, Flipper, RailsAdmin, PgHero) sits behind an admin constraint.
5. Check background jobs that take an id from a request: the job must not trust the id more than the request did.

Pass: every entry point has a named authorization check, or a written reason why it is public. Write a request test for each one that a second user and a second tenant get 403 or 404.

## 2. Mass assignment

Question: can a user set a field that only the server or an admin may set?

```sh
rg -n 'permit!|to_unsafe_h|to_unsafe_hash' app lib engines backend
rg -n '\.permit\(' app lib engines backend
rg -n '\.(update|update!|create|create!|new|assign_attributes)\(\s*params\b' app lib engines backend
```

For every `permit` list, look for: `admin`, `role`, `roles`, `*_id` that sets ownership (`account_id`, `organization_id`, `user_id`, `tenant_id`), `plan`, `status`, `approved`, `verified`, `confirmed_at`, `price`, `amount`, `balance`, `credits`, and nested `*_attributes` that reach these on a child record.

Pass: every sensitive field is absent from user-facing permit lists, or the action is admin-only, or the server overwrites the value after assignment.

## 3. Business logic and race conditions

Question: can a user skip a step, repeat a step, or run two requests at the same time to get something they should not?

1. List multi-step flows: sign-up, invitation accept, checkout, approval, plan change, password reset, email change, data export.
2. For each step, check that the server verifies the previous step. The client state is not proof.
3. Find balance and quota changes:

   ```sh
   rg -n 'increment!|decrement!|update_column|update_columns|balance|credits|quota|remaining' app lib engines backend
   rg -n 'with_lock|lock!|lock\(|FOR UPDATE|advisory_lock' app lib engines backend
   ```

4. A read-then-write on a counter with no lock, no unique index, and no atomic SQL update is a race. Two parallel requests can both pass the check.
5. Find tokens that should be single-use (invites, password reset, magic links). Check that use and invalidation happen in one transaction.

Pass: each flow has a server-side state check per step, and each shared counter uses a lock, an atomic update, or a unique index.

## 4. Unsafe deserialization, file handling, and dynamic calls

Question: does request data reach a class lookup, a file path, a method name, a template, a deserializer, a raw SQL fragment, or an outbound URL?

```sh
# class lookup and dynamic dispatch
rg -n 'constantize|safe_constantize|const_get|\.send\(|public_send\(|\.try\(' app lib engines backend
# files
rg -n 'send_file|send_data|File\.(read|open|write|join)|IO\.|Rails\.root\.join\(|Pathname' app lib engines backend
# render with user input
rg -n 'render\s*\(?\s*(params|file:|inline:|template:|partial:\s*params)' app lib engines backend
# deserialization
rg -n 'YAML\.(unsafe_)?load|Marshal\.load|Oj\.load|JSON\.load|serialize\s+:' app lib engines backend
# raw SQL
rg -n 'find_by_sql|\.where\(\s*"[^"]*#\{|\.order\(\s*params|\.pluck\(\s*params|Arel\.sql|sanitize_sql' app lib engines backend
# outbound requests (SSRF)
rg -n 'URI\.open|Net::HTTP|Faraday|HTTParty|Down\.|RestClient|open-uri' app lib engines backend
# HTML output
rg -n 'html_safe|raw\(|safe_concat|sanitize\(' app lib engines backend
# redirects
rg -n 'redirect_to\s*\(?\s*(params|request\.referer)' app lib engines backend
```

For uploads (Active Storage, CarrierWave, Shrine): check the content-type allow-list, the size limit, SVG and HTML handling (stored XSS), image processing of untrusted files, and that served files use `Content-Disposition: attachment` when they are not images.

Pass: each site has an allow-list between the request and the sink, or the value cannot come from a request.

## 5. Configuration review

Read these files once per audit:

- `config/environments/production.rb`: `force_ssl`, `hosts`, `log_level`, `action_dispatch.trusted_proxies`.
- `config/initializers/*`: CORS origins (no `*` with credentials), session store and cookie flags, `filter_parameter_logging` (tokens, passwords, OTP codes), Content Security Policy, Rack::Attack or other rate limits.
- Auth library config (Devise, Rodauth, Sorcery): lockout, password length, session timeout, remember-me lifetime, email-change confirmation.
- `skip_before_action`, `skip_forgery_protection`, `protect_from_forgery with: :null_session`: list every action they cover.

## Turn the review into tests

For each authorization finding, write a failing request test first, then fix. Pundit's `verify_authorized` / `verify_policy_scoped` after-actions, or Action Policy's `verify_authorized`, make a missing check fail in tests.
