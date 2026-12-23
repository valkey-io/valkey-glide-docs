#!/usr/bin/env bash
# Publishes the Java client from valkey-glide main to a local Maven repository.
# Follows java/DEVELOPER.md ("Running Examples App"): `./gradlew publishToMavenLocal`,
# with -Dmaven.repo.local so the repository lands in the output directory.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory java "${1:-}"
checkout_client valkey-io/valkey-glide "${WORK_DIRECTORY}/valkey-glide"

cd "${WORK_DIRECTORY}/valkey-glide/java"
./gradlew publishToMavenLocal "-Dmaven.repo.local=${OUTPUT_DIRECTORY}"

emit_client_input "${OUTPUT_DIRECTORY}" io/valkey/valkey-glide
