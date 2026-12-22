# C# examples

Runnable C# code behind the Valkey GLIDE documentation. Each entry in `Program.cs` is one scenario that the launcher runs by name. Every scenario runs in a fresh process against disposable Valkey servers. NuGet pins `Valkey.Glide` in `ValkeyGlideExamples.csproj` and `packages.lock.json`, and the compiler treats warnings as errors.

`expected-output.json` lists text that a scenario's standard output must contain. It covers documented code that prints a failure instead of throwing.

Start the environment as described in [examples/README.md](../README.md), then run every C# scenario from `examples/`:

```bash
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release --language csharp
```
