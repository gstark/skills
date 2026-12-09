---
name: raxon-migration
description: Use when migrating a Rails controller to Raxon file-based routing. Triggers include "migrate X to raxon", "convert X controller", or working through doc/raxon-migration-status.md
---

# Raxon Controller Migration

Migrate Rails API controllers to Raxon file-based routing with zero downtime.

## Workflow

```dot
digraph migration {
    rankdir=TB;
    node [shape=box];

    start [label="1. SELECT controller from\ndoc/raxon-migration-status.md" shape=ellipse];
    read [label="2. READ Rails controller\n(source of truth for logic)"];
    ref [label="3. CHECK old raxon branch\nfor syntax patterns only"];
    create [label="4. CREATE Raxon routes\nbackend/routes/api/v1/<name>/"];
    spec [label="5. UPDATE request specs\nDirect paths + raxon_sign_in"];
    test [label="6. RUN specs\nbundle exec rspec spec/requests/..."];
    pass [label="All pass?" shape=diamond];
    remove [label="7. REMOVE Rails artifacts\nroutes.rb + controller file"];
    verify [label="8. VERIFY full suite\nbundle exec rspec"];
    lint [label="9. LINT\nstandardrb + npm lint"];
    status [label="10. UPDATE migration status\ndoc/raxon-migration-status.md"];
    done [label="Done" shape=ellipse];

    start -> read -> ref -> create -> spec -> test -> pass;
    pass -> remove [label="yes"];
    pass -> create [label="no - fix"];
    remove -> verify -> lint -> status -> done;
}
```

## Quick Reference

| Rails Pattern | Raxon Equivalent |
|---------------|------------------|
| `params[:key]` | `request.params[:key]` |
| `render json:` | `response.body =` |
| `head :no_content` | `response.code = :no_content` |
| `before_action :authenticate_account!` | Handled by `all.rb` automatically |
| `authorize Record, :action?` | `authorize!(Record, :action?, response)` |
| `render json: {errors:}, status: :unprocessable_entity` | `response.code = :unprocessable_entity; response.body = {errors:}` |

## File Structure Convention

```
backend/routes/api/v1/<controller_name>/
├── get.rb           # index action
├── post.rb          # create action
└── __id__/
    ├── get.rb       # show action
    ├── patch.rb     # update action
    └── delete.rb    # destroy action
```

Path parameters use double underscore wrapper: `__id__`, `__slug__`, `__checklist_run_id__`

This avoids shell escaping issues (the older `$id` syntax required escaping in bash).

## Route File Template

```ruby
# HTTP_METHOD /api/v1/<path>
#
# Brief description of what this endpoint does.

Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.description "What this endpoint does"

  # Query/path parameters
  endpoint.parameters do |params|
    params.define :filter, type: :string, in: :query, description: "Filter description"
  end

  # For POST/PATCH - request body
  endpoint.request_body type: :object, required: true do |body|
    body.property :name, type: :string, required: true
  end

  # Response definitions for OpenAPI
  endpoint.response 200, type: :array, of: "ResourceName"
  # Or for objects:
  endpoint.response :created, type: :object, as: "ResourceName"

  # Error responses
  endpoint.exception_error  # Standard 422 with errors array

  endpoint.handler do |request, response|
    # Authentication is handled by all.rb automatically
    # Add authorization if needed:
    authorize!(ModelClass, :action?, response)

    # Business logic here
    records = Current.organization.records.where(...)

    response.body = ::Api::V1::Resources::RecordResource.new(records).to_json
  rescue ActiveRecord::ActiveRecordError => e
    render_exception_error(e, response)
  end
end
```

## Spec Migration Pattern

**Before (Rails):**
```ruby
sign_in account
get api_v1_things_path
```

**After (Raxon):**
```ruby
include RaxonHelpers

raxon_sign_in(account)
get "/api/v1/things"
```

Key changes:
- Use direct paths, not route helpers
- Use `raxon_sign_in(account)` instead of `sign_in`
- Include `RaxonHelpers` module

## Checklist

- [ ] Read Rails controller on main (source of truth)
- [ ] Check `git show raxon:backend/routes/api/v1/<name>/` for syntax patterns
- [ ] Create directory: `backend/routes/api/v1/<controller_name>/`
- [ ] Create route file for each action (get.rb, post.rb, etc.)
- [ ] Include proper OpenAPI annotations (parameters, request_body, response)
- [ ] Update request spec to use direct paths and `raxon_sign_in`
- [ ] Run: `bundle exec rspec spec/requests/api/v1/<name>_spec.rb`
- [ ] Remove route from `config/routes.rb`
- [ ] Delete controller file from `app/controllers/api/v1/`
- [ ] Run: `bundle exec rspec` (full test suite)
- [ ] Run: `bundle exec standardrb`
- [ ] Run: `npm --prefix spa run lint`
- [ ] Update `doc/raxon-migration-status.md` - mark `[x]` complete

