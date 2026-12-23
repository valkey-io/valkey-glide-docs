#!/usr/bin/env bash
# Packs the Node.js client from valkey-glide main.
# Follows node/DEVELOPER.md ("Building and installation steps"): `npm i` in node
# and node/rust-client, then `npm run build:release`. `npm pack` produces the .tgz.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory node "${1:-}"
checkout_client valkey-io/valkey-glide "${WORK_DIRECTORY}/valkey-glide"

cd "${WORK_DIRECTORY}/valkey-glide/node"
npm i
(cd rust-client && npm i)
npm run build:release
npm pack --pack-destination "${OUTPUT_DIRECTORY}"

emit_client_input "$(single_file "${OUTPUT_DIRECTORY}" .tgz)"
