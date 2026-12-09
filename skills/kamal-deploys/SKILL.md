---
name: kamal-deploys
description: Kamal 2 deploy runbook and footguns for the DDS dashboard prod fleet — exec-per-role races, fresh-host bootstrap gaps, instance-replacement checklist, and the IAM/tofu ownership rules. Use when deploying, running prod commands via kamal, replacing web instances, or editing deploy.yml, .kamal/hooks, or the infra tofu.
---

# Kamal deploys (DDS dashboard)

Prod runs on EC2 (arm64, Ubuntu 26.04) under Kamal 2. These rules come from real incidents; each section names the failure it prevents.

## Running commands: always scope the role

- `kamal app exec --primary` runs the command once per ROLE on the host (web AND job) in parallel. Two concurrent runs race on writes (caused a provisioning `create!` race mid-deploy). Always pass `--roles=web` for one-shot commands.
- `--reuse` fails with missing `secret_key_base`: `docker exec` bypasses the entrypoint that loads AWS secrets. Do not use it.
- Read-only prod query from this machine: write the Ruby to a file, then run `just prod-runner <file.rb>`. It checks the AWS SSO session and ssh-agent first, runs the file in a READ ONLY transaction on the web role, retries once on the net-ssh FrozenError, and strips kamal and StatsD noise. Do not hand-build `kamal app exec ... rails runner` commands for reads.
- If the preflight says the AWS session is not active, ask the user to run `aws sso login --profile dds-dashboard-gavin`. Do not try other profiles.
- Writes still go through `bundle exec kamal app exec --primary --roles=web 'bin/rails runner "..."'`, with the user's approval.

## Fresh or replaced host: bootstrap order

Kamal writes `.kamal/apps/dds-dashboard/env/roles/*.env` on a host only during `app boot`, which runs AFTER the pre-deploy hook. So on a fresh primary, hook `kamal app exec` steps fail with `--env-file ... no such file or directory` (docker exit 125).

- The hook auto-skips the smoke test when the env file is absent; `SMOKE_TEST_SKIP=true` is the manual bypass.
- The migration exec has NO exit check and fails silently on a fresh host. Verify there are no pending migrations before bootstrapping a new primary.

## Instance replacement checklist

Replacing a web instance breaks more than the instance. After any replacement:

1. Update the GitHub deploy role's `ssm:StartSession` policy (`AllowStartSsmSessionsToWebInstances`) — it pins explicit instance ARNs. Until then, deploys fail on that host with `Net::SSH::Proxy::ConnectError`.
   - Hand-patch with `aws iam put-role-policy` using the new ARN. Do NOT `tofu apply -target=aws_iam_role_policy...`; it drags in pending `aws_instance.web` replacements from AMI drift. The hand-patch converges with tofu state.
2. Repoint co-located roles in `deploy.yml` (e.g. the video-calls `agent` role names a specific host).
3. Expect the fresh-host bootstrap gaps above on the first deploy.
4. Boot the accessories: `bin/kamal accessory boot fluentbit`. `kamal deploy` never boots accessories, so a replaced host ships NO logs to S3 and the nightly log-consolidation Lambda silently writes nothing (it returns early on an empty day prefix). Verify with `bin/kamal accessory details fluentbit` (a container must be listed per web host) and `aws s3 ls s3://dds-dashboard-logs/logs/$(date -u +%Y/%m/%d)/`. Missed on the 2026-08-09 arm64 replacement; logs were dark from 2026-08-09 19:18 UTC until noticed on 2026-09-18.

## IAM ownership rules

- The web instance role's inline policy (`dds-dashboard-app-access`) is authoritative in `~/dev/dds/infrastructure/projects/dashboard/compute.tf`. A hand-edit via `aws iam put-role-policy` is silently reverted on the next `tofu apply`. Edit compute.tf and `tofu apply`. No restart needed; instance-role creds pick up policy changes immediately.
- (Contrast with the deploy role SSM patch above, where hand-patching is the correct move. The difference: the instance-role policy applies cleanly through tofu; the deploy-role target drags in instance replacements.)
- New AWS service calls work in dev (personal creds) and fail only in prod. Adding a service call to the app means adding a grant in the infra repo.
- `aws iam simulate-principal-policy` is unreliable (false implicitDeny, e.g. transcribe). Verify with `aws iam get-role-policy` or a real call on the instance.
- Tofu in that project needs `AWS_PROFILE=dds-dashboard-gavin TF_VAR_aws_profile=dds-dashboard-gavin` and env creds unset. The justfile exports the profile.

## Smoke tests

Poll for the SPA render instead of fixed sleeps; give the smoke-test server real boot headroom and keep its log (both already in tree — do not regress them).
