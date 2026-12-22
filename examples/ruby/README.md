# Ruby examples

Runnable Ruby code behind the Valkey GLIDE documentation. Each top-level `.rb` file is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. Bundler pins `valkey-glide-rb` in `Gemfile` and `Gemfile.lock`.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Ruby scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language ruby
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a built `.gem`, installed into a scratch gem home. `scripts/examples/prepare/ruby.sh` builds it with `rake native:build`, `rake native:package`, and `rake build` from `valkey-glide-ruby`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/ruby.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language ruby $(scripts/examples/prepare/client-arguments.sh .cache/clients ruby)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
