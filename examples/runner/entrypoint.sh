#!/usr/bin/env bash

set -euo pipefail

forward_port() {
    local listen_port="$1"
    local target_host="$2"
    local target_port="$3"

    socat \
        "TCP-LISTEN:${listen_port},bind=127.0.0.1,fork,reuseaddr" \
        "TCP:${target_host}:${target_port}" &
}

# Go treats an explicitly empty GOPROXY as "direct", so only set what the caller supplied.
export_when_set() {
    local target_name="$1"
    local source_name="$2"
    local value="${!source_name:-}"

    if [[ -n "${value}" ]]; then
        export "${target_name}=${value}"
    fi
}

export_when_set GOPROXY EXAMPLES_GOPROXY
export_when_set GOSUMDB EXAMPLES_GOSUMDB
export_when_set GONOSUMDB EXAMPLES_GONOSUMDB

# The workspace is a bind mount owned by the host user.
git config --global --add safe.directory '*'

forward_port 6379 "${VALKEY_STANDALONE_SERVICE:-standalone}" 6379
forward_port 7000 "${VALKEY_CLUSTER_SERVICE:-cluster}" "${VALKEY_UPSTREAM_CLUSTER_PORT:-7000}"

if [[ "${VALKEY_UPSTREAM_CLUSTER_PORT:-7000}" != "7000" ]]; then
    forward_port \
        "${VALKEY_UPSTREAM_CLUSTER_PORT}" \
        "${VALKEY_CLUSTER_SERVICE:-cluster}" \
        "${VALKEY_UPSTREAM_CLUSTER_PORT}"
fi

exec "$@"
