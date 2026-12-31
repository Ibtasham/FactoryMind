# Contributing to FactoryMind

Thanks for your interest in improving FactoryMind. Contributions are welcome, especially those that improve engineering correctness, reproducibility, accessibility, reliability, and documentation.

FactoryMind is an Industrial & Production Engineering decision-support workbench. Its numerical engines are intended to remain deterministic, testable, and independent of the UI.

## Before you start

1. Read the [README](README.md) to understand the modules and current architecture.
2. Search existing issues and pull requests before opening a new one.
3. For a substantial change, open an issue first to discuss the problem and proposed approach.
4. Keep pull requests focused. One coherent change is easier to review than a collection of unrelated changes.

## Development setup

Requirements:
- Node.js 20 or newer
- Bun (recommended; the repository includes `bun.lock`)

Install dependencies:

```bash
bun install --frozen-lockfile
```

Start the development server:

```bash
bun run dev
```

## Quality checks

Run the complete verification pipeline before submitting a pull request:

```bash
bun run verify
```

This runs:
- TypeScript type checking
- Repository static checks
- Unit and integration tests
- Production builds

For a focused test run, use the relevant script from `package.json`, such as `bun run test:math`, `bun run test:des`, or `bun run test:integration`.

If a check cannot be run locally, say so clearly in the pull request and include the reason. Do not report checks as passing unless they were actually run.

## Engineering principles

### Numerical correctness
- Prefer pure TypeScript functions for mathematical and simulation logic.
- Keep engineering calculations separate from React components and browser APIs.
- Document equations, units, assumptions, boundary conditions, and limitations.
- Validate inputs explicitly. Avoid silently converting invalid inputs into plausible-looking outputs.
- Add tests for normal cases, edge cases, invalid inputs, and known analytical results where applicable.
- When comparing models, use an appropriate baseline and avoid data leakage.

### Data integrity and provenance
- Clearly distinguish user-provided data, illustrative/synthetic demo data, deterministic calculations, and simulation outputs.
- Never present synthetic demonstration results as measured factory performance.
- Do not add fabricated performance claims, savings estimates, or accuracy figures.

### User experience
- Preserve responsive layouts and keyboard accessibility.
- Provide useful empty, loading, validation, and error states.
- Avoid destructive workspace changes without clear user confirmation.
- Keep AI-generated explanations grounded in computed results; deterministic engines remain authoritative for numerical outputs.

### Dependencies and security
- Prefer existing dependencies and platform APIs over adding packages.
- Explain why a new dependency is necessary.
- Never commit API keys, credentials, private datasets, or personal information.
- Keep secrets server-side and document required environment variables in the appropriate example file.

## Pull request checklist

A good pull request should include:
- A clear description of the problem and the chosen solution.
- The affected modules and any relevant engineering assumptions.
- Tests added or updated for behavior changes.
- Screenshots or a short recording for meaningful UI changes.
- Verification results, including any checks not run.
- Documentation updates when behavior, setup, or assumptions change.

The maintainer may request changes, ask for a smaller scope, or close a contribution that is out of scope. Please keep discussion respectful and technical.

## Scope

FactoryMind is an educational and decision-support workbench. Unless a module explicitly documents otherwise, its sample data and simulations are not validated for safety-critical or production-control use. Contributions must not imply that the application replaces qualified engineering review or plant-specific validation.
