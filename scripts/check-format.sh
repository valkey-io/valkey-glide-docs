#!/usr/bin/env bash

# Check remark lint and compare the docs with the formatter's output.
#
# remark-mdx does not fully understand Starlight's custom directives (e.g. Aside, Tabs),
# causing false "no-undefined-references" warnings for bracket syntax like [!NOTE].
# This script will run remark and filter out those specific warnings, while still catching any other real warnings.

cd "$(dirname "$0")/.." || exit 1
repo_root="$PWD"
docs_root="src/content/docs"
docs_glob="$docs_root/**/*.{md,mdx}"

scratch=$(mktemp -d) || exit 1
trap 'rm -rf -- "$scratch"' EXIT
mkdir -p "$scratch/src/content" || exit 1
# Materialize links so the formatter cannot write through them to the source.
cp -RL "$docs_root" "$scratch/src/content/" || exit 1

output=$(
  cd "$scratch" &&
    "$repo_root/node_modules/.bin/remark" "$docs_glob" --rc-path "$repo_root/.remarkrc.json" --output --no-color 2>&1
)
remark_exit=$?

if [ $remark_exit -ne 0 ]; then
  echo "$output"
  echo ""
  echo "❌ FAIL: Remark exited with error code $remark_exit"
  exit 1
fi

# Filtering out expected warnings; These warnings are bracket syntax warnings as a result of Starlight's aside shorthand syntax.
filtered=$(echo "$output" | grep -v '^[0-9]*:[0-9]*-[0-9]*:[0-9]* *warning Unexpected reference to undefined definition, expected corresponding definition (`.*`) for a link or escaped opening bracket (`\\\\*\[`) for regular text *no-undefined-references *remark-lint$')

unexpected_warnings=$(echo "$filtered" | grep '^[0-9]*:[0-9]*-[0-9]*:[0-9]* *warning .*')

if [ -n "$unexpected_warnings" ]; then
  echo "$output"
  echo ""
  echo "❌ FAIL: Remark lint found unexpected warnings"
  exit 1
fi

if ! (cd "$scratch" && bash "$repo_root/scripts/fix-remark-escapes.sh") >"$scratch/escapes.log" 2>&1; then
  cat "$scratch/escapes.log"
  echo "❌ FAIL: Could not fix escapes in the temporary docs copy"
  exit 1
fi

diff -qr "$docs_root" "$scratch/$docs_root"
case $? in
  0) echo "✅ PASS: MDX lint and formatting checks passed" ;;
  1) echo "❌ FAIL: Run pnpm format:mdx and commit the formatting changes"; exit 1 ;;
  *) echo "❌ FAIL: Could not compare the docs with the formatted copy"; exit 1 ;;
esac
