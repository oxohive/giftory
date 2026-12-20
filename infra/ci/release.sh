#!/usr/bin/env bash
# Records a released version of apps/mercato in git:
#   1. tags the built commit `mercato-v<version>` and pushes the tag. The tag is
#      the permanent record of what code a version contains, and is what
#      next-version.sh counts from.
#   2. sets apps/mercato/package.json to <version> on main, in a commit whose
#      message contains [skip ci] so it does not start another build (the
#      CodeBuild webhook excludes such commits).
#
# Step 2 is best effort: if main keeps moving it gives up with a warning. That
# is safe, because the next build computes its version from the tags.
#
# Usage: infra/ci/release.sh <version> <commit-sha>
set -euo pipefail

. "$(dirname "$0")/git-remote.sh"

VERSION="${1:?usage: release.sh <version> <commit-sha>}"
SHA="${2:?usage: release.sh <version> <commit-sha>}"
TAG="${TAG_PREFIX}${VERSION}"
PKG="apps/mercato/package.json"
BOT=(-c user.name="giftory-ci" -c user.email="giftory-ci@users.noreply.github.com")

is_semver "$VERSION" || { echo "release: '$VERSION' is not X.Y.Z" >&2; exit 1; }

echo "release: tagging $SHA as $TAG"
git "${BOT[@]}" tag -a "$TAG" "$SHA" -m "mercato $VERSION"
# Fails if the tag already exists on GitHub: a version is never reused.
git_remote push "$REPO_URL" "refs/tags/$TAG"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

for attempt in 1 2 3; do
  rm -rf "$WORK/repo"
  git_remote clone --quiet --depth 1 --branch main "$REPO_URL" "$WORK/repo"

  CURRENT=$(node -p "require(require('path').resolve(process.argv[1])).version" "$WORK/repo/$PKG")
  if ! version_gt "$VERSION" "$CURRENT"; then
    echo "release: $PKG on main is already $CURRENT, no bump needed"
    exit 0
  fi

  node -e '
    const fs = require("fs");
    const [file, version] = process.argv.slice(1);
    const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
    pkg.version = version;
    fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  ' "$WORK/repo/$PKG" "$VERSION"

  git -C "$WORK/repo" "${BOT[@]}" commit --quiet -am "chore(release): mercato v${VERSION} [skip ci]"
  if git_remote -C "$WORK/repo" push --quiet "$REPO_URL" HEAD:main; then
    echo "release: bumped $PKG to $VERSION on main"
    exit 0
  fi
  echo "release: main moved while bumping (attempt $attempt), retrying" >&2
done

echo "release: WARNING could not bump $PKG on main; tag $TAG was pushed, so the next version is still computed correctly" >&2
