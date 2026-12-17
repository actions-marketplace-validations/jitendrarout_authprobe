# Settings file, environment variables and the review packet

## One command instead of a long flag list

```
node authprobe.mjs --init          # writes .authproberc.json
export AUTHPROBE_TOKEN='<a token for a test user>'
node authprobe.mjs --i-have-authorization
```

`.authproberc.json` is a JSON object of long option names (without the leading dashes):

```json
{ "base-url": "http://localhost:3000", "repo": ".", "token-env": "AUTHPROBE_TOKEN", "no-mutating": true, "fail-on": "high" }
```

Every option works: `true` turns a switch on, a list repeats a repeatable option. Use `--rc other.json` for another file.

Every option also reads `AUTHPROBE_<OPTION>` from the environment (`AUTHPROBE_BASE_URL`, `AUTHPROBE_NO_MUTATING=1`, `AUTHPROBE_FAIL_ON=high`).

**Precedence:** command-line flag, then environment variable, then settings file. A note on stderr says how many settings came from each.

**Secrets never go in the file.** Options that would hold a secret (`client-secret`, `password`, a raw token) are refused with a message; name the environment variable instead (`token-env`, `oauth-client-secret-env`, ...). Unknown option names are errors, so a typo cannot silently turn a safety option off.

## Review packet

`--export-review-packet` (or `--format json,html,packet`) also writes `review-packet.md`: one Markdown file for a security reviewer, auditor or maintainer. It holds what was and was not tested (including endpoints where authentication was never actually evaluated), findings by severity with the observed answer and source location, the fix for each rule, curl repros of the top findings, shared causes, the source-versus-service check, the role summary, checks that could not decide, a reviewer checklist, and a plain statement of the limits of the evidence. It is built from the report only and redacted like every other output.

## Apps that answer unusually

- Hides objects behind 404: `--deny-status 404`. Answers a redirect after a form post: `--allow-redirects`. The role matrix warns when many cells are unclear for these reasons.
- Slow or lockout-sensitive sign-in: `--enum-timing-tries 1` skips the ENUM-002 timing comparison.
- Cleanup: every request carries `X-Authprobe-Run: <id>`; the records created by POST are listed in `report.json` under `created`.
