# Node.js examples

Runnable Node.js code behind the Valkey GLIDE documentation. Each file under `src/` other than `src/support/` is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The project pins `@valkey/valkey-glide` in `package.json` and `package-lock.json`, and `tsc` type-checks and compiles every file.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Node.js scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language node
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a packed npm `.tgz`, installed over the pinned client in a scratch copy of the project. `scripts/examples/prepare/node.sh` builds it with `npm run build:release` and `npm pack` from `valkey-glide/node`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/node.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language node $(scripts/examples/prepare/client-arguments.sh .cache/clients node)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
