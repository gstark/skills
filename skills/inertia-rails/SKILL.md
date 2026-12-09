---
name: inertia-rails
description: Add Inertia Rails with React to an existing Rails app, one page at a time, while existing JSON endpoints keep working. Use when wiring a Rails controller action to render a React page through inertia_rails, or moving React islands to Inertia pages.
---

# Integrating Inertia Rails + React in a Rails App

Use this skill when adding Inertia.js to an existing Rails + React app, especially when migrating one page at a time from manually-mounted React islands to Inertia-rendered pages.

## Goal

Safely wire a Rails controller action to render a React page through `inertia_rails`, while preserving existing JSON endpoints and avoiding common Rails/Inertia pitfalls.

---

## Dependencies

### Ruby

Add:

```rb
  # Gemfile
  gem "inertia_rails"
```

Then run:

```sh
  bundle install
```

### JavaScript

Add:

```json
  {
    "dependencies": {
      "@inertiajs/react": "^2.0.17"
    }
  }
```

Then run:

```sh
  yarn install
```

────────────────────────────────────────────────────────────────────────────────

Add an Inertia initializer

Create:

```rb
  # config/initializers/inertia_rails.rb
  # frozen_string_literal: true

  InertiaRails.configure do |config|
    # Opt into the upcoming InertiaRails 4 protocol shape now so specs and
    # responses stay stable across upgrades.
    config.always_include_errors_hash = true
  end
```

This avoids the warning:

```text
  To comply with the Inertia protocol, an empty errors hash `{errors: {}}`
  will be included to all responses by default starting with InertiaRails 4.0.
```

────────────────────────────────────────────────────────────────────────────────

Layout changes

In the app layout head partial, include the SSR head helper defensively:

```haml
  - if respond_to?(:inertia_ssr_head)
    = inertia_ssr_head
```

Example:

```haml
  %head
    %title= content_for?(:title) ? yield(:title) : (@title || "observe4success")
    = yield(:head)

    - if respond_to?(:inertia_ssr_head)
      = inertia_ssr_head
```

inertia_rails will render its root element via the built-in inertia template, normally as:

```html
  <div id="app" data-page="..."></div>
```

Do not also render the old manual React mount point for the migrated page.

────────────────────────────────────────────────────────────────────────────────

Controller pattern

Use render inertia: for HTML while keeping JSON support if the page also has an API endpoint.

```rb
  class Admin::AnalyticsController < Admin::AdminController
    before_action :require_sysadmin

    def index
      payload = analytics_payload

      respond_to do |format|
        format.html do
          render inertia: "AdminAnalytics", props: {
            payload: payload,
            refreshUrl: admin_analytics_path
          }
        end

        format.json { render json: payload }
      end
    end

    private

    def analytics_payload
      Analytics::AdminDashboardService.new(
        days: params[:days],
        district_id: params[:district_id],
        school_id: params[:school_id],
        user_id: params[:user_id]
      ).call
    end
  end
```

### Important Ruby pitfall

Do not write this:

```rb
  analytics_payload = analytics_payload
```

Ruby treats the right-hand analytics_payload as the local variable, not the method call, so the value becomes nil.

Use a different local variable name:

```rb
  payload = analytics_payload
```

Or call the method explicitly:

```rb
  analytics_payload = self.analytics_payload
```

Prefer the clearer payload = analytics_payload.

────────────────────────────────────────────────────────────────────────────────

React entrypoint pattern

In the main JS/TS app entrypoint, initialize Inertia only when the Inertia root exists:

```tsx
  import { createElement, type ComponentType } from 'react'
  import { createRoot } from 'react-dom/client'
  import { createInertiaApp } from '@inertiajs/react'

  import AdminAnalyticsPage from './pages/AdminAnalytics'

  if (document.getElementById('app')) {
    createInertiaApp({
      resolve: name => {
        const pages: Record<string, ComponentType<any>> = {
          AdminAnalytics: AdminAnalyticsPage,
        }

        const page = pages[name]
        if (!page) throw new Error(`Unknown Inertia page: ${name}`)

        return page
      },

      setup({ el, App, props }) {
        createRoot(el).render(createElement(App, props))
      },
    })
  }
```

Keep existing non-Inertia initializers below this if the app still has legacy React islands or Stimulus controllers.

────────────────────────────────────────────────────────────────────────────────

React page props

The prop names must match the Rails controller exactly.

Controller:

```rb
  render inertia: "AdminAnalytics", props: {
    payload: payload,
    refreshUrl: admin_analytics_path
  }
```

