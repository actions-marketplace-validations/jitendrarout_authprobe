# Role access matrix (`--roles`, check ROLE-001)

`AUTHZ-001` sends one low-privilege token to the routes you marked as privileged. When an API has several roles you want a full table: **every role against every endpoint, compared with what each role is meant to reach.**

## 1. Write the policy

`roles.json` (tokens are never stored in the file, only where to get them):

```json
{
  "roles": {
    "admin":     { "tokenEnv": "HP_ADMIN",   "allow": ["*"] },
    "clinician": { "tokenEnv": "HP_CLIN",    "allow": ["/api/v1/*"], "deny": ["/api/v1/notification-templates*", "/api/v1/routing-rules*"] },
    "patient":   { "tokenEnv": "HP_PATIENT", "allow": ["GET /api/v1/me", "/api/v1/patients/{id}/*", "/api/v1/my-*"] }
  }
}
```

- A rule is `[METHOD ]pattern`. `*` matches anything including slashes, `{x}` matches exactly one path segment (parameter names do not matter), and `:id` is accepted too.
- **Deny wins over allow, and anything not allowed is denied.** Keep the list short and write only what the role may do.
- `tokenCmd` (a command that prints a token, no shell) can be used instead of `tokenEnv`. Prefer it for applications with short sessions: the matrix runs after every other check, and authprobe runs `tokenCmd` again right before the matrix (and before each flow), so an idle-session timeout during the main pass does not empty the role's column.

## 2. Get one token per role and run

```
export HP_ADMIN=...  HP_CLIN=...  HP_PATIENT=...
node authprobe.mjs --base-url http://localhost:3000 --i-have-authorization \
  --openapi openapi.json --roles roles.json --no-mutating --out ./authprobe-report-roles
```

`--scenarios ROLE-001 --core-only` runs only the matrix. Add `--include-mutating` on a disposable database to include POST, PUT, PATCH and DELETE: the request really runs with each role's token, so a role that is allowed performs the operation.

### Each role's own records, bodies and queries

Roles usually own different records, so one shared sample id makes every other role look denied. Give each role its own ids (by path-parameter name) and, where an endpoint needs it, specific samples:

```json
"member": { "tokenEnv": "T_MEMBER", "allow": ["GET /orders/{id}"],
  "ids": { "id": "42", "username": "name1" },
  "samples": [
    { "match": "POST /orders", "body": { "sku": "a1", "qty": 1 } },
    { "match": "GET /orders/{id}/items", "ids": { "id": "43" }, "query": { "page": "2" } },
    { "match": "GET /reports/{id}", "path": "/reports/2024-01" }
  ] }
```

`match` uses the same rules as `allow`/`deny`. A sample's `path` replaces the path outright; `ids` replace `{name}` segments; `query` and `body` are added to that role's request only. The curl in a finding uses the same values.

## 3. Read the result

- **Escalation** (FAIL, high): a role got a 2xx on an endpoint its policy denies. The finding names the roles and carries a curl command with `${ROLE_<NAME>_TOKEN}` in place of the token.
- **Refused where the policy allows**: reported in the matrix, not as a failure. Causes: your policy is wrong, an object-level rule (the sample id belongs to someone else), or a real bug. Check these before concluding anything.
- **Unclear**: 400/422 (validation answered first), 404/405/410, redirects and server errors say nothing certain about authorization. They are shown as `?` and never counted as a pass.
- Warnings at the top of the matrix: a role whose every request was refused (401, or a redirect to the sign-in page: an expired token or session), a `tokenEnv` role whose token is more than 20 minutes old when the matrix starts, or a role that never received a 2xx (wrong token, wrong ids, wrong bodies). Fix those first; that column is meaningless until then.
- A "no credentials" column shows what an anonymous request got, taken from AUTH-001.

Public endpoints, relative duplicates and data-reset routes are left out and counted. The summary line and the report say how many.

## Reset and session-ending routes

Routes that wipe or reseed data (create_db, reset, truncate, ...) are skipped and listed by name; `--include-reset` probes them last. Routes that end a session (logout, revoke, token refresh) run after the others, and with `tokenCmd` a fresh token is fetched for the role before each of them. On these routes a redirect to the sign-in page is what a successful logout looks like, so it counts as access for a role the policy allows (and as unclear for one it denies). Add your own with `--session-ending '<rules>'`.

## Limits

The matrix tests **function-level** access (which role can call which route). It does not prove that a role sees only its own records; use `--owned-resources` and `--other-user-token-env` for that. It compares behaviour with the policy you wrote, so a wrong policy gives wrong answers. It is only as good as the sample ids and bodies it sends.
