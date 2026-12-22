#!/usr/bin/env bash
# Builds the valkey-glide-rb gem from valkey-glide-ruby main.
# Follows DEVELOPER.md ("Local Setup"): `bin/setup` and `rake native:build`.
# `rake native:package` then copies the library into lib/valkey/native/, as the
# gemspec expects, and `rake build` (bundler/gem_tasks) packs the gem.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory ruby "${1:-}"
checkout_client valkey-io/valkey-glide-ruby "${WORK_DIRECTORY}/valkey-glide-ruby"

cd "${WORK_DIRECTORY}/valkey-glide-ruby"
bin/setup
bundle exec rake native:build native:package build

cp pkg/*.gem "${OUTPUT_DIRECTORY}/"
emit_client_input "$(single_file "${OUTPUT_DIRECTORY}" .gem)"
