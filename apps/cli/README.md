# OKF CLI

Command-line tools for validating, exploring, embedding, and querying Open
Knowledge Format bundles.

## Run locally

The CLI is experimental and currently run from a repository checkout:

```bash
bun run dev --help
```

Use it against any local OKF bundle:

```bash
bun run dev validate ./path/to/okf-bundle
bun run dev graph ./path/to/okf-bundle --json
bun run dev concept ./path/to/okf-bundle concept-id
```

The validation, graph, bundle, and concept commands work without API keys. The
`embed` and `query` commands also need a running ChromaDB instance and
`OPENAI_API_KEY`, because they create embeddings.

The `validate`, `graph`, and `query` commands provide `--json` output for
automation. Their schemas are experimental and covered by repository tests.
