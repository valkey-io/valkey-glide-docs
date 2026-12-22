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
# `docker compose exec` does not inherit this script's environment, so the values go
# into Go's own settings file, which every Go process reads.
configure_go() {
    local go_name="$1"
    local source_name="$2"
    local value="${!source_name:-}"

    if [[ -n "${value}" ]]; then
        go env -w "${go_name}=${value}"
    fi
}

configure_go GOPROXY EXAMPLES_GOPROXY
configure_go GOSUMDB EXAMPLES_GOSUMDB
configure_go GONOSUMDB EXAMPLES_GONOSUMDB

forward_port 6379 "${VALKEY_STANDALONE_SERVICE:-standalone}" 6379
forward_port 7000 "${VALKEY_CLUSTER_SERVICE:-cluster}" "${VALKEY_UPSTREAM_CLUSTER_PORT:-7000}"

if [[ "${VALKEY_UPSTREAM_CLUSTER_PORT:-7000}" != "7000" ]]; then
    forward_port \
        "${VALKEY_UPSTREAM_CLUSTER_PORT}" \
        "${VALKEY_CLUSTER_SERVICE:-cluster}" \
        "${VALKEY_UPSTREAM_CLUSTER_PORT}"
fi

exec "$@"
