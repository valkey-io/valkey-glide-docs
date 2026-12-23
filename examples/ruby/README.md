# Ruby examples

Runnable Ruby code behind the Valkey GLIDE documentation. Each top-level `.rb` file is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. Bundler pins `valkey-glide-rb` in `Gemfile` and `Gemfile.lock`.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Ruby scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language ruby
```
