---
name: dds-rails
description: DDS Rails backend patterns including model section ordering, service classes, controller patterns, serializers, Dry gems, GoodJob, notifications, and YARD documentation. Use when working on DDS Rails backend code in app/ or lib/.
---

# DDS Rails Backend

## Model Section Ordering

1. **includes/extends**
2. **constants** (`ROLES`, `SLUGS`, etc.)
3. **config** (`devise`, `rolify`, `acts_as_paranoid`, `has_paper_trail`, `friendly_id`, `normalizes`, `store_accessor`)
4. **virtual attributes** (`attr_accessor`, `attribute`)
5. **callbacks** — ordered by lifecycle: `before_validation` > `before_save` > `before_create` > `after_create` > `after_save` > `after_commit` > `before_destroy`
6. **validations**
7. **associations** — keep all together, don't split
8. **scopes**
9. **ransack/ransacker config**
10. **class methods**
11. **instance methods**
12. **private methods**

Always leave a blank line after module includes before the rest of the class.

## Associations

- `model.association_ids = []` triggers validations on associated records
- For `belongs_to` with custom validations, ensure only compatible records are associated
- Methods that shadow association names (e.g., `def org_board`) defeat preloading — always check
- When adding fields to a model, update ALL relevant resource serializers
- Multiple Alba resource serializers may exist for the same model (e.g., `StatisticResource`, `FullStatisticResource`)

## Irregular Pluralization

Fix in `config/initializers/inflections.rb` rather than overriding `self.table_name`.

## Controllers & Endpoints

- All new endpoints must use Raxon
- Use Dry::Schema for param validation (e.g., `StatisticParamsSchema`)
- `Current.account` is the authenticated user (Account model), has `employee_id`, `admin?`, `super_admin?`
- Use `.key?` to distinguish "not sent" vs "sent but empty"

## Services

- Live in `app/services/services/<domain>/`
- Use **Dry::Initializer + instance `call`** pattern: `new(organization: org).call`
- Rake tasks handle CLI concerns only — extract business logic into services
- Services that track state should expose `attr_reader` plus return value from `call`

## Verbose Logging

Use a `verbose_proc` parameter for optional detailed output.

## GoodJob

- `good_job_control_concurrency_with` requires `include GoodJob::ActiveJobExtensions::Concurrency`

## Notification System

- Create persistent records with slug-based URLs
- Use organization's tenant domain with fallback to default
- Group notifications by recipient and date to reduce email volume
- Build URLs in mailer, pass as instance variables — don't call helpers in views
- Separate single-org and multi-org mailer templates

## Documentation (YARD)

- Service classes: class-level docs with purpose, functionality, and `@example`
- Public methods: `@param`, `@return`, and `@example` tags
