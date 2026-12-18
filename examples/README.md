# Sample APIs

The same small API (7 endpoints: public health, get/create/update/delete item, admin stats, and an **undocumented, unauthenticated** `GET /api/shadow`) written in many languages. Tokens are HS256 JWTs (secret `authprobe-demo-secret`); allowed clients are `web-app` and `mobile-app`.

| Folder | Framework | Runnable here | Planted weakness besides `/api/shadow` |
|---|---|---|---|
| `express/` | Express (Node) | yes (`npm install`) | client allow-list not enforced (AUTHZ-003/004) |
| `flask/` | Flask | yes | expired tokens accepted (AUTH-007) |
| `fastapi/` | FastAPI + Pydantic | yes | none |
| `go/` | net/http (Go 1.22) | yes (`go build`) | token accepted in the URL (AUTH-008) |
| `php/` | PHP, Slim-style routes | yes (`php -S`) | `alg:none` accepted (AUTH-003) |
| `rust/` | axum | yes (`cargo build --release`) | none |
| `nestjs/` | NestJS 11 (real framework) | yes (`npm install && npx tsc`, then `node dist/main.js`) | CORS reflects any Origin with credentials (AUTH-014) |
| `java-spring/` | Spring MVC annotations on a **shim** | yes (`javac`, JDK only) | none |
| `ruby-sinatra/` | Sinatra DSL on a **shim** | yes (Ruby only) | trusts `X-Forwarded-For: 127.0.0.1` to skip auth (AUTH-011) |
| `php-laravel/` | Laravel routes/controllers/FormRequest on a **shim** | yes (`php -S`) | any auth scheme word accepted, not only `Bearer` (AUTH-002) |
| `kotlin-spring/`, `csharp-aspnet/` | source only | no (no compiler in the build environment) | n/a (discovery and body generation only) |

**About the shims.** Spring, Sinatra and Laravel could not be installed in the environment that built these samples (Maven Central, RubyGems and Packagist were unreachable). The `shim/` folders hold a few hundred lines of stand-in code that honour the framework-style annotations/DSL used in the sample, so the API can serve real HTTP. They are not the real frameworks. authprobe scans the framework-style source (the shim folders are excluded with `--exclude shim`), but the live results for these three prove detection against a faithful-looking API, not behaviour on a real Spring/Sinatra/Laravel app. Replace the shim with the real dependency in a project of your own to confirm.

Run everything: `npm run bundle && node examples/run-all.mjs` (install/build NestJS, Go and Rust first; the Java sample is compiled by the runner). Reports land in `examples/reports/` (`index.html` summarises). For the source-only samples run `node bundle/authprobe.mjs --repo examples/kotlin-spring --list`.