React:

```tsx
  type Props = {
    payload: AnalyticsPayload
    refreshUrl: string
  }

  export default function AdminAnalyticsPage({ payload, refreshUrl }: Props) {
    // ...
  }
```

If the browser shows an error like:

```text
  Cannot read properties of null (reading 'district_health')
```

check whether Rails is passing payload: nil, usually due to the Ruby local-variable shadowing bug above.

────────────────────────────────────────────────────────────────────────────────

Replacing manual fetch with Inertia navigation

Before Inertia, a React page may manually fetch JSON:

```tsx
  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  })
  setPayload(await response.json())
```

With Inertia, prefer:

```tsx
  async function load(days: number) {
    const { router } = await import('@inertiajs/react')

    setIsLoading(true)
    setError(null)

    router.get(
      refreshUrl,
      { days },
      {
        preserveScroll: true,
        preserveState: true,
        onError: errors =>
          setError(Object.values(errors)[0] || 'Request failed'),
        onFinish: () => setIsLoading(false),
      }
    )
  }
```

Do not keep local React state for the main page payload unless there is a specific reason. Let Inertia deliver updated props.

────────────────────────────────────────────────────────────────────────────────

Removing the old manual mount

If the old page had a view like:

```haml
  #admin-analytics-app{
    "data-initial-payload" => json_escape(@analytics_payload.to_json),
    "data-refresh-url" => admin_analytics_path(format: :json)
  }
```

and a JS initializer like:

```tsx
  export function initAdminAnalyticsPage() {
    document.addEventListener('DOMContentLoaded', () => {
      const container = document.getElementById('admin-analytics-app')
      // createRoot(container).render(...)
    })
  }
```

then remove or stop calling the old initializer after the page is rendered by Inertia.

The migrated page should be mounted through createInertiaApp, not through createRoot on a custom DOM element.

────────────────────────────────────────────────────────────────────────────────

Specs

Controller spec should assert that the Inertia root/page data renders, not the old custom mount point.

Example:

```rb
  it "renders the Inertia page with initial payload" do
    get :index

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('id="app"')
    expect(response.body).to include('&quot;component&quot;:&quot;AdminAnalytics&quot;')
    expect(response.body).to include('&quot;payload&quot;')
  end
```

Also preserve JSON endpoint specs:

```rb
  it "returns the analytics payload as JSON" do
    get :index, format: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include("summary")
  end
```

────────────────────────────────────────────────────────────────────────────────

Navigation/menu links

If the page should be linked in admin navigation, add it near related admin tools.

Example HAML:

```haml
  - if policy(:user_interface_menu).system_admin_view_query_console?
    %li.title
      Tools
    %li= link_to "Analytics", admin_analytics_path
    %li= link_to "Query Console", admin_query_console_index_path
```

If the app has both sidebar and dropdown navigation components, update both.

────────────────────────────────────────────────────────────────────────────────

Verification checklist

Run:

```sh
  bundle exec rspec spec/controllers/admin/analytics_controller_spec.rb
  yarn tsc --noEmit -p tsconfig.json
  yarn build
```

Then manually verify in browser:

1. The page loads at the route.
2. Browser console has no payload/null errors.
3. The root element is #app.
4. Inertia page data contains the expected component name and props.
5. Date/filter/navigation actions update the page through Inertia.
6. Existing JSON endpoint still returns the expected payload.
7. Admin menu links point to the page if required.

────────────────────────────────────────────────────────────────────────────────

Common failure modes

### payload is null

Likely caused by:

```rb
  payload_method = payload_method
```

or equivalent Ruby local-variable shadowing.

Fix by renaming the local:

```rb
  payload = payload_method
```

### React page never mounts

Check:

- Layout includes javascript_include_tag "app"
- Inertia rendered #app
- createInertiaApp runs when document.getElementById('app') exists
- The component name in Rails matches the resolver key exactly

Rails:

```rb
  render inertia: "AdminAnalytics"
```

JS:

```tsx
  const pages = {
    AdminAnalytics: AdminAnalyticsPage,
  }
```

### Old React island still mounts

Remove the old page initializer call, or guard it so it only runs when the old mount point exists.

### Inertia deprecation warning about errors hash

Add:

```rb
  config.always_include_errors_hash = true
```

to config/initializers/inertia_rails.rb.

### Menu link missing

Search for both navigation components. Many apps have both:

```sh
  rg "Query Console|System Administration" app/components app/views
```

Update every relevant menu.
