---
name: raxon-conventions
description: Raxon route DSL conventions and footguns for the DDS dashboard app — handle/handler return values, body param validation, enum enforcement, OpenAPI artifact regeneration, and gem source checkouts. Use when writing or editing Raxon routes (backend/routes/**), Raxon OpenApi declarations, or the raxon gem itself.
---

# Raxon conventions

Hard-won rules for the Raxon API framework in the DDS dashboard app. Verify against current gem source when something looks fixed; several bugs below were fixed upstream and the note says so.

## Gem source checkouts

Two local checkouts. They are not interchangeable.

- Edit and test in `~/dev/personal/raxon` (private). `bundle exec rspec`, `bundle exec standardrb`. Both need `export PATH="$HOME/.local/share/mise/shims:$PATH"`.
- The app's Gemfile tracks `gstark/raxon-public` (the published mirror). A change is not usable until it lands there and is pushed.
- Ship to the app: edit private repo → publish to raxon-public → push → `bundle update raxon` in the app.

## Handler return values (`handle` vs `handler`)

- `handle` makes the block's return value the response body. Understand every possible return value of the block; anything unexpected silently becomes the body.
- `handler` gives you the `response` out-parameter. Keep it only where the response object is genuinely needed: CSV/redirect/HTML responses, or conditional overwrites under a lock.
- `response.error` does NOT halt. Code after it keeps running and a later `response.ok` wins. Use `response.halt code:, body:` for early error exits, or `next Raxon::Outcome.new(status, body, {})` when `next` escapes the handler.
- Keep `response.halt` in `before` blocks and helper methods. There is no return-value path there.
- Converting a `halt` to `next` inside a `transaction do` block changes rollback semantics: halt raised and rolled back; `next` returns and commits. Check what the guarded branch persisted before converting.
- A route that declares two 2xx responses makes a plain return raise. Return `Raxon::Outcome` explicitly. When grepping for this, match symbol statuses too, not just 3-digit codes.
- `response.created` needs a declared 201. With no declared 2xx, `handle` falls back to 200 silently.
- `Raxon::Outcome.ok`/`.created` take the body positionally. `Outcome.ok(a: 1)` parses as keyword args and raises. Brace the hash: `Outcome.ok({a: 1})`.
- 202-style early accept: use `response.halt`.

## Where named schemas live

- Hand-declared components (`OpenApi.component "Lms::TeamSummary", ...`) live in `engines/<engine>/app/resources/api/v1/resources/<engine>/*_components.rb`. Example: `engines/lms/app/resources/api/v1/resources/lms/team_components.rb`. One exception: `engines/legal-docs/.../resources/legal_document_components.rb` has no `<engine>/` folder.
- Components built from an Alba resource (`OpenApi.from_resource`) live in the matching `*_resource.rb`, in `app/resources/api/v1/resources/` or the engine's equivalent.
- To find a schema by name: `rg 'component "Lms::TeamSummary"' engines app`.

## Body and parameter declarations

- `parameters.define ..., in: :body` raises at load. Use `body type: :object do |body| ... end`.
- `body.property` defaults `required: true` (the opposite of `parameters.define`). Previously-optional fields start 400ing unless you add `required: false`.
- A property that a client can send as explicit JSON `null` needs `nullable: true`, or validation 400s before the handler ever runs (SPA forms send unset numerics as null). Do not put `:null` in a union type; use `nullable: true`.
- Declared `enum`/`allowable_values` are ENFORCED on request AND response, globally. Do not hand-roll `include?` checks for declared enums. Migrating a hand-rolled check changes the error shape from custom 422 to framework 400.
- Required query params are enforced → 400 (legacy Rails handlers often 422'd).
- `type: "ComponentName"` is rejected; use `type: :object, as: "Name"`. No ActiveRecord classes as types.
- A nested route with a static segment after the dynamic one (`__id__/publish/post.rb`) needs an explicit `path_param :id`, or `request.params[:id]` is nil.
- Raxon symbolizes JSON bodies. Services that expect string keys need `deep_stringify_keys`.
- A request body (or nested body property) declared via `as: "Component"` used to skip ParamResolver's undeclared-key stripping: unknown keys flowed through to `request.params` (proven: `deleted_at` reached the model). Fixed upstream 2026-08-28 (`RequestBodyResolver`): `as:` bodies now inline the component's properties and validate/strip/coerce exactly like inline declarations, and properties marked `read_only: true` are stripped from params (`from_resource`/`from_table` mark `id`/`created_at`/`updated_at`/`deleted_at` automatically). Until the app bundles a gem version with that fix, keep declaring body properties inline; the fallback for sharing a body schema is a schema-building method on `Raxon::HandlerHelpers` in the resource's `all.rb` (all.rb files always load before route files; helpers load too late for route-load-time constants). NOTE: an `as:` body under the fixed gem is validated strictly — a component's non-read_only properties default `required: true`, and an unknown `as:` component raises at first request.
- Client IP is `request.rack_request.ip`, not `remote_ip`.
- No autoloaded app constants at route-file top level; routes load before Zeitwerk. This is also why `represents`/`register_representation` cannot be used.

## Response bodies and serialization

- Response validation runs against the pre-serialization Ruby hash. Serialize datetimes with `.iso8601` when declared `:string`; `:datetime`/`:date` types accept Time/Date objects (TEMPORAL union, fixed 2026-07-23).
- `config.body_serializer` coerces Alba resources recursively anywhere in the body. Return bare `Resource.new(x)`; do not add `.to_h`. Keep `.serializable_hash` calls inside Alba resource attribute blocks so each resource stays self-contained.
- A nested Alba resource that escapes coercion 500s in `JSON.generate` with `undefined method 'keys' for JSON::Ext::Generator::State`.
- Undeclared statuses are unvalidated. A 422 halt on a route with no declared 422 passes through silently.
- Response validation is on (`:error_response`) outside production via the initializer; the gem default is off.

## Streaming

Raxon cannot stream. SSE endpoints are plain Rails controllers with `ActionController::Live`, routed in host `config/routes.rb`. Raxon middleware falls through to Rails for unmatched paths, so both coexist.

## OpenAPI artifacts

- One command generates everything: `rails openapi:generate` → `doc/apidoc/api.{json,html}`, `spa/src/types/openapi.d.ts`, and `spa/src/schemas/openapi-schemas.ts` (zod). Never hand-write openapi.d.ts or the zod schemas.
- `openapi:watch` regenerates against the currently checked-out branch. Mass deletions of a feature that exists on the branch = stale watcher output from another branch. Restore with `git checkout -- <generated files>`; do not commit.
- Run `openapi:generate` once at the END of a multi-step conversion. Verify doc stability by dumping `Raxon::OpenApi::DSL.to_open_api` before and after.

## Known gem bug (check before working around)

Array body params with component `$ref` items (`type: :array, of: "Some::Component"`) once request-validated items as strings. Fixed for response schemas 2026-07-23; if a valid object array 400s, check `PropertySchemaBuilder` before adding workarounds.

## Testing

- Run engine tests from the app root: `rails test engines/<name>/test`. Never `cd` into the engine.
- Dev boot needs valid AWS SSO; `RAILS_ENV=test` works without it for `openapi:generate` and `rails runner`.
