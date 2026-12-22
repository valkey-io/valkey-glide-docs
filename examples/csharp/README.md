# C# examples

Runnable C# code behind the Valkey GLIDE documentation. Each entry in `Program.cs` is one scenario that the launcher runs by name. Every scenario runs in a fresh process against disposable Valkey servers. NuGet pins `Valkey.Glide` in `ValkeyGlideExamples.csproj` and `packages.lock.json`, and the compiler treats warnings as errors.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every C# scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language csharp
```

## Dev mode

Dev mode checks these scenarios against a client prepared from the client repository's `main` branch. The input is a directory with `Valkey.Glide.dll` and the matching `libglide_rs` native library. `scripts/examples/prepare/csharp.sh` builds it with `dotnet build sources/Valkey.Glide/ --configuration Release`, which is what `task build target=lib` runs in `valkey-glide-csharp`.

```bash
cd examples
docker compose run --rm --no-deps examples-runner scripts/examples/prepare/csharp.sh
docker compose exec -T examples-runner sh -c \
  'node scripts/examples/check.mjs --mode dev --language csharp $(scripts/examples/prepare/client-arguments.sh .cache/clients csharp)'
```

See [Release mode and dev mode](../README.md#release-mode-and-dev-mode) for the input rules.