## Reference Commands

```bash
# View old branch patterns (syntax reference only, not logic)
git show raxon:backend/routes/api/v1/tags/get.rb

# List all migrated routes in old branch
git ls-tree -r raxon --name-only | grep "^backend/routes"

# View helpers
git show raxon:backend/helpers/authentication.rb
```

## Common Patterns

### Index with filtering
```ruby
endpoint.handler do |request, response|
  records = Current.organization.records
    .ransack(name_cont: request.params[:filter])
    .result
    .order(:name)

  response.body = ::Api::V1::Resources::RecordResource.new(records).to_json
end
```

### Create with validation errors
```ruby
endpoint.handler do |request, response|
  record = Current.organization.records.new(
    name: request.params[:name]
  )

  if record.save
    response.code = :created
    response.body = ::Api::V1::Resources::RecordResource.new(record).to_h
  else
    response.code = :unprocessable_entity
    response.body = {errors: record.errors.full_messages}
  end
rescue ActiveRecord::ActiveRecordError => e
  render_exception_error(e, response)
end
```

### Conditional caching (api_stale?)
```ruby
# Rails pattern - skip if client cache is fresh
return unless api_stale?(:records, :related_records)

# Raxon - implement with ETag header if needed
# Most migrations can skip this and always return fresh data
```

### Early return with validation error
```ruby
endpoint.handler do |request, response|
  record = Model.find_by(id: request.params[:id])

  unless record
    response.code = :unprocessable_entity
    response.body = {error: "Record not found"}
    response.halt  # Required! Raises exception to stop processing
  end

  # Continue with valid record...
  response.body = ::Api::V1::Resources::RecordResource.new(record).to_json
end
```

## Custom Authentication (Non-Session Routes)

Routes that use custom authentication (e.g., API keys, webhook tokens) instead of session-based auth need to opt out of the standard `all.rb` authentication.

### Create an `all.rb` in the route directory

```ruby
# backend/routes/api/v1/vapi_ai_tools/all.rb
#
# Opt out of standard session authentication for this route tree.
# Routes handle their own authentication (e.g., X-Vapi-Secret header).

Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.metadata do |request, response, metadata|
    metadata[:unauthenticated] = true
  end
end
```

### Key points:
- The `metadata` block runs BEFORE `before` blocks in the hierarchy
- Parent `all.rb` (at `/api/v1/`) checks `metadata[:unauthenticated]` to skip session auth
- Your handler then implements custom authentication logic
- Access headers via `request.rack_request.get_header("HTTP_X_CUSTOM_HEADER")`

### Example: Token-based authentication

```ruby
endpoint.handler do |request, response|
  token = request.rack_request.get_header("HTTP_X_API_TOKEN")

  unless token.present?
    response.code = :unauthorized
    response.body = {error: "Missing authentication"}
    response.halt
  end

  session = TokenSession.find_active_by_token(token)

  unless session
    response.code = :unauthorized
    response.body = {error: "Invalid or expired token"}
    response.halt
  end

  # Set Current context for downstream code
  Current.account = session.account
  Current.organization = session.organization

  # ... rest of handler
end
```

## Skipping Request Body Validation

When the request body has complex/dynamic structure (like webhook payloads), omit the `endpoint.request_body` definition and parse JSON manually:

```ruby
# No endpoint.request_body definition - parse manually

endpoint.handler do |request, response|
  json_body = begin
    JSON.parse(request.rack_request.body.read)
  rescue JSON::ParserError
    {}
  end

  # Use json_body...
end
```

**Note:** Raxon validates JSON at the middleware level. Malformed JSON returns 400 Bad Request before reaching your handler. This is intentional and more correct than the Rails pattern of silently returning empty hash.

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Using route helpers in specs | Use direct string paths: `"/api/v1/things"` |
| Forgetting `authorize!` | Check Rails controller for `authorize` calls |
| Missing OpenAPI response types | Add `endpoint.response` for each status code |
| Using `sign_in` in specs | Use `raxon_sign_in(account)` with `RaxonHelpers` |
| Using `return` for early exit | Use `response.halt` - raises exception to stop processing |
| Not running full test suite | Always run `bundle exec rspec` before committing |
| Setting `metadata` in route file without parent `all.rb` | Create `all.rb` at route directory level for the metadata to be inherited |
| Defining `request_body` for webhook payloads | Omit validation, parse JSON manually in handler |
| Forgetting to remove Rails route first | Rails routes take priority; remove from routes.rb before testing Raxon |
| Using `.to_h` on Alba resources | Use `.to_json` - Alba handles date/time serialization properly |
| Defining helpers outside register block | Define inside the block for isolation, or extract to HandlerHelpers |
| Duplicating helpers across routes | Extract to `backend/helpers/` as `Raxon::HandlerHelpers` module |
| Duplicating `render_model_error` logic | Use existing `render_model_error(model, response)` from HandlerHelpers |

