#!/usr/bin/env bash
# Builds the valkey_glide extension from valkey-glide-php main.
# Follows DEVELOPER.md ("Steps for building and installing from source", steps 2 to 5):
# build the FFI library, then phpize, ./configure --enable-valkey-glide,
# make build-modules-pre, and make. `make install` is skipped; the checker loads
# modules/valkey_glide.so with `php -d extension=`.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory php "${1:-}"
checkout_client valkey-io/valkey-glide-php "${WORK_DIRECTORY}/valkey-glide-php"

cd "${WORK_DIRECTORY}/valkey-glide-php"
python3 utils/patch_proto_and_rust.py
(cd valkey-glide/ffi && cargo build --release --locked)
phpize
./configure --enable-valkey-glide
make build-modules-pre
make "-j$(nproc)"

cp modules/valkey_glide.so "${OUTPUT_DIRECTORY}/"
emit_client_input "${OUTPUT_DIRECTORY}/valkey_glide.so"
