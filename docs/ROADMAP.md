# Roadmap: deeper per-endpoint coverage

Checks are grouped by what they need from the user. Items marked (needs input) are skipped, never failed, when the input is absent.

## Near term
- **Suppressions/baseline file** so teams can record accepted risks and fail only on new findings.
- **Config file** (`authprobe.config.json`) instead of long command lines.
- **Standalone binaries** (Node SEA or Bun) once the npm and Docker paths are stable.
- ~~BOLA / IDOR (API1)~~ shipped as AUTHZ-002.
- **Tenant isolation** (needs input): same as BOLA but across tenants/organizations.
- **Audience and issuer binding (API2)** (needs input): token from a different audience/issuer must be rejected.
- **Scope matrix**: per-endpoint minimum-scope probing using tokens with each declared scope.
- **Token lifecycle**: revoked/logged-out token reuse, refresh-token replay (needs input).
- **YAML OpenAPI** and Postman/HAR import.

## Medium term
- **Algorithm downgrade (RS256 to HS256 with the public key)** (needs the public key or JWKS URL).
- **Rate limiting on auth failures (API4)**: bounded burst of invalid credentials, expect 429 or lockout signal (opt-in, noisy).
- **Mutating-method suite** with safe request bodies derived from the schema (opt-in).
- **GraphQL and gRPC-web** authorization probes (field-level and introspection access).
- **Mass assignment and property-level authorization (API3)** from response/request schemas.

## Evaluation
- Benchmark against OWASP crAPI and VAmPI; publish precision/recall per check.
- Compare with ZAP, Autorize, Schemathesis and RESTler; publish the comparison.
- Short technical paper (arXiv) describing the check catalogue and evaluation.
