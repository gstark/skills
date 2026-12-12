# skills

The agent skills of gstark, in one place. Each folder in `skills/` has a
`SKILL.md` and its support files.

## Sources

This collection merges the user-level skills of these machines (2026-12-08):

- The Mac: `~/.agents/skills`, `~/.claude/skills`, `~/.config/agent-manager/skills`,
  and the chezmoi source in `gstark/agents-config`.
- The exe.dev VMs `gstark-exe`, `o4s-exe`, `dds-dashboard-base` and `dds-success`.
- The Proxmox CTs had no skills.

These are not in the collection:

- Plugin caches, app built-ins, and the skills that claude.ai syncs.
- Skills inside project repositories, except `implement-slip`. The autoweb and
  dds-success-v1 repos each had their own copy. The version here is the newest
  (autoweb) copy, made general: it reads the project rules from `AGENTS.md`.

## How the collection was de-duplicated

- When copies differed, the newest copy was kept. `media-use` came from
  `dds-dashboard-base`. All other shared skills came from `~/.agents/skills` on the Mac.
- `grill-me` merged into `grilling`.
- `ubiquitous-language` merged into `domain-modeling`.
- `write-a-skill` and `writing-skills` merged into `writing-for-agents`.
  The steps to create a skill are in `writing-for-agents/SKILL-MECHANICS.md`.
- `never-use-effect-dirty-harry` merged into `never-use-effect`.
- `scan-for-components` merged into `componentize`.
- From obra/superpowers, these four skills stay: `systematic-debugging`,
  `verification-before-completion`, `dispatching-parallel-agents` and
  `receiving-code-review`. The others were removed because other skills here
  do the same work or because they write plan files.
- Missing reference files were restored for the Convex skills,
  `improve-codebase-architecture` and `systematic-debugging`.
  `interface-design` was updated to its upstream version, which has no missing files.
- The `source:` and `content_hash:` frontmatter lines were removed.

## Install

Use the skills CLI:

```sh
npx skills add gstark/skills
```

You can also link one skill by hand:

```sh
ln -s ~/dev/personal/skills/skills/tdd ~/.agents/skills/tdd
```

## Skills

## Agent workflow and git

