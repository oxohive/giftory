#!/usr/bin/env bash
# Deploys an already-built version of apps/mercato to ECS and verifies it.
#
#   1. checks the image giftory-mercato:v<version> exists in ECR
#   2. registers a new task definition revision: a copy of the family's latest
#      revision (so env/secrets/CPU changes made in Terraform carry over) with
#      the image pinned to v<version> and APP_VERSION=<version>
#   3. points the service at that revision and waits until it is stable
#   4. fails if ECS rolled the deployment back
#
# Works while the service is scaled to zero: the deployment completes with 0
# tasks and the next wakeup starts the new version.
#
# CI runs this after every release. To roll back (or redeploy) by hand:
#   AWS_PROFILE=admin-sso infra/ci/deploy-ecs.sh 0.1.3
#
# Usage: infra/ci/deploy-ecs.sh <version>
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash on Windows: don't rewrite /paths in args

VERSION="${1:?usage: deploy-ecs.sh <version>}"
AWS_REGION="${AWS_REGION:-ap-south-1}"
ECS_CLUSTER="${ECS_CLUSTER:-giftory-dev}"
ECS_SERVICE="${ECS_SERVICE:-mercato-dev}"
ECR_REPO="${ECR_REPO:-767398004313.dkr.ecr.ap-south-1.amazonaws.com/giftory-mercato}"
TASK_FAMILY="${TASK_FAMILY:-giftory-mercato}"
CONTAINER_NAME="${CONTAINER_NAME:-mercato}"
IMAGE="${ECR_REPO}:v${VERSION}"

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "deploy: '$VERSION' is not X.Y.Z" >&2; exit 1; }

echo "deploy: checking $IMAGE exists"
aws ecr describe-images --region "$AWS_REGION" --repository-name "${ECR_REPO##*/}" \
  --image-ids "imageTag=v${VERSION}" --query 'imageDetails[0].imageDigest' --output text

CURRENT=$(aws ecs describe-task-definition --region "$AWS_REGION" \
  --task-definition "$TASK_FAMILY" --query taskDefinition --output json)

NEXT=$(printf '%s' "$CURRENT" | node -e '
  const [name, image, version] = process.argv.slice(1);
  let raw = "";
  process.stdin.on("data", (d) => (raw += d)).on("end", () => {
    const td = JSON.parse(raw);
    const container = td.containerDefinitions.find((c) => c.name === name);
    if (!container) {
      console.error(`deploy: no container named ${name} in task definition ${td.family}`);
      process.exit(1);
    }
    container.image = image;
    container.environment = (container.environment || [])
      .filter((e) => e.name !== "APP_VERSION")
      .concat([{ name: "APP_VERSION", value: version }]);
    // Read-only fields describe-task-definition returns but register rejects.
    for (const key of ["taskDefinitionArn", "revision", "status", "requiresAttributes",
      "compatibilities", "registeredAt", "registeredBy", "deregisteredAt"]) delete td[key];
    process.stdout.write(JSON.stringify(td));
  });
' "$CONTAINER_NAME" "$IMAGE" "$VERSION")

TASK_DEF=$(aws ecs register-task-definition --region "$AWS_REGION" \
  --cli-input-json "$NEXT" --query 'taskDefinition.taskDefinitionArn' --output text)
echo "deploy: registered $TASK_DEF"

DEPLOYMENT_ID=$(aws ecs update-service --region "$AWS_REGION" \
  --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" --task-definition "$TASK_DEF" \
  --query "service.deployments[?status=='PRIMARY'].id | [0]" --output text)
echo "deploy: started deployment $DEPLOYMENT_ID, waiting for the service to be stable"

if ! aws ecs wait services-stable --region "$AWS_REGION" \
  --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE"; then
  echo "deploy: service did not become stable in time" >&2
  exit 1
fi

read -r STATE DESIRED < <(aws ecs describe-services --region "$AWS_REGION" \
  --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" \
  --query "[services[0].deployments[?id=='${DEPLOYMENT_ID}'].rolloutState | [0], services[0].desiredCount]" \
  --output text)

if [ "$STATE" != "COMPLETED" ]; then
  echo "deploy: deployment $DEPLOYMENT_ID ended as '$STATE' (rolled back?); v$VERSION is NOT running" >&2
  exit 1
fi

if [ "$DESIRED" = "0" ]; then
  echo "deploy: v$VERSION deployed; the service is asleep and will start this version on its next wakeup"
else
  echo "deploy: v$VERSION is live"
fi
