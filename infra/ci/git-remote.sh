# Sourced by the release scripts. Defines `git_remote`, a git wrapper for
# commands that talk to GitHub.
#
# In CodeBuild, GITHUB_TOKEN comes from SSM (see buildspec.yml) and is sent as
# an HTTP header, so it never appears in a URL, a remote config or the build
# log. Run locally without GITHUB_TOKEN, it uses your own git credentials.

REPO_URL="${REPO_URL:-https://github.com/oxohive/giftory.git}"
TAG_PREFIX="${TAG_PREFIX:-mercato-v}"

git_remote() {
  if [ -n "${GITHUB_TOKEN:-}" ]; then
    local basic
    basic=$(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 | tr -d '\n')
    git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic ${basic}" "$@"
  else
    git "$@"
  fi
}

is_semver() {
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

# version_gt A B -> true if A > B (semver X.Y.Z)
version_gt() {
  [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -n 1)" = "$1" ]
}
