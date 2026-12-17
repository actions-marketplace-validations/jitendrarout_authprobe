# Security Policy

## Reporting a vulnerability in authprobe
Report privately through GitHub Security Advisories on this repository. Please do not open public issues for security problems. We aim to acknowledge reports within 5 business days and to ship a fix or mitigation for confirmed issues in the next patch release.

## Supported versions
The latest minor release receives fixes.

## Using the tool safely
authprobe sends attack-style requests. Use it only against systems you are authorised to test, and read `docs/RESPONSIBLE_USE.md`. The bundled `fixtures/vulnerable-api.mjs` and the apps under `examples/` are deliberately insecure and must never be deployed.