| Skill | What it does |
|-------|--------------|
| [`babysit-pr`](skills/babysit-pr/SKILL.md) | Monitor a pull request through review and CI. |
| [`commit`](skills/commit/SKILL.md) | Make a commit with a clear message and no attribution. |
| [`council`](skills/council/SKILL.md) | Get a review from three strong models of different providers. |
| [`explain-branch`](skills/explain-branch/SKILL.md) | Explains the work on a git branch to three audiences, each as its own HTML file, in a shared house style. |
| [`file-pr`](skills/file-pr/SKILL.md) | File a concise pull request. |
| [`full-send`](skills/full-send/SKILL.md) | Finish the work end to end without supervision, through to a merged PR or slip. |
| [`full-stop`](skills/full-stop/SKILL.md) | Do the full-send work, but stop with the PR or slip ready to merge. |
| [`git-bug`](skills/git-bug/SKILL.md) | Manage issues with git-bug (list, create, update, close, comment, label). |
| [`git-diff-presentation-report`](skills/git-diff-presentation-report/SKILL.md) | Generate a polished single-file HTML slide report that explains a git commit, current branch versus another ref, or two arbitrary refs. |
| [`git-guardrails-claude-code`](skills/git-guardrails-claude-code/SKILL.md) | Set up Claude Code hooks to block dangerous git commands (push, reset --hard, clean, branch -D, etc.) before they execute. |
| [`implement-issue`](skills/implement-issue/SKILL.md) | Implement an issue end to end without supervision. |
| [`implement-slip`](skills/implement-slip/SKILL.md) | Coordinate one slip task from brief to commit, or the children of a parent task one at a time. |
| [`land-worktree`](skills/land-worktree/SKILL.md) | Commit the work in the current git worktree, merge its branch into main, push main, then remove the worktree and delete the branch. |
| [`leave-comments`](skills/leave-comments/SKILL.md) | Use whenever leaving comments on GitHub or in a slip. |
| [`modernize`](skills/modernize/SKILL.md) | For getting old prs/slips up to date. |
| [`next-phase`](skills/next-phase/SKILL.md) | Fire off a team of opus agents to implement the next phase of the current feature plan in parallel, merge their work back, run a CodeRabbit review, fold in valid findings, then clean up. |
| [`takeover`](skills/takeover/SKILL.md) | Take over existing work. |
| [`retro`](skills/retro/SKILL.md) | Conduct a retrospective on a coding session. |
| [`dispatching-parallel-agents`](skills/dispatching-parallel-agents/SKILL.md) | Use when facing 2+ independent tasks that can be worked on without shared state or sequential dependencies |
| [`receiving-code-review`](skills/receiving-code-review/SKILL.md) | Use when receiving code review feedback, before implementing suggestions, especially if feedback seems unclear or technically questionable - requires technical rigor and verification, not performative agreement or blind implementation |
| [`verification-before-completion`](skills/verification-before-completion/SKILL.md) | Use when about to claim work is complete, fixed, or passing, before committing or creating PRs - requires running verification commands and confirming output before making any success claims; evidence before assertions always |
| [`systematic-debugging`](skills/systematic-debugging/SKILL.md) | Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes |
| [`ui-check`](skills/ui-check/SKILL.md) | Looks at a visible change in the running app before you report it as done. |
| [`devkit`](skills/devkit/SKILL.md) | Set up or change devkit in a repository — the Go CLI (github.com/gstark/devkit, pinned via mise) that gives each git worktree a port slot, runs local servers (RustFS S3, LiveKit, generic command services) for dev and test suites, and clones a pristine Postgres database per worktree. |
| [`supacode-cli`](skills/supacode-cli/SKILL.md) | Control Supacode from the terminal. |
| [`setup-pre-commit`](skills/setup-pre-commit/SKILL.md) | Set up Husky pre-commit hooks with lint-staged (Prettier), type checking, and tests in the current repo. |
| [`thermo-nuclear-code-quality-review`](skills/thermo-nuclear-code-quality-review/SKILL.md) | Run an extremely strict maintainability review for abstraction quality, giant files, and spaghetti-condition growth. |
| [`caveman`](skills/caveman/SKILL.md) | Ultra-compressed communication mode. |
| [`unslop`](skills/unslop/SKILL.md) | Cut AI tells from any writing. |

## Planning, design docs and writing

