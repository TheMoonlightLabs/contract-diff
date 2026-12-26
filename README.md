# contract-diff

Zero-dependency Node.js 22 CLI, library, and Cloudflare Worker for JSON Schema / OpenAPI contract validation and breaking-change detection.

## Features
- **Validator (`src/validator.mjs`)**: JSON Schema Draft-07 / 2020-12 core subset (`type`, `required`, `properties`, `additionalProperties`, `items`, `enum`, `const`, `minimum`/`maximum`, `minLength`/`maxLength`, `pattern`, `oneOf`/`anyOf`/`allOf`, local `$ref`).
- **Breaking-Change Diff (`src/diff.mjs`)**: Detects removed properties, newly required fields, narrowed types, removed enum values, and tightened constraints.
- **CLI (`bin/cli.mjs`)**: `contract-diff validate <schema> <data>` and `contract-diff diff <old> <new> [--json]`.
- **Cloudflare Worker (`worker/index.mjs`)**: `GET /health`, `POST /validate`, `POST /diff`.

## Install
```bash
npm install -g contract-diff
# or run from source with Node 22+
node bin/cli.mjs --help
```

## Quick Start
```bash
npm test
node bin/cli.mjs validate schema.json data.json
node bin/cli.mjs diff old.json new.json --json
```
