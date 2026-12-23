#!/usr/bin/env bash
# Builds the async Python client wheel from valkey-glide main.
# Follows python/DEVELOPER.md ("Build"): `python3 dev.py build --client async`,
# with the `--wheel` option documented in python/AGENTS.md.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory python "${1:-}"
checkout_client valkey-io/valkey-glide "${WORK_DIRECTORY}/valkey-glide"

export CARGO_TARGET_DIR="${WORK_DIRECTORY}/target"
cd "${WORK_DIRECTORY}/valkey-glide/python"
python3 dev.py --venv "${WORK_DIRECTORY}/venv" build --client async --mode release --wheel

cp "$(single_file "${CARGO_TARGET_DIR}/wheels" .whl)" "${OUTPUT_DIRECTORY}/"
emit_client_input "$(single_file "${OUTPUT_DIRECTORY}" .whl)"
