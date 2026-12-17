# authprobe: run it locally

## What you need
- Node.js 20 or newer (`node -v`). Nothing else for the demo and for testing your own API.
- For the sample apps only: Python 3 (Flask, FastAPI), Go, PHP, Ruby, a JDK, Rust. You do not need these for the demo.

## 1. Quick start (about 2 minutes)
```
unzip authprobe-project.zip && cd authprobe_patched
npm ci                 # installs dev tools (TypeScript, esbuild, yaml)
npm test               # builds, bundles and runs the 120 tests
npm run demo           # starts a deliberately vulnerable API, runs authprobe against it
```
Open `authprobe-report/report.html` in a browser. The demo should show failures, because the target is vulnerable on purpose.

## 2. Use it on your own project (no install needed)
The only file you need is `bundle/authprobe.mjs`.
```
cp bundle/authprobe.mjs /path/to/your/repo/
cd /path/to/your/repo
node authprobe.mjs --list                                 # dry run: shows the endpoints it found, sends nothing
export TOKEN='<a valid access token>'
node authprobe.mjs --base-url http://localhost:8080 --token-env TOKEN --i-have-authorization
```
Open `authprobe-report/report.html`. Exit code 0 = clean, 1 = findings, 2 = error or incomplete run.

## 3. Commands
| Goal | Command |
|---|---|
| See what would be tested | `node authprobe.mjs --list` |
| Default run (everything safe) | `node authprobe.mjs --base-url <url> --token-env TOKEN --i-have-authorization` |
| Get the token from a token URL | `--token-url <url> --client-id <id> --client-secret <secret>` (or `--oauth-client-id-env` / `--oauth-client-secret-env`) |
| Local API where you own the JWT secret | `--jwt-secret-env JWT_SECRET --jwt-claims '{"sub":"alice","scope":"read"}'` |
| Low-privilege / expired / other-user tokens | `--low-priv-token-env`, `--expired-token-env`, `--other-user-token-env` |
| Non-allow-listed client | `--unlisted-token-env NAME` or `--unlisted-client-id` / `--unlisted-client-secret` |
| Wrong audience / issuer tokens | `--wrong-audience-token-env`, `--wrong-issuer-token-env` |
| ID / refresh / revoked / other-env tokens | `--id-token-env`, `--refresh-token-env`, `--revoked-token-env`, `--other-env-token-env` |
| Key-confusion probes | `--jwks-url <url>` or `--jwks-file <file>` or `--jwt-public-key <pem>` |
| Test BOLA both ways | `--owned-resources mine.txt --other-owned-resources theirs.txt --other-user-token-env OTHER` |
| GraphQL endpoint | `--graphql-path /graphql` |
| API key header plus token | `--header-env x-api-key=API_KEY_ENV` |
| POST/PUT/PATCH/DELETE too | `--include-mutating` (really executes them: staging data only) |
| Supply request bodies | `--bodies bodies.json` (alias `--test-body`) |
| Mark public / admin paths | `--public /health,/docs*` and `--restricted /admin*` |
| Only 26 core checks | `--core-only` |
| Drop a module | `--no-deep`, `--no-graphql`, `--no-verb-fuzz`, `--no-cors-test` |
| Add the heavy modules | `--payload-test`, `--injection-test` (or `--all-modules`); refused in production |
| Pick scenarios | `--scenarios AUTH-001,AUTH-004` |
| CI gate | `--fail-on high --format json,html,sarif,junit --out ./report` |
| Environment profiles | `--config authprobe.config.json --env nonprod` (see `authprobe.config.example.json`) |
| Non-localhost target | `--allow-host api.uat.example.com` |
| Slower / faster | `--rate 5` (requests per second), `--timeout 10000` |

## 4. Try it on the sample APIs
```
npm run bundle
node bundle/authprobe.mjs --repo examples/express --list
node examples/run-all.mjs        # runs all ten samples (needs their runtimes), writes examples/reports/index.html
```
`examples/README.md` explains each sample, and `fixtures/vulnerable-api.mjs` is the demo target. Never deploy either.

## 5. Safety
- Only test systems you are authorised to test. `--i-have-authorization` is required.
- Production: mutating methods, payload and injection tests are refused, the burst size is reduced, and the request rate is capped.
- Tokens come from environment variables and are masked in every report.
