# Backend deployment and versioning (apps/mercato → ECS dev)

How a merge to `main` becomes a running, versioned backend, and how to roll back.
The storefront and dealer portal deploy separately on Vercel.

## The model

It follows the GitOps idea behind ArgoCD: git records what should run, a tool
makes the running system match it, and nothing is deployed that git doesn't
record. ArgoCD itself only works with Kubernetes, so on ECS the pipeline plays
its role.

| What | Where |
|---|---|
| Current version | `apps/mercato/package.json` `version` |
| Every released version, and the exact code it contains | git tags `mercato-v<version>` |
| The built image for a version | ECR `giftory-mercato:v<version>`, immutable |
| What ECS runs | a task definition revision pinned to `v<version>`, with `APP_VERSION=<version>` |

Nothing deploys a moving tag like `latest`. ECS locks each deployment to the
image digest it resolved when the deployment was created, and the wakeup Lambda
only changes the task count, so a moving tag lets old code keep running without
anyone noticing.

## What a merge does

On every push to `main` that touches `apps/` (`buildspec.yml`):

1. **Version:** `infra/ci/next-version.sh` picks the version.
   - If `package.json`'s version hasn't been released, it releases exactly that.
   - Otherwise it releases the next patch: `0.1.4` → `0.1.5`.
   - It refuses a version lower than one already released.
2. **Tests and build:** the tests run, then the image is built and labelled with the version and commit.
3. **Push:** `giftory-mercato:v<version>` is pushed. ECR rejects an existing tag, so a version can't be reused.
4. **Record:** `infra/ci/release.sh` tags the built commit `mercato-v<version>`. It then commits the `package.json` bump to `main` as `chore(release): mercato v<version> [skip ci]`. The CodeBuild webhook ignores `[skip ci]` commits, so this doesn't start another build.
5. **Deploy:** `infra/ci/deploy-ecs.sh` copies the latest task definition revision, pins the image, and deploys it. It waits for ECS and **fails the build if the deployment doesn't complete**. If the backend is asleep, the deployment completes with 0 tasks and the next wakeup starts the new version.

If the tests or the build fail, nothing is pushed, tagged or deployed.

## Bumping minor or major

Set the version by hand in a PR, for example `"version": "0.2.0"`. The merge
releases `0.2.0`, and later merges release `0.2.1`, `0.2.2`, and so on.

## Finding out what's running

```bash
aws ecs describe-services --profile admin-sso --region ap-south-1 \
  --cluster giftory-dev --services mercato-dev \
  --query "services[0].taskDefinition" --output text
# then look at the image tag (v<version>) of that revision
```

`git show mercato-v<version>` shows the exact code.

## Rolling back or redeploying

```bash
AWS_PROFILE=admin-sso infra/ci/deploy-ecs.sh 0.1.3
```

This works for any version whose image is still in ECR, which keeps the last 10
images. It's also how to apply a config-only change made in `infra/ecs.tf`, such
as an environment variable or secret, without a code change: apply the Terraform,
then redeploy the current version. The new revision copies the latest one.

## Scale-to-zero and deploys

When the backend is idle, the watchdog points the ALB rule at the wakeup Lambda.
`aws_lb_listener_rule.ecs_tg_anchor` (`infra/alb.tf`) never matches a request,
but it keeps the ECS target group attached to the ALB. Without it, ECS rejects
every deployment made while the backend is asleep. That's how dev ran the 21 Oct
image until 19 Dec 2026, even though builds reported success.

## Tofu state

The state is in S3: `s3://giftory-tfstate-767398004313/dev/terraform.tfstate`.
The bucket is private, versioned and encrypted, and a lock file stops two
applies from running at once. Earlier versions of the state can be restored
from the bucket's version history.

- **OpenTofu version:** use 1.10 or newer (`required_version` in `infra/main.tf`), because S3 locking needs it.
- **Credentials:** the backend reads them from `AWS_PROFILE`, so run commands as `AWS_PROFILE=admin-sso tofu plan …`.
- **Partial state:** the original local state was lost. On 2026-12-20 the state was rebuilt by importing only the 17 resources the change below depends on. ECS, the Lambdas, EventBridge, the other SSM parameters, S3 storage and Vercel are not in it yet. Until they're imported, **run targeted plans only**: an untargeted plan would try to create them.

## One-time setup (before merging the pipeline change)

The pipeline needs these infra resources first. Apply only them:

```bash
cd infra
export AWS_PROFILE=admin-sso
tofu plan  -target=aws_lb_listener_rule.ecs_tg_anchor \
           -target=aws_ssm_parameter.github_release_token \
           -target=aws_iam_role_policy.codebuild \
           -target=aws_ecr_repository.mercato \
           -target=aws_codebuild_webhook.mercato
tofu apply <same -target flags>
```

Before applying, check that the plan changes only these resources. A full,
untargeted apply rewrites every SSM secret from `terraform.tfvars`. If your
`tenant_encryption_key` differs from the live value, that would change the
live encryption key.

`GITHUB_RELEASE_TOKEN` reuses `var.github_pat`. It needs `repo` scope (it
already needs it for the webhook) so CI can push the tag and the version bump
to `main`.
