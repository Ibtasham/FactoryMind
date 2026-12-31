# Security Policy

## Supported versions

Security fixes are currently applied to the latest version on the default branch. There is no separate long-term-support release line.

## Reporting a vulnerability

Please do not publish exploitable vulnerability details in a public issue.

Use GitHub's **Report a vulnerability** feature on the repository's Security tab when it is available. If private vulnerability reporting is unavailable, contact the repository maintainer privately through GitHub before sharing technical details publicly.

Include:
- A concise description of the issue and its potential impact.
- The affected version, commit, or file path.
- Reproduction steps or a proof of concept, where safe.
- Any suggested mitigation.

Please allow reasonable time for investigation and a fix before public disclosure. Do not access, modify, or delete data that does not belong to you while investigating a suspected issue.

## Security considerations

- Never commit API keys, tokens, passwords, or production credentials.
- Treat imported CSV/JSON data and generated reports as untrusted input.
- Keep optional AI provider credentials on the server; do not expose them in browser bundles.
- Report suspected secret exposure promptly so the credential can be revoked and rotated.
