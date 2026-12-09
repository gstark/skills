---
name: rspec-testing
description: RSpec and testing patterns including local variables over let, never testing private methods, no test-specific production code, and integration test examples. Use when writing or reviewing Ruby test/spec files.
---

# RSpec & Testing Patterns

## Local Variables Over `let`

Prefer local variables over `let` statements, even if setup is repeated:

```ruby
# Good
it "calculates the total" do
  user = FactoryBot.create(:user)
  order = FactoryBot.create(:order, user: user, total: 100)
  expect(order.calculate_total).to eq(100)
end

# Bad
let(:user) { FactoryBot.create(:user) }
```

## Never Test Private Methods

Tests should verify behavior, not implementation. Never use `send` to call private methods.

## No Test-Specific Production Code

Never add `Rails.env.test?` guards or test-only methods in production code. Use dependency injection or proper mocking instead.

## Integration Tests for Email Flows

Verify the complete notification flow:

```ruby
it "processes notifications end-to-end" do
  organization = FactoryBot.create(:organization)

  expect {
    NotificationService.new(organization).process
  }.to change { NotificationBatch.count }.by(1)
    .and change { ActionMailer::Base.deliveries.count }.by(1)

  batch = NotificationBatch.last
  expect(batch.status).to eq("sent")
end
```
