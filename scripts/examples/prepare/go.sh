#!/usr/bin/env bash
# Builds the Go client module from valkey-glide main.
# Follows go/DEVELOPER.md ("Building and installation steps"): `make install-build-tools`
# then `make build`, which generates the protobuf files and the native library.
# The output is the go/ module directory, used through a `replace` directive.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory go "${1:-}"
checkout_client valkey-io/valkey-glide "${WORK_DIRECTORY}/valkey-glide"

go_path="$(go env GOPATH)"
export PATH="${go_path}/bin:${PATH}"
cd "${WORK_DIRECTORY}/valkey-glide/go"
make install-build-tools
make build

cp -R "${WORK_DIRECTORY}/valkey-glide/go/." "${OUTPUT_DIRECTORY}/"
rm -rf "${OUTPUT_DIRECTORY}/benchmarks"
emit_client_input "${OUTPUT_DIRECTORY}" go.mod
