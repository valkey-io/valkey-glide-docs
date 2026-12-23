#!/usr/bin/env bash
# Shared helpers for the client preparation scripts. Source this file; do not run it.
#
# A preparation script checks out one allowlisted client repository at the tip of
# `main`, runs that repository's own documented build, and leaves the result in
# <output-root>/<language>. The checker never builds a client; it only consumes
# that result in dev mode (see examples/README.md).
#
# Usage of every script: prepare/<language>.sh [output-root]
# The default output root is <repository>/.cache/clients.

set -euo pipefail

readonly ALLOWED_REPOSITORIES=(
    valkey-io/valkey-glide
    valkey-io/valkey-glide-csharp
    valkey-io/valkey-glide-php
    valkey-io/valkey-glide-ruby
)

PREPARE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly PREPARE_ROOT

fail() {
    echo "prepare: $*" >&2
    exit 1
}

# Creates a scratch directory that is removed when the script exits.
create_work_directory() {
    WORK_DIRECTORY="$(mktemp -d "${TMPDIR:-/tmp}/glide-client-XXXXXX")"
    trap 'rm -rf "${WORK_DIRECTORY}"' EXIT
}

# Prints and returns the output directory for one language, emptied and recreated.
create_output_directory() {
    local language="$1"
    local output_root="${2:-${PREPARE_ROOT}/.cache/clients}"
    OUTPUT_DIRECTORY="$(mkdir -p "${output_root}" && cd "${output_root}" && pwd)/${language}"
    rm -rf "${OUTPUT_DIRECTORY}"
    mkdir -p "${OUTPUT_DIRECTORY}"
}

assert_allowed_repository() {
    local repository="$1"
    local allowed
    for allowed in "${ALLOWED_REPOSITORIES[@]}"; do
        if [[ "${repository}" == "${allowed}" ]]; then
            return 0
        fi
    done
    fail "${repository} is not an allowlisted client repository"
}

# Checks out the tip of main at depth 1, submodules included, and logs the resolved commit.
checkout_client() {
    local repository="$1"
    local destination="$2"
    assert_allowed_repository "${repository}"
    git clone --quiet --depth 1 --branch main \
        --recurse-submodules --shallow-submodules \
        "https://github.com/${repository}.git" "${destination}"
    local commit
    commit="$(git -C "${destination}" rev-parse HEAD)"
    log "client-repository: ${repository}"
    log "client-commit: ${commit}"
    if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
        echo "- ${repository} @ \`${commit}\`" >>"${GITHUB_STEP_SUMMARY}"
    fi
}

log() {
    echo "prepare: $*"
}

# Reports the checker input. An optional second argument names a file the
# input must contain, which fails the script when the build output is incomplete.
emit_client_input() {
    local path="$1"
    local sentinel="${2:-}"
    [[ -e "${path}" ]] || fail "expected build output ${path} does not exist"
    if [[ -n "${sentinel}" && ! -e "${path}/${sentinel}" ]]; then
        fail "expected ${sentinel} in ${path}"
    fi
    echo "client-input: ${path}"
}

# Prints the single file with the given suffix in a directory, or fails.
single_file() {
    local directory="$1"
    local suffix="$2"
    local matches=()
    mapfile -t matches < <(find "${directory}" -maxdepth 1 -type f -name "*${suffix}" | sort)
    [[ "${#matches[@]}" -eq 1 ]] || fail "expected exactly one *${suffix} in ${directory}, found ${#matches[@]}"
    echo "${matches[0]}"
}
