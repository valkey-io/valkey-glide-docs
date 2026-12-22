# Node.js examples

Runnable Node.js code behind the Valkey GLIDE documentation. Each file under `src/` other than `src/support/` is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The project pins `@valkey/valkey-glide` in `package.json` and `package-lock.json`, and `tsc` type-checks and compiles every file.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Node.js scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language node
```
