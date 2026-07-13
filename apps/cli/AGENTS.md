# apps/cli

Main CLI tool for interacting with OKF bundles.

## Current State

Experimental CLI for validating and exploring OKF bundles. It currently offers
`validate`, `bundle`, `concept`, `graph`, `embed`, and `query` commands.

## Stack

- Effect unstable CLI (`effect/unstable/cli`)
- `@effect/platform-bun` (BunRuntime, BunServices)

## Patterns

- Root command via `Command.make("cli")` with subcommands composed via
  `Command.withSubcommands`
- Each subcommand lives in `src/commands/<name>.ts`
- Args and options use `Command.make` with `Args` and `Options` from
  `effect/unstable/cli`
- Entry point provides `BunServices.layer` and runs with `BunRuntime.runMain`

## Run

```bash
bun dev --filter=cli
```

Use `bun run build --filter=@lloydrichards/edu_effect-okf` to build the
distributable CLI. Commands that support `--json` are intended for automation.