| Skill | What it does |
|-------|--------------|
| [`grilling`](skills/grilling/SKILL.md) | Grill the user relentlessly about a plan, decision, or idea. |
| [`grill-web`](skills/grill-web/SKILL.md) | Grill the user relentlessly via a live full-screen web page designed for Zoom/Google Meet screen sharing. |
| [`grill-with-docs`](skills/grill-with-docs/SKILL.md) | A relentless interview to sharpen a plan or design, which also creates docs (ADR's and glossary) as we go. |
| [`domain-modeling`](skills/domain-modeling/SKILL.md) | Build and sharpen a project's domain model and its ubiquitous language. |
| [`write-a-prd`](skills/write-a-prd/SKILL.md) | Create a PRD through user interview, codebase exploration, and module design, then submit as a GitHub issue. |
| [`prd-to-issues`](skills/prd-to-issues/SKILL.md) | Break a PRD into independently-grabbable issues using tracer-bullet vertical slices. |
| [`flux-write-an-epic`](skills/flux-write-an-epic/SKILL.md) | Create an Epic through user interview, codebase exploration, and module design, then submit as a Flux Epic. |
| [`flux-epic-to-issues`](skills/flux-epic-to-issues/SKILL.md) | Break a PRD or feature spec into actionable implementation issues and create them in Flux with priorities and dependency edges. |
| [`request-refactor-plan`](skills/request-refactor-plan/SKILL.md) | Create a detailed refactor plan with tiny commits via user interview, then file it as a GitHub issue. |
| [`triage-issue`](skills/triage-issue/SKILL.md) | Triage a bug or issue by exploring the codebase to find root cause, then create a GitHub issue with a TDD-based fix plan. |
| [`design-an-interface`](skills/design-an-interface/SKILL.md) | Generate multiple radically different interface designs for a module using parallel sub-agents. |
| [`improve-codebase-architecture`](skills/improve-codebase-architecture/SKILL.md) | Explore a codebase to find opportunities for architectural improvement, focusing on making the codebase more testable by deepening shallow modules. |
| [`edit-article`](skills/edit-article/SKILL.md) | Edit and improve articles by restructuring sections, improving clarity, and tightening prose. |
| [`obsidian-vault`](skills/obsidian-vault/SKILL.md) | Search, create, and manage notes in the Obsidian vault with wikilinks and index notes. |
| [`writing-for-agents`](skills/writing-for-agents/SKILL.md) | Writing documents for agents. |
| [`find-skills`](skills/find-skills/SKILL.md) | Helps users discover and install agent skills when they ask questions like "how do I do X", "find a skill for X", "is there a skill that can...", or express interest in extending capabilities. |
| [`scaffold-exercises`](skills/scaffold-exercises/SKILL.md) | Create exercise directory structures with sections, problems, solutions, and explainers that pass linting. |

## Code conventions

| Skill | What it does |
|-------|--------------|
| [`design-principles`](skills/design-principles/SKILL.md) | General software design principles including backwards compatibility policy, composition over inheritance, separation of concerns, and single responsibility. |
| [`ruby-style`](skills/ruby-style/SKILL.md) | Ruby style conventions covering naming, idioms, require ordering, FactoryBot usage, StandardRB linting, and enum prohibitions. |
| [`rspec-testing`](skills/rspec-testing/SKILL.md) | RSpec and testing patterns including local variables over let, never testing private methods, no test-specific production code, and integration test examples. |
| [`typescript-conventions`](skills/typescript-conventions/SKILL.md) | TypeScript conventions for vitest imports, it.each type annotations, recursive type workarounds, and package management. |
| [`tdd`](skills/tdd/SKILL.md) | Test-driven development with red-green-refactor loop. |
| [`never-use-effect`](skills/never-use-effect/SKILL.md) | Avoid useEffect in React. |
| [`no-single-use-prop-types`](skills/no-single-use-prop-types/SKILL.md) | Never create a single-use type/interface just to type a component's props — inline the prop shape on the parameter. |
| [`null-object-optional-arguments`](skills/null-object-optional-arguments/SKILL.md) | Null Object pattern for optional function and callback arguments, which gives a no-op default instead of null checks. |
| [`migrate-to-shoehorn`](skills/migrate-to-shoehorn/SKILL.md) | Migrate test files from `as` type assertions to @total-typescript/shoehorn. |
| [`tailwind-v4`](skills/tailwind-v4/SKILL.md) | Tailwind CSS v4 utility conventions, class ordering, spacing, gradients, theming, and layout patterns. |
| [`canonicalize-tailwind`](skills/canonicalize-tailwind/SKILL.md) | Sort, normalize, deduplicate, and resolve conflicting Tailwind utility classes. |

## UI and visual design

| Skill | What it does |
|-------|--------------|
| [`add-dark-mode`](skills/add-dark-mode/SKILL.md) | Add dark mode with colors, shadows, and surfaces handled the way a designer would. |
| [`brand-kit`](skills/brand-kit/SKILL.md) | Generate a complete visual identity and marketing-site mockup board from a product idea. |
| [`componentize`](skills/componentize/SKILL.md) | Extract and organize existing UI into reusable components with thoughtful APIs. |
| [`dark-mode-image`](skills/dark-mode-image/SKILL.md) | Create dark-mode variants of raster images for dark UI contexts. |
| [`design`](skills/design/SKILL.md) | Design and build new UI with the complete ui.sh design guideline system. |
| [`frontend-design`](skills/frontend-design/SKILL.md) | Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. |
| [`ideas`](skills/ideas/SKILL.md) | Compare multiple UI options in-browser with the ui.sh picker. |
| [`interface-design`](skills/interface-design/SKILL.md) | Craft-first interface design for dashboards, admin panels, SaaS apps, tools, settings pages, data interfaces, and interactive products. |
| [`make-responsive`](skills/make-responsive/SKILL.md) | Adapt existing UI across mobile, tablet, and desktop breakpoints. |
| [`markup-from-image`](skills/markup-from-image/SKILL.md) | Convert screenshots, Figma exports, mockups, or wireframes into semantic unstyled markup. |
| [`shadcn`](skills/shadcn/SKILL.md) | Manages shadcn components and projects — adding, searching, fixing, debugging, styling, and composing UI. |
| [`ui`](skills/ui/SKILL.md) | Explore, build, and refine UI. |
| [`react-joyride`](skills/react-joyride/SKILL.md) | Guide for implementing, configuring, and debugging React Joyride v3 guided tours. |

## Rails and DDS

| Skill | What it does |
|-------|--------------|
| [`dds-frontend`](skills/dds-frontend/SKILL.md) | DDS frontend patterns for React, TanStack Router, XState, component extraction, className merging, icons, API types, and data loading. |
| [`dds-rails`](skills/dds-rails/SKILL.md) | DDS Rails backend patterns including model section ordering, service classes, controller patterns, serializers, Dry gems, GoodJob, notifications, and YARD documentation. |
| [`inertia-rails`](skills/inertia-rails/SKILL.md) | Add Inertia Rails with React to an existing Rails app, one page at a time, while existing JSON endpoints keep working. |
| [`kamal-deploys`](skills/kamal-deploys/SKILL.md) | Kamal 2 deploy runbook and footguns for the DDS dashboard prod fleet — exec-per-role races, fresh-host bootstrap gaps, instance-replacement checklist, and the IAM/tofu ownership rules. |
| [`rails-security-audit`](skills/rails-security-audit/SKILL.md) | Security audit of a Ruby on Rails app with scanners plus manual review. |
| [`raxon-conventions`](skills/raxon-conventions/SKILL.md) | Raxon route DSL conventions and footguns for the DDS dashboard app — handle/handler return values, body param validation, enum enforcement, OpenAPI artifact regeneration, and gem source checkouts. |
| [`raxon-migration`](skills/raxon-migration/SKILL.md) | Use when migrating a Rails controller to Raxon file-based routing. |
| [`raxon-routes`](skills/raxon-routes/SKILL.md) | Use when adding, modifying, or documenting API endpoints in a Ruby project that uses Raxon. |
| [`port-grokbot-to-ai-studio`](skills/port-grokbot-to-ai-studio/SKILL.md) | Port a GrokBot (a prompt-only bot that an author maintains in Grok) into DDS AI Studio as a chat-first task behind a feature flag, or update a ported bot to a new version from the author. |

## Convex

| Skill | What it does |
|-------|--------------|
| [`convex-auth`](skills/convex-auth/SKILL.md) | Convex backend rule that auth-derived data must be looked up server-side, never sent from the frontend. |
| [`convex-create-component`](skills/convex-create-component/SKILL.md) | Designs and builds Convex components with isolated tables, clear boundaries, and app-facing wrappers. |
| [`convex-migration-helper`](skills/convex-migration-helper/SKILL.md) | Plans and executes safe Convex schema and data migrations using the widen-migrate-narrow workflow and the @convex-dev/migrations component. |
| [`convex-performance-audit`](skills/convex-performance-audit/SKILL.md) | Audits and optimizes Convex application performance across hot-path reads, write contention, subscription cost, and function limits. |
| [`convex-quickstart`](skills/convex-quickstart/SKILL.md) | Initializes a new Convex project from scratch or adds Convex to an existing app. |
| [`convex-setup-auth`](skills/convex-setup-auth/SKILL.md) | Sets up Convex authentication with user management, identity mapping, and access control. |
| [`convex-static-hosting`](skills/convex-static-hosting/SKILL.md) | Host a built SPA's static assets directly from a Convex deployment using @convex-dev/static-hosting — serving the app at https://<deployment>.convex.site with SPA fallback, hashed-asset caching, and CLI-driven uploads. |

## AWS

| Skill | What it does |
|-------|--------------|
| [`amazon-bedrock`](skills/amazon-bedrock/SKILL.md) | Builds generative AI applications on Amazon Bedrock. |
| [`aws-ai-ml`](skills/aws-ai-ml/SKILL.md) | Selects, deploys, and customizes AI models on Amazon SageMaker. |
| [`aws-auth`](skills/aws-auth/SKILL.md) | Adds user authentication to web and mobile apps with Amazon Cognito (user pools and identity pools) and the AWS Amplify client auth libraries. |
| [`aws-billing-and-cost-management`](skills/aws-billing-and-cost-management/SKILL.md) | Analyze AWS costs, find savings, manage budgets, evaluate Savings Plans and Reserved Instances, right-size EC2/Lambda/RDS/EBS with Compute Optimizer, look up service pricing, query CUR with Athena, detect cost anomalies, scope costs to billing views, and monitor Free Tier usage. |
| [`aws-blocks`](skills/aws-blocks/SKILL.md) | Guides building full-stack applications with AWS Blocks — an Infrastructure-from-Code framework. |
| [`aws-cdk`](skills/aws-cdk/SKILL.md) | Authors, deploys, and troubleshoots AWS infrastructure using CDK with TypeScript or Python. |
| [`aws-cloudformation`](skills/aws-cloudformation/SKILL.md) | Authors, validates, and troubleshoots AWS CloudFormation templates. |
| [`aws-compute`](skills/aws-compute/SKILL.md) | Provisions, scales, and operates Amazon EC2 virtual-machine workloads: instance-type selection (Graviton/Arm64, burstable T credits, GPU, instance store vs EBS), launch templates, Auto Scaling groups (scaling policies, instance refresh, mixed instances, Spot, warm pools, lifecycle hooks), IMDSv2, placement groups, Elastic IPs, AMI lifecycle, and Systems Manager fleet operations (Session Manager, Run Command, Patch Manager). |
| [`aws-containers`](skills/aws-containers/SKILL.md) | Builds and deploys containerized workloads on Elastic Kubernetes Service (EKS), Elastic Container Service (ECS), Fargate, and ECR (Elastic Container Registry). |
| [`aws-database`](skills/aws-database/SKILL.md) | Routes any task involving AWS databases — choosing, comparing, recommending, getting started with, or operating a database — to the correct service-specific skill. |
| [`aws-deployment`](skills/aws-deployment/SKILL.md) | Configures CI/CD pipelines using AWS CodePipeline, CodeBuild, CodeDeploy, CodeConnections, and CodeArtifact. |
| [`aws-iam`](skills/aws-iam/SKILL.md) | Provides verified corrections for IAM behaviors that AI agents frequently get wrong — policy evaluation edge cases, trust policy gotchas, STS session limits, Organizations quirks, and SAML/MFA specifics. |
| [`aws-messaging-and-streaming`](skills/aws-messaging-and-streaming/SKILL.md) | Guides general use of AWS messaging and streaming services. |
| [`aws-networking`](skills/aws-networking/SKILL.md) | Routes AWS networking requests to the correct service skill for implementation. |
| [`aws-observability`](skills/aws-observability/SKILL.md) | Investigates root causes on the Omni context graph (service dependencies) and Intelligence insights; builds, configures, debugs, tunes AWS observability - operator-symptom questions, detecting Omni vs classic CloudWatch. |
| [`aws-sdk-js-v3-usage`](skills/aws-sdk-js-v3-usage/SKILL.md) | AWS SDK for JavaScript v3 development patterns. |
| [`aws-sdk-python-usage`](skills/aws-sdk-python-usage/SKILL.md) | AWS SDK for Python (boto3/botocore) development patterns. |
| [`aws-sdk-swift-usage`](skills/aws-sdk-swift-usage/SKILL.md) | AWS SDK for Swift development patterns. |
| [`aws-security`](skills/aws-security/SKILL.md) | AWS security service suitability, coverage and cost recommendations: WAF/origin overlap, AWS Network Firewall inspection coverage and policy review, VPC endpoint, Transit Gateway/Cloud WAN segmentation and DNS Firewall security-control suitability, certificate renewal ownership and monitoring, incident response triage ownership, centralized security log store (CloudWatch or Security Lake). |
| [`aws-serverless`](skills/aws-serverless/SKILL.md) | Routes serverless requests to a compute form factor and the skill that owns it. |
| [`aws-storage`](skills/aws-storage/SKILL.md) | Selects, investigates, and compares AWS object, file, and block storage services, and answers cost, performance, configuration, security, and troubleshooting questions about storage services. |
| [`aws-well-architected-review`](skills/aws-well-architected-review/SKILL.md) | Performs a full AWS Well-Architected Framework review evaluating every framework question across all pillars discovered from the live AWS documentation by analyzing code, IaC, and configurations to produce evidence-backed findings with Eisenhower-prioritized remediation. |
| [`launch-with-aws`](skills/launch-with-aws/SKILL.md) | Migrates vibe-coded web applications to AWS. |
| [`signing-in-to-aws`](skills/signing-in-to-aws/SKILL.md) | Gets AWS credentials for CLI/SDK access via `aws login`. |

## Video (HyperFrames)

| Skill | What it does |
|-------|--------------|
| [`hyperframes`](skills/hyperframes/SKILL.md) | Read first to make, edit, animate or render any video with HyperFrames (HTML rendered to video), including launch films, explainers, music videos, charts, maps, vertical clips, title cards, captions and overlays. |
| [`hyperframes-cli`](skills/hyperframes-cli/SKILL.md) | HyperFrames CLI - scaffold, check frames, edit timelines, preview, render, share and project history; read JSON and recover from failures. |
| [`hyperframes-registry`](skills/hyperframes-registry/SKILL.md) | About 450 ready-made HyperFrames blocks and components installed as editable source - transitions, overlays, titles, kinetic type, captions, charts, map overlays, 3D, camera moves. |
| [`media-use`](skills/media-use/SKILL.md) | Get or make any media for a HyperFrames video - music, sound effects, images, icons, logos, voiceover, avatar and generated video, transcripts, cutouts, colour grades and looks - with HeyGen or free local tools, and mix placed audio. |
| [`remotion-to-hyperframes`](skills/remotion-to-hyperframes/SKILL.md) | Bring existing video code or footage into HyperFrames and verify it frame by frame against the original - Remotion first, also Motion Canvas, Lottie, Three.js, p5.js, canvas or plain HTML/CSS animation, or renders from Manim, After Effects or Blender. |
| [`reverse-any-video`](skills/reverse-any-video/SKILL.md) | Rebuild any video file as an editable HyperFrames project - motion graphics, talking heads, live action or AI-generated footage - checked against the original frame by frame. |
| [`style-sampling`](skills/style-sampling/SKILL.md) | Make a new episode in a proven video style - Collage Explainer, Finance Explainer, Animated Science Explainer, 3D Brand Explainer, 3D True Crime - on the person's topic. |

## Hardware and making

| Skill | What it does |
|-------|--------------|
| [`bambu-slice`](skills/bambu-slice/SKILL.md) | Slice and export 3D models with the Bambu Studio CLI. |
| [`electronics-project`](skills/electronics-project/SKILL.md) | Lessons for custom electronics projects, from requirements to a working device. |
| [`pcb-preorder-review`](skills/pcb-preorder-review/SKILL.md) | Pre-order verification runbook and automated-gate design checklist for KiCad + JLCPCB PCBA + 3D-printed enclosure projects. |
| [`mural-image-prep`](skills/mural-image-prep/SKILL.md) | Prepares a photo for the Mural wall plotter. |
| [`lookout`](skills/lookout/SKILL.md) | See physical things through a Lookout camera phone. |

## Other tools

| Skill | What it does |
|-------|--------------|
| [`autoweb`](skills/autoweb/SKILL.md) | Drive a real, visible Chromium browser on macOS (or remotely from Linux VMs over Tailscale via svc:autoweb) from the shell with the autoweb CLI. |
| [`sentry-cli`](skills/sentry-cli/SKILL.md) | Guide for using the Sentry CLI to interact with Sentry from the command line. |
| [`reverse-engineer-anything`](skills/reverse-engineer-anything/SKILL.md) | Reverse engineer native, managed, Electron/JavaScript, packaged, firmware, and browser targets with REA. |
| [`capacitor-ios-fastlane`](skills/capacitor-ios-fastlane/SKILL.md) | Set up command-line iOS builds and App Store / TestFlight uploads for a Capacitor app using fastlane. |
| [`apple-appstore-reviewer`](skills/apple-appstore-reviewer/SKILL.md) | Review an iOS app codebase as an App Store reviewer would, to find rejection risks and optimizations. |
