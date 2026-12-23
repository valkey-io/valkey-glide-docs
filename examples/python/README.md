# Python examples

Runnable Python code behind the Valkey GLIDE documentation. Each top-level `.py` file is one scenario. Every scenario runs in a fresh process against disposable Valkey servers. The project pins `valkey-glide` in `pyproject.toml` and `uv.lock`, and mypy type-checks every file.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Python scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language python
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a built async-client `.whl`, installed in place of the locked client. `scripts/examples/prepare/python.sh` builds it with `python3 dev.py build --client async --mode release --wheel` from `valkey-glide/python`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/python.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language python $(scripts/examples/prepare/client-arguments.sh .cache/clients python)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
