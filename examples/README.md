# Documentation examples

Runnable code behind the Valkey GLIDE documentation. Pages render checked-in files from this directory with the `CodeSnippet` component, so the code readers see is the code the checker runs.

Each language directory holds a normal project: manifest, lock file, compiler settings, scenarios, and support code. Every scenario creates its own client, runs in a fresh process, and fails the check when it throws, exits non-zero, or misses the output listed in the language's `expected-output.json`.

## Run the checks

Compose builds a toolchain container for all seven languages and starts a standalone Valkey server and a single-node cluster. The checker runs inside that container. It never starts or stops Docker.

```bash
cd examples
docker compose up -d --build --wait
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release
docker compose down
```

Select languages with `--language`, which you can repeat:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language python --language go
```

The first run downloads packages into named volumes, which `docker compose down` keeps. Add `--volumes` to delete them. Before every scenario the checker flushes both Valkey servers. It does so only because the runner marks them disposable with `EXAMPLES_VALKEY_DISPOSABLE=1`, and it refuses to flush anything else.

The checker fails if a run creates, changes, or deletes a file under `examples/` outside build and dependency output such as `node_modules`, `dist`, and `build`.

## Release mode and dev mode

Release mode (`--mode release`, the default) validates against the public client releases pinned in each project. Use it for anything that documents a published version.

Dev mode (`--mode dev`) validates against a client that someone prepared before running the checker. Use it when a page documents an API that exists only on a client repository's `main` branch. The checker never clones a repository, picks a revision, or builds a client, and dev mode never falls back to the released client. A language without a prepared input fails with a usage error.

Pass one prepared input per language with `--client <language>=<path>`, which you can repeat, or with the `EXAMPLES_CLIENT_<LANGUAGE>` environment variable. The flag wins. The checker validates each input before running anything and reports a missing or malformed input as an infrastructure failure. Dev mode never edits tracked files under `examples/`; adapters work in a scratch copy under `.cache/examples`.

| Language | Prepared input (`--client` value)                                                      | Build followed by `prepare/<language>.sh`                 |
| -------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| C#       | Directory with `Valkey.Glide.dll` and the matching `libglide_rs` native library       | `valkey-glide-csharp` `DEVELOPER.md`, "Build"             |
| Go       | Module directory with `go.mod`, generated `internal/protobuf`, and `rustbin/` outputs  | `valkey-glide` `go/DEVELOPER.md`, "Building and installation steps" |
| Java     | Local Maven repository containing the Java and platform artifacts                      | `valkey-glide` `java/DEVELOPER.md`, "Running Examples App" |
| Node.js  | Packed npm `.tgz`                                                                      | `valkey-glide` `node/DEVELOPER.md`, "Building and installation steps" |
| Python   | Built async-client `.whl`                                                              | `valkey-glide` `python/DEVELOPER.md`, "Build"             |
| PHP      | Compiled `valkey_glide.so`                                                             | `valkey-glide-php` `DEVELOPER.md`, "Steps for building and installing from source" |
| Ruby     | Built `.gem`                                                                           | `valkey-glide-ruby` `DEVELOPER.md`, "Local Setup"         |

### Prepare a client

The runner is a Linux container, so native libraries must be built for Linux. The preparation scripts build inside the runner, check out the client repository's `main` at depth 1, run that repository's own documented build, print the resolved commit, and leave the result in `.cache/clients/<language>` of this repository:

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/python.sh
```

Only these repositories are allowed: `valkey-io/valkey-glide` for Python, Node.js, Java, and Go, and `valkey-io/valkey-glide-csharp`, `valkey-io/valkey-glide-php`, and `valkey-io/valkey-glide-ruby`. To test a client change that is not on `main`, build it with that repository's documented build and place the result under this checkout, which the runner mounts at `/workspace`. Paths are relative to the repository root inside the container.

### Run dev mode

`prepare/client-arguments.sh` prints a `--client` argument for each prepared language under `.cache/clients`; name languages to restrict it to the ones you select. Or name the inputs yourself:

```bash
cd examples
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode dev \
  --language python --client python=.cache/clients/python/valkey_glide-2.7.0-cp313-cp313-manylinux_2_28_aarch64.whl
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language python $(scripts/examples/prepare/client-arguments.sh .cache/clients python)'
```

The summary lists the resolved client version for each language.

### CI

Pull requests into `main` and a daily scheduled run use dev mode. A prepare job per language builds that client inside the runner image and uploads the result, then the check job downloads every input and runs the checker. Pull requests into `public` use release mode. A manual run chooses either mode. No job uses secrets, so pull requests from forks run the same way.

## Go module proxy

On the Amazon corporate network, Go downloads must go through the approved BrazilMakeGo proxy. Start it from a BrazilMakeGo 3 package:

```bash
BGO_PROXY_PORT=8700 brazil-build proxy
```

Then pass it to Compose. Inside a Colima (Lima) container the host is `host.lima.internal`; Docker Desktop uses `host.docker.internal`. `--force-recreate` makes Compose pick up changed variables:

```bash
export EXAMPLES_GOPROXY=http://host.lima.internal:8700
export EXAMPLES_GOSUMDB="sum.golang.org http://host.lima.internal:8700/sumdb/sum.golang.org"
docker compose up -d --build --wait --force-recreate
```

The runner entrypoint writes `GOPROXY`, `GOSUMDB`, and `GONOSUMDB` into Go's settings from `EXAMPLES_GOPROXY`, `EXAMPLES_GOSUMDB`, and `EXAMPLES_GONOSUMDB` only when they are set, so outside Amazon Go keeps its default settings. Do not use `GOPROXY=direct` or a public mirror on that network.

To regenerate `examples/go/go.sum` after changing the pinned version, run this inside the runner with the proxy configured:

```bash
docker compose exec -T examples-runner sh -c 'cd examples/go && GOFLAGS=-mod=mod go mod tidy'
```