## Common Gotchas

These issues were discovered during migration and cause subtle failures. Watch for them.

### File Uploads

**Problem:** Raxon represents file uploads differently than Rails.

In Rails, file uploads are `ActionDispatch::Http::UploadedFile` objects with methods like `.original_filename` and `.content_type`. In Raxon, they come as a Hash with `:tempfile`, `:filename`, `:type` keys.

**Solution:** Handle both formats in handlers:
```ruby
photo = request.params[:photo]

if photo.is_a?(Hash)
  # Raxon format
  model.file.attach(
    io: photo[:tempfile],
    filename: photo[:filename],
    content_type: photo[:type]
  )
else
  # Rails format (for compatibility)
  model.file.attach(
    io: photo,
    filename: photo.original_filename,
    content_type: photo.content_type
  )
end
```

**Also:** Skip `request_body` schema for file upload endpoints—Raxon's schema validation rejects file uploads even with `type: :file`:
```ruby
# Don't do this for file uploads:
endpoint.request_body type: :object do |body|
  body.property :photo, type: :file
end

# Instead, skip the schema and validate in handler:
# (no request_body definition)
endpoint.handler do |request, response|
  if request.params[:photo].nil?
    response.code = :unprocessable_entity
    response.body = {error: "Photo required"}
    response.halt
  end
  # ... handle upload
end
```

### Request Body Schema Validation

**Problem:** Properties in `request_body` are required by default, causing 400 errors before handlers run.

**Solution:** Use `required: false` for optional parameters:
```ruby
endpoint.request_body type: :object, required: false do |body|
  body.property :message, type: :string, required: false
end
```

**For complex nested structures:** Skip schema entirely and validate in handler:
```ruby
# Complex nested params - skip schema
# (no request_body definition)

endpoint.handler do |request, response|
  # Handler-level validation returns 422, not 400
  import_plan = request.params[:import_plan]
  if import_plan.nil?
    response.code = :unprocessable_entity
    response.body = {error: "import_plan required"}
    response.halt
  end
  # ...
end
```

### Response Schema Validation

**Problem:** Complex nested objects in response schemas cause 500 errors from Raxon's response validation.

**Solution:** For 422 error responses with varying shapes, use loose schema:
```ruby
# Instead of:
endpoint.response 422, type: :object do |resp|
  resp.property :error, type: :boolean
  resp.property :validation_errors, type: :object  # This causes issues!
end

# Use:
endpoint.response 422, type: :object  # No nested property definitions
```

### Exception Handling in Rescue Blocks

**Problem:** Rescue blocks must return responses matching the schema, or Raxon returns 500.

**Solution:** Include all required schema fields in rescue blocks:
```ruby
rescue ActiveRecord::RecordInvalid => e
  response.code = :unprocessable_entity
  # Include ALL required fields from the 422 response schema
  response.body = {
    error: true,
    error_type: "record_invalid",
    error_message: e.message
  }
end
```

### Current.tenant vs ActsAsTenant.current_tenant

**Problem:** Raxon sets `Current.tenant` via TenantFetcher, but some code expects `ActsAsTenant.current_tenant`.

**Solution:** Use `Current.tenant` in Raxon handlers:
```ruby
# Don't use:
tenant = ActsAsTenant.current_tenant

# Use:
tenant = Current.tenant
```

### Nested Parameter Access

**Problem:** Raxon may use string keys vs symbol keys for nested params, causing `slice(:symbol)` to return empty hashes.

**Solution:** Use `with_indifferent_access` for nested structures:
```ruby
def extract_params(request)
  raw = request.params[:import_plan] || {}
  plan = raw.is_a?(Hash) ? raw.with_indifferent_access : {}

  (plan[:items] || []).select { |i| i.is_a?(Hash) }.map { |item|
    item = item.with_indifferent_access
    item.slice(:name, :value)
  }
end
```

### Background Jobs in Tests

**Problem:** Some test environments run jobs inline (`ActiveJob::Base.queue_adapter = :inline`), causing jobs to fail during request specs.

**Solution:** Mock the job in affected tests:
```ruby
it "creates import" do
  allow(ImportJob).to receive(:perform_later)

  post "/api/v1/imports", params: {...}

  expect(response).to have_http_status(:created)
end
```

### Tenant Tests with Custom Domains

**Problem:** Tests using `ActsAsTenant.with_tenant` won't work—Raxon uses TenantFetcher which resolves from request host.

**Solution:** Use HOST header and ensure domain is in allowed hosts:
```ruby
# In test
get "/api/v1/tenants/current", headers: {"HOST" => "subdomain.mytest.com"}

# In config/environments/test.rb
config.hosts << ".mytest.com"  # Allow any subdomain
```

