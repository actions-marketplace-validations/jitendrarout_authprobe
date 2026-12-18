# Flows: multi-step checks you write

A flow replays steps in order, each with the credentials it names. Use it for rules that need more than one request: "the first user creates a record, the second user must not read it". authprobe does not invent steps or data; it only runs what the file says, and write steps run only where mutating requests are allowed (default for localhost; `--include-mutating` elsewhere).

```bash
node authprobe.mjs --base-url http://localhost:3000 --i-have-authorization \
  --token-env MAIN_TOKEN --other-user-token-env OTHER_TOKEN --flows flows.json
```

```json
{ "flows": [ {
    "name": "another user cannot read a private note",
    "severity": "high",
    "steps": [
      { "as": "main",  "request": "POST /notes", "body": { "title": "{{rand}}", "secret": "s-{{rand}}" }, "expect": "2xx", "setup": true, "capture": { "id": "json:id" } },
      { "as": "other", "request": "GET /notes/{{id}}", "expect": "hidden", "bodyNotContains": ["s-{{rand}}"] },
      { "as": "none",  "request": "GET /notes/{{id}}", "expect": "denied" },
      { "as": "main",  "request": "DELETE /notes/{{id}}", "cleanup": true } ] } ] }
```

| Field | Meaning |
|---|---|
| `as` | `main` (`--token-env`/`--token-cmd`), `other` (`--other-user-token-env`), `none` (no credentials) or a role name from `--roles` |
| `request` | `"METHOD /path"`; add `query`, `body` (object or string), `form` or `headers` |
| `expect` | a status, a list of statuses, `"2xx"`, `"denied"` (401 or 403) or `"hidden"` (401, 403 or 404) |
| `bodyContains` / `bodyNotContains` | strings the answer must / must not contain |
| `capture` | `{ "id": "json:path.to.id" }`, `"header:location"` or `"regex:(\\d+)"`; use it as `{{id}}`. `{{rand}}` is a fresh value per flow |
| `setup` | if this step does not meet its expectation the flow is an ERROR (the scene could not be set), not a finding |
| `cleanup` | always runs at the end and never changes the verdict |

Right before each flow, authprobe fetches fresh tokens for the identities it uses (`main` with `--token-cmd`, a role with `tokenCmd`), because flows run near the end of a long run. A step refused with 401 or a redirect to the sign-in page, for an identity whose token could not be fetched again, says that an expired session may be the cause.

A step that does not meet its expectation is a FLOW-001 finding with the flow's `severity` (default high). A flow whose credentials or write permission are missing is a SKIP that says what is missing. Captured values whose name looks like a secret (`token`, `secret`, `key`, `password`, `code`...) are removed from every report file.
