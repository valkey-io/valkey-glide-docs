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

Only release mode exists. It validates against the public client releases pinned in each project.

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
