# Python examples

Runnable Python code behind the Valkey GLIDE documentation. Each top-level `.py` file is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The project pins `valkey-glide` in `pyproject.toml` and `uv.lock`, and mypy type-checks every file.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Python scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language python
```
