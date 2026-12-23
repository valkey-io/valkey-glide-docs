#!/usr/bin/env bash
# Builds Valkey.Glide from valkey-glide-csharp main.
# Follows DEVELOPER.md ("Commands" > "Build"): `task build target=lib`, whose
# definition in Taskfile.yml is `dotnet build sources/Valkey.Glide/ --configuration Release`.
# The build compiles the native library with cargo through the project's PreBuild target.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

create_work_directory
create_output_directory csharp "${1:-}"
checkout_client valkey-io/valkey-glide-csharp "${WORK_DIRECTORY}/valkey-glide-csharp"

cd "${WORK_DIRECTORY}/valkey-glide-csharp"
dotnet build sources/Valkey.Glide/ --configuration Release

build_output="sources/Valkey.Glide/bin/Release/net8.0"
cp "${build_output}/Valkey.Glide.dll" "${OUTPUT_DIRECTORY}/"
cp "${build_output}"/libglide_rs.* "${OUTPUT_DIRECTORY}/"
emit_client_input "${OUTPUT_DIRECTORY}" Valkey.Glide.dll