### Signed Blob ID Exceptions

**Problem:** `ActiveStorage::Blob.find_signed!` raises `ActiveSupport::MessageVerifier::InvalidSignature` for invalid IDs, not `RecordNotFound`.

**Solution:** Include both exceptions in rescue:
```ruby
rescue ActiveStorage::FileNotFoundError, ActiveRecord::RecordNotFound, ActiveSupport::MessageVerifier::InvalidSignature
  response.code = :not_found
  response.body = {error: "File not found or upload expired"}
end
```

### Helper Method Scoping

Methods can be defined in two locations with different scoping behavior:

**Inside the register block (PREFERRED - isolated per route):**
```ruby
Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.handler do |request, response|
    response.body = build_response(Current.organization)
  end

  private

  # ✅ Isolated to this route file - no collision risk
  def build_response(org)
    {id: org.id, name: org.title}
  end
end
```

**Outside the register block (global scope - use with caution):**
```ruby
Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.handler do |request, response|
    response.body = build_response(Current.organization)
  end
end

private

# ⚠️ Defined on Ruby's `main` - can collide with other files!
def build_response(org)
  {id: org.id, name: org.title}
end
```

### Helper Method Best Practices

**Option 1: Define inside register block (PREFERRED for route-specific logic)**

Methods inside the block are isolated per route file:
```ruby
Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.handler do |request, response|
    response.body = serialize_with_children(Current.organization)
  end

  private

  def serialize_with_children(org)
    {id: org.id, children: org.children.map { |c| {id: c.id} }}
  end
end
```

**Option 2: Use HandlerHelpers (for reusable logic across routes)**

Helpers in `backend/helpers/*.rb` are mixed into all handlers via `Raxon::HandlerHelpers`:

```ruby
# backend/helpers/error_rendering.rb - already exists
module Raxon::HandlerHelpers
  def render_model_error(model, response)
    # ...
  end
end

# In your handler - just call it:
endpoint.handler do |request, response|
  unless record.save
    render_model_error(record, response)
    response.halt
  end
end
```

**Available helpers:**
- `render_model_error(model, response)` - Render ActiveRecord validation errors
- `render_exception_error(exception, response)` - Render exception as 422
- `authorize!(record, :action?, response)` - Pundit authorization
- `whodunnit_name(whodunnit)` - PaperTrail actor display name
- `whodunnit_email(whodunnit)` - PaperTrail actor email

**Option 3: Service objects (for complex business logic)**

```ruby
# app/services/order_summary_builder.rb
class OrderSummaryBuilder
  def initialize(employee)
    @employee = employee
  end

  def build
    {counts: build_counts, orders: build_orders}
  end
end

# In handler:
endpoint.handler do |request, response|
  response.body = OrderSummaryBuilder.new(Current.account.employee).build
end
```

### When to Extract to HandlerHelpers

Extract to `backend/helpers/` when logic is needed across multiple routes:

```ruby
# If you find yourself duplicating across routes:
# orders/post.rb AND orders/__id__/patch.rb both need find_assignable

# ✅ Extract to shared helper
# backend/helpers/assignable.rb
module Raxon::HandlerHelpers
  def find_assignable(type, id)
    case type
    when "Employee" then Current.organization.employees.find(id)
    when "Post" then Current.organization.posts.find(id)
    else raise ActiveRecord::RecordNotFound, "Invalid type: #{type}"
    end
  end
end
```

### Devise Masquerade Key

**Problem:** `Devise.masquerade_key` may not be available in test environment if devise_masquerade isn't fully configured.

**Solution:** Check if method exists before calling, and coerce to boolean:
```ruby
session = request.rack_request.env["rack.session"]
masquerade_key = Devise.respond_to?(:masquerade_key) ? Devise.masquerade_key : nil
# Use !! to ensure boolean (not nil) when masquerade_key is nil
masquerade = !!(session && masquerade_key && session[masquerade_key].present?)
```

### Alba Resource Serialization

**Problem:** Using `.to_h` on Alba resources returns Ruby objects (like Date) that Raxon can't serialize to JSON, causing 500 errors.

**Solution:** Always use `.to_json` for Alba resources in Raxon handlers:
```ruby
# ❌ Wrong - returns Hash with Ruby Date objects
response.body = ::Api::V1::Resources::RecordResource.new(record).to_h

# ✅ Correct - Alba handles JSON serialization
response.body = ::Api::V1::Resources::RecordResource.new(record).to_json
```

**Exception:** Use `.to_h` only when embedding in a larger response structure that will be serialized by Raxon:
```ruby
# OK - embedding in response that Raxon will serialize
response.body = {
  order: ::Api::V1::Resources::OrderResource.new(order).to_h,
  meta: {total: count}
}
```
