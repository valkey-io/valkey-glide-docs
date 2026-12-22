# PHP examples

Runnable PHP code behind the Valkey GLIDE documentation. Each top-level `.php` file other than `support.php` is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The checker builds the extension release pinned in `glide-release.json` from its archive, lints every file, and runs each scenario with that extension.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every PHP scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language php
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a compiled `valkey_glide.so`, loaded with `php -d extension=`. `scripts/examples/prepare/php.sh` builds it with the FFI build, `phpize`, `./configure --enable-valkey-glide`, and `make` from `valkey-glide-php`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/php.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language php $(scripts/examples/prepare/client-arguments.sh .cache/clients php)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
