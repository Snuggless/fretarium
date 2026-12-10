# Security policy

## Supported versions

Only the latest Fretarium release is supported with security fixes.

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Use GitHub's private vulnerability-reporting feature for this repository when
it is available. Otherwise open a private security advisory through GitHub.
Do not file public issues for vulnerabilities and do not include a working
secret, token, private user data, or destructive proof of concept.

Include:

- Affected version or commit
- A clear description and expected impact
- Minimal reproduction steps
- Browser or static-hosting conditions
- A non-destructive proof of concept when one is necessary

The maintainer will acknowledge a credible report as soon as practical and
coordinate disclosure after a fix is available.

## Project security boundary

Fretarium is a static client application with no backend, account, analytics,
telemetry, or remote application-data endpoint. Contributions must not add
secrets, external runtime requests, unsafe dynamic HTML from user content, or
unvalidated state imports. Browser storage is user-controlled and is never
treated as trusted input.
