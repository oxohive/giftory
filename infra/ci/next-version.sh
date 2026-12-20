#!/usr/bin/env bash
# Prints the version this build will release for apps/mercato.
#
# Source of truth:
#   - git tags `mercato-vX.Y.Z` record every version that has been released.
#   - apps/mercato/package.json `version` is the version people set by hand.
#     CI keeps it equal to the last release, so normally it bumps the patch.
#
# Rules:
#   - package.json version not released yet  -> release exactly that version.
#     (This is how a human chooses a minor/major bump: set 0.2.0 in a PR.)
#   - package.json version already released  -> next patch after the highest
#     released patch of that major.minor (0.1.4 -> 0.1.5).
#   - Never release a version lower than or equal to one already released.
#
# Usage: infra/ci/next-version.sh [path/to/package.json]
set -euo pipefail

. "$(dirname "$0")/git-remote.sh"

PKG="${1:-apps/mercato/package.json}"
BASE=$(node -p "require(require('path').resolve(process.argv[1])).version" "$PKG")

if ! is_semver "$BASE"; then
  echo "next-version: version '$BASE' in $PKG is not X.Y.Z" >&2
  exit 1
fi

RELEASED=$(git_remote ls-remote --tags --refs "$REPO_URL" "refs/tags/${TAG_PREFIX}*" \
  | sed "s#.*refs/tags/${TAG_PREFIX}##" \
  | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' || true)

HIGHEST=$(printf '%s\n' "$RELEASED" | grep -v '^$' | sort -V | tail -n 1 || true)

if ! printf '%s\n' "$RELEASED" | grep -qxF "$BASE"; then
  NEXT="$BASE"
else
  MAJOR="${BASE%%.*}"
  MINOR=$(echo "$BASE" | cut -d. -f2)
  LAST_PATCH=$(printf '%s\n' "$RELEASED" \
    | awk -F. -v M="$MAJOR" -v m="$MINOR" '$1 == M && $2 == m { print $3 }' \
    | sort -n | tail -n 1)
  NEXT="${MAJOR}.${MINOR}.$((LAST_PATCH + 1))"
fi

if [ -n "$HIGHEST" ] && ! version_gt "$NEXT" "$HIGHEST"; then
  echo "next-version: would release $NEXT, but $HIGHEST is already released." >&2
  echo "next-version: set apps/mercato/package.json version above $HIGHEST." >&2
  exit 1
fi

echo "$NEXT"
