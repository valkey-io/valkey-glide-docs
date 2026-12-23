# Contributing to Valkey GLIDE Documentation

Thank you for your interest in contributing to the Valkey GLIDE documentation!

## Branches Overview

| Branch   | Purpose                                                                          |
| -------- | -------------------------------------------------------------------------------- |
| `main`   | Integration branch — all PRs target here                                         |
| `public` | Production — deploys the live site at [glide.valkey.io](https://glide.valkey.io) |

In general:

- Open all PRs against `main`.
- On release day, `main` is merged onto `public` triggering a deployment.
- Only urgent fixes are accepted directly into `public`.

## Getting Started

1. Fork the repository
2. Clone your fork:

   ```bash
   git clone git@github.com:<your-username>/valkey-glide-docs.git
   cd valkey-glide-docs
   ```

3. Install dependencies:

   ```bash
   pnpm install
   ```

4. Start the dev server:

   ```bash
   pnpm dev
   ```

## Making Changes

1. Create a branch from `main`:

   ```bash
   git checkout -b your-username/short-description
   ```

2. Make your changes in `src/content/docs/`
3. Verify your changes build correctly:

   ```bash
   pnpm build
   ```

4. Format your code:

   ```bash
   pnpm format
   ```

## Code Examples

Client code on pages comes from runnable projects under `examples/<language>/`. The `CodeSnippet` component renders a file or named regions of it inside a `ClientTab`, so readers see code the checker has run. Install commands, shell commands, and output blocks stay inline in the page.

```mdx
<ClientTabs>
  <ClientTab slot="python">
    <CodeSnippet
      file="/examples/python/quickstart_simple_ping.py"
      region="simple-ping"
    />
  </ClientTab>
  <ClientTab slot="csharp">
    <CodeSnippet
      file="/examples/csharp/SimplePing.cs"
      region="usings,simple-ping"
    />
  </ClientTab>
</ClientTabs>
```

Import `ClientTabs`, `ClientTab`, and `CodeSnippet` as in [quickstart.mdx](./src/content/docs/getting-started/quickstart.mdx).

### Snippet markers

Mark a region in the example file with a start and end comment in the language's comment style:

```python
# snippet-start:[simple-ping]
client = await GlideClient.create(config)
# snippet-end:[simple-ping]
```

- Names use lowercase letters, digits, and hyphens (`[a-z0-9-]+`), and are unique within a file.
- Put each marker alone on its line. `#`, `//`, and `/* */` comments work as the file type allows; see `src/lib/example-source.ts`.
- Regions may nest but must not overlap. Markers never appear in rendered output.
- `region="imports,main"` renders the listed regions in that order, separated by a blank line. Omit `region` to render the whole file.

The build fails on a missing file, a missing region, an unknown or duplicate region name, a malformed marker, an unclosed or unexpected end marker, a marker style the file type does not allow, and overlapping regions.

### Adding a scenario

Each scenario is one runnable unit that creates its own client, such as a file, class, or `cmd/` directory. Follow the layout in the language's README: [C#](./examples/csharp/README.md), [Go](./examples/go/README.md), [Java](./examples/java/README.md), [Node.js](./examples/node/README.md), [PHP](./examples/php/README.md), [Python](./examples/python/README.md), [Ruby](./examples/ruby/README.md).

If the page documents output the code prints instead of throwing, add the expected text to the language's `expected-output.json`. Keep every language tab equivalent: same keys, values, hosts, ports, and flow.

### Running the checks

Run the checker inside the examples container. It needs Docker and runs from `examples/`:

```bash
cd examples
docker compose up -d --build --wait
docker compose exec -T examples-runner node scripts/examples/check.mjs --mode release
docker compose down
```

Add `--language <name>` to check one language. Each language README shows its own command.

- **Release mode** (`--mode release`, the default) uses the client versions pinned in each project. CI runs it for pull requests into `public`.
- **Dev mode** (`--mode dev`) uses clients built from each client repository's `main` branch. CI runs it for pull requests into `main` and daily. Locally, prepare the clients first and pass them with `--client`. See [Release mode and dev mode](./examples/README.md#release-mode-and-dev-mode).

On the Amazon network, Go modules must come from the BrazilMakeGo proxy. Set `EXAMPLES_GOPROXY` and `EXAMPLES_GOSUMDB` to point at `host.lima.internal` (Colima) or `host.docker.internal` (Docker Desktop), and rerun `docker compose up` with `--force-recreate` whenever they change. See [Go module proxy](./examples/README.md#go-module-proxy).

### Unreleased APIs

An example that uses an API that exists only on a client's `main` branch passes dev mode but fails release mode. Pull requests into `public` run release mode, so that page cannot be promoted until the client ships the API. Note the dependency in your PR description.

## Commit Guidelines

All commits must be signed off to certify the [Developer Certificate of Origin (DCO)](https://developercertificate.org/):

```bash
git commit --signoff -m "Your commit message"
```

## Submitting a Pull Request

1. Push your branch to your fork
2. Open a PR targeting `main`
3. Ensure CI checks pass (build, formatting, link validation)
4. Feel free a ping a maintainer for review.

## Code Standards

- Run `pnpm format` before committing
- Run `pnpm build` to catch broken internal links
- Use relative links for internal pages
- Every `.mdx` file must include `title` and `description` in frontmatter

## Reporting Issues

For any bugs, issues, or suggestions feel free to create an issue on our Github.

## AI Agent Support

This project includes an [AGENTS.md](./AGENTS.md) file that provides AI coding agents with project context, architecture details, build commands, and content guidelines.
