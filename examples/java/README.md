# Java examples

Runnable Java code behind the Valkey GLIDE documentation. Each class under `src/main/java/examples/` other than `support` is one scenario with its own Gradle `run<ClassName>` task. Every scenario runs in a fresh process against disposable Valkey servers. Gradle pins `io.valkey:valkey-glide` through `gradle.properties` and `gradle.lockfile`, and the compiler treats warnings as errors.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Java scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language java
```
