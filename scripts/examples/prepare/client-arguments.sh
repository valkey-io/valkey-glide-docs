#!/usr/bin/env bash
# Prints the checker arguments for the prepared clients under <output-root>. Name
# languages to restrict the output to them; the checker rejects a --client for a
# language it was not asked to check.
#
#   scripts/examples/prepare/client-arguments.sh .cache/clients [language...]
#   --client csharp=.cache/clients/csharp
#   --client node=.cache/clients/node/valkey-valkey-glide-2.7.0.tgz
#
# File inputs resolve to their single file; directory inputs resolve to the directory.
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

output_root="${1:?usage: client-arguments.sh <output-root> [language...]}"
shift
languages=("$@")
if [[ "${#languages[@]}" -eq 0 ]]; then
    languages=(csharp go java node php python ruby)
fi

input_path() {
    local language="$1"
    local directory="${output_root}/${language}"
    case "${language}" in
        node) single_file "${directory}" .tgz ;;
        python) single_file "${directory}" .whl ;;
        ruby) single_file "${directory}" .gem ;;
        php) echo "${directory}/valkey_glide.so" ;;
        *) echo "${directory}" ;;
    esac
}

for language in "${languages[@]}"; do
    if [[ -d "${output_root}/${language}" ]]; then
        echo "--client ${language}=$(input_path "${language}")"
    fi
done
