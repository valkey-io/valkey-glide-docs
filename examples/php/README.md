# PHP examples

Runnable PHP code behind the Valkey GLIDE documentation. Each top-level `.php` file other than `support.php` is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The checker builds the extension release pinned in `glide-release.json` from its archive, lints every file, and runs each scenario with that extension.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every PHP scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language php
```
