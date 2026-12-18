# Session, enumeration and OAuth checks

These checks span several requests. Nothing is guessed: each runs only when its inputs are given, and says why when it is skipped. They are generic; fields and routes come from discovery or from the options below.

| Check | What it does | Needs |
|---|---|---|
| SESS-001 | A disposable token is used, logged out, and used again; a 2xx afterwards is a finding, a 401/403 or a redirect to the sign-in page is a pass. Sent with the same `Accept` header as the main probes. | `--token-cmd` (prints a fresh token), a logout route (auto-detected, or `--logout "POST /auth/logout"`), `--include-mutating` |
| SESS-002 | A refresh token is exchanged twice; the second use must be refused. | `--refresh-token-cmd`, `--refresh-url` or `--token-url`, optional `--client-id` |
| ENUM-001 | A real foreign id and a made-up id must get the same answer. | `--token-env` and `--other-user-token-env`; real ids via `--owned-resources` |
| ENUM-002 | Unknown user and wrong password must get the same answer at sign-in. Values that change on every page (hidden form fields such as CSRF tokens, CSRF meta tags, long random ids) are ignored when the two answers are compared. | `--login-url`, `--login-user`; `--login-fields user,pass`, `--login-form` |
| OAUTH-001..003 | Look-alike redirect URIs, PKCE required, state returned. | `--oauth-authorize-url`, `--oauth-client-id`, `--oauth-redirect-uri`; 002/003 also a signed-in session (`--oauth-use-token` or `--session-cookie`) |
| OAUTH-004 | An authorization code works once. | `--oauth-code-cmd` (prints a fresh code), `--oauth-token-url`, optional `--oauth-code-verifier` |

```bash
node authprobe.mjs --base-url http://localhost:3000 --i-have-authorization --openapi openapi.json \
  --token-cmd "./mint-token.sh" --logout "POST /auth/logout" \
  --login-url /auth/login --login-user existing.user@example.com \
  --other-user-token-env OTHER_TOKEN --scenarios SESS-001,ENUM-001,ENUM-002
```

ENUM-002 sends one wrong password for a real user and one for an unknown user (two requests per route), so it does not lock accounts under normal lockout rules; point it at a test account. Tokens, refresh tokens, codes and the tokens issued from them are removed from every report file.
