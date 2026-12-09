---
name: raxon-routes
description: Use when adding, modifying, or documenting API endpoints in a Ruby project that uses Raxon. Prefer Raxon file-based routes over Rails routes when Raxon is present.
---

# Raxon Routes

If raxon is in the project's Gemfile you should prefer a raxon route to a Rails route.

Use this skill when adding, modifying, or documenting API endpoints in a Ruby project that uses Raxon.

## Route Structure

Raxon routes are filesystem-based. Each endpoint lives in a route file whose path determines the HTTP path and verb.

Examples:

```text
routes/api/v1/ping/get.rb
# => GET /api/v1/ping

routes/api/v1/users/post.rb
# => POST /api/v1/users

routes/api/v1/users/__id__/get.rb
# => GET /api/v1/users/{id}
```

Prefer double-underscore path parameters:

```text
__id__
__user_id__
__organization_id__
```

Avoid `$id`-style path parameters unless the project already uses them heavily.

## Basic Route Pattern

Use `Raxon::RouteLoader.register(__FILE__)` and define OpenAPI metadata before the handler.

```ruby
Raxon::RouteLoader.register(__FILE__) do |endpoint|
  endpoint.description "Returns an affirmative ping to validate the API is up"

  endpoint.response 200, type: :object do |response|
    response.property :success, type: :boolean, description: "true if ping was successful"
  end

  endpoint.handler do |request, response, metadata|
    response.code = :ok
    response.body = { success: true }
  end
end
```

## Always Include OpenAPI Metadata

Every route should include useful OpenAPI metadata:

- `endpoint.description`
- `endpoint.parameters` for query/path/header parameters
- `endpoint.response` for expected responses
- response properties with types and descriptions where practical

Use the project’s `openapi-dsl` helpers instead of hand-writing OpenAPI JSON.

## Path Parameters

For a route like:

```text
routes/api/v1/users/__id__/get.rb
```

Define the path parameter explicitly:

```ruby
endpoint.parameters do |params|
  params.define :id,
    type: :string,
    in: :path,
    description: "User ID"
end
```

Access it with:

```ruby
user_id = request.params[:id]
```

## Query Parameters

```ruby
endpoint.parameters do |params|
  params.define :limit,
    type: :number,
    in: :query,
    required: false,
    description: "Maximum number of records to return"
end
```

## Responses

Prefer explicit response schemas.

```ruby
endpoint.response 200, type: :object do |response|
  response.property :id, type: :string, description: "Resource ID"
  response.property :name, type: :string, description: "Resource name"
end

endpoint.response 404, type: :object do |response|
  response.property :error, type: :string, description: "Error message"
end
```

For arrays:

```ruby
endpoint.response 200, type: :array, of: :User
```

For reusable schemas, use project components:

```ruby
endpoint.response 200, type: :object, as: :User
```

## Handler Signature

Handlers receive:

```ruby
endpoint.handler do |request, response, metadata|
  # ...
end
```

Use:

- `request.params` for route/query/body params
- `response.code = :ok` or another status symbol
- `response.body = { ... }`
- `metadata` for context accumulated by parent routes

## Metadata Blocks

Use metadata blocks for request-scoped context that child routes or handlers need.

```ruby
endpoint.metadata do |request, response, metadata|
  metadata[:request_id] = SecureRandom.uuid
end
```

Execution order:

1. metadata blocks, parent to child
2. before blocks, parent to child
3. handler
4. after blocks, child to parent

## Before and After Blocks

```ruby
endpoint.before do |request, response, metadata|
  metadata[:started_at] = Time.now
end

endpoint.after do |request, response, metadata|
  response.header "X-Processing-Time", (Time.now - metadata[:started_at]).to_s
end
```

## Handler Helpers

If the project defines `Raxon::HandlerHelpers`, use existing helpers for authentication, response formatting, validation, etc.

Helpers are available directly inside handlers:

```ruby
endpoint.handler do |request, response, metadata|
  user = authenticate_user!(request)

  response.code = :ok
  response.body = json_success(user)
end
```

Before adding duplicate logic to a route, search existing helpers.

## File Creation Checklist

When creating a route:

1. Check `Gemfile` for `raxon`.
2. Locate the routes directory, usually `routes/`.
3. Create the route file based on desired path and HTTP verb.
4. Use `Raxon::RouteLoader.register(__FILE__)`.
5. Add OpenAPI metadata before the handler.
6. Define path/query parameters.
7. Define success and error responses.
8. Implement the handler.
9. Reuse existing helpers and components.
10. Run relevant tests and OpenAPI generation if available.

## OpenAPI Generation

If the project supports it, run:

```bash
bundle exec rake openapi:generate
```

This usually writes:

```text
doc/apidoc/api.json
doc/apidoc/api.html
```

## Testing

Look for existing route specs and follow their patterns.

Useful commands may include:

```bash
bundle exec rspec
bundle exec rspec spec/path/to/relevant_spec.rb
bundle exec rake openapi:generate
```

## Important Rules

- Prefer Raxon routes over Rails routes when Raxon is present.
- Do not bypass the project’s OpenAPI DSL.
- If OpenAPI DSL functionality is missing, extend the DSL instead of hand-writing schemas.
- Keep endpoint metadata and handler implementation in the same route file.
- Prefer `__param__` path directories over `$param`.
- Match existing project conventions before introducing new patterns.
