# Java examples

Runnable Java code behind the Valkey GLIDE documentation. Each class under `src/main/java/examples/` other than `support` is one scenario with its own Gradle `run<ClassName>` task. Every scenario runs in a fresh process against disposable Valkey servers. Gradle pins `io.valkey:valkey-glide` through `gradle.properties` and `gradle.lockfile`, and the compiler treats warnings as errors.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every Java scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language java
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a local Maven repository holding `io/valkey/valkey-glide` with the Java and platform artifacts. `scripts/examples/prepare/java.sh` builds it with `./gradlew publishToMavenLocal` from `valkey-glide/java`, with `-Dmaven.repo.local` pointing at the output directory.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/java.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language java $(scripts/examples/prepare/client-arguments.sh .cache/clients java)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
