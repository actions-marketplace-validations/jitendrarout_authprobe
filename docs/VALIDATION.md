# Discovery validation on real applications

Endpoint discovery was compared with an independent grep of the routing annotations or code in ten open-source repositories. Counts are unique method+path pairs.

| Repository | Stack | Result |
|---|---|---|
| spring-petclinic-rest | Spring, OpenAPI-generated interfaces | 37 spec routes + 1 code route, all accounted for |
| petclinic-kotlin | Spring/Kotlin | 18 of 18 |
| spring-petclinic-microservices | Spring Cloud | 16, every annotation accounted for |
| quarkus-quickstarts | JAX-RS | 342 of 344 annotated; REST client interfaces correctly omitted |
| eShopOnWeb | ASP.NET Core (controllers, minimal APIs, Razor Pages) | 14 before the C# resolver, 51 after |
| express realworld | Express | 20 of 20 including the `/api` prefix |
| laravel realworld | Laravel | 22, including `resource` expansion, `match` and the `/api` prefix |
| full-stack-fastapi-template | FastAPI | 23 (22 by grep plus one multi-line decorator) with the `/api/v1` prefix |
| gin-gonic/examples | Gin | 42 with groups, nested groups and group-passing functions |
| VAmPI | Flask with OpenAPI | 14, from the spec |

Limits: route readers are regex-based, not full parsers. Routes built dynamically at run time, and groups passed through several layers of indirection, can be missed or unprefixed. Live testing against a running copy of these applications has not been done. Run `--list` first and review it.

## Live run: VAmPI (Flask, deliberately vulnerable)
Default run on 127.0.0.1 with two users' real login tokens, mutating methods on, 14 of 14 endpoints tested, 1181 checks.

| Result | Detail |
|---|---|
| Found | Anonymous access to the user list and `/users/v1/_debug`, which returns every user's plaintext password; JWTs signed with the guessable secret `random` (AUTH-006), confirmed by hand with a forged admin token; missing rate limiting, cacheable authenticated responses, server version banner. |
| Not found | Object-level and mass-assignment bugs that VAmPI plants, because they need owned-resource lists or a second user's objects. |
| Noise | 48 failures after the fixes made from this run (225 before). Two ERROR rows (POST /books/v1 needs a valid body). |

This is one application, so it shows the checks work on a real target; it is not a precision or recall measurement.

### VAmPI with two users' resources supplied (`--owned-resources`, `--other-owned-resources`, `--bodies`)
Confirmed in both directions and verified by hand with curl: each user's token reads the other's book (`/books/v1/{title}`) and changes the other's password (`PUT /users/v1/{name}/password`, HTTP 204). Admin self-registration (`admin: true` on `POST /users/v1/register`), which VAmPI stores, is found by MASS-002 through a read-back of `/users/v1/_debug` (verified by hand earlier; the create response does not echo the flag). Reset endpoints are now tested last, and a 400 on a cross-user probe is reported as an error.

## Live inventory (0.7.0)

Each of the ten sample APIs is run with `examples/sample-openapi.json`, which omits the open `/api/shadow` route and documents a removed `/api/legacy/export`. All ten reports list `GET /api/shadow` as served but undocumented (unauthenticated status 200) and `GET /api/legacy/export` as documented but not served. Unit tests cover the three lists, the 401-before-routing case, and the console and HTML output. The check has not been run against a real service of yours yet; the classification of heuristic code routes as dead code or shadow endpoints depends on discovery being right.

## 0.8.0 additions: what was and was not verified

- **Role matrix (ROLE-001):** tested against local servers with planted escalations (a staff role reaching an admin route, a patient reaching a report route), including expired-token warnings, missing environment variables and the mutating gate. Not yet run against a real multi-role service.
- **Repro commands:** unit-tested for quoting (single quotes, `$`, embedded quotes in bodies), placeholders, cookie mode, redaction of sensitive extra headers and forged tokens. The commands were not executed against a live service from a shell.
- **Grouping and baseline diff:** tested on synthetic reports and in an end-to-end two-run scenario, including `--fail-on-new` exit codes.
- **Route dumps:** parsers were checked against output captured from real Fastify 4.29, Fastify 5, Express 4.22 with express-list-endpoints 7.1 and Flask 3 (fixtures in `test/fixtures/route-dumps`). Your own app factory and route registration may differ.

## 0.8.1: run against a three-role VAmPI lab

`examples/vampi-roles-lab` adds a librarian role and five role-guarded routes to VAmPI, two of them with planted role bugs (`/staff/export` has no role check, `/admin/audit` also admits librarians). It was built from a fresh clone and run end to end with `setup.sh`, `run-lab.sh` and `test-lab.sh`, using `tokenCmd` for all three roles (so `tokenCmd` has now run live), the Flask route table plus a spec for discovery, and VAmPI's own JWTs.

| Check | Result |
|---|---|
| ROLE-001 | Exactly the two planted escalations, nothing else (member on `/staff/export`, librarian on `/admin/audit`). After the audit guard is fixed and the run repeated with `--baseline`: 0 new, 2 fixed. (The lab policy later made `POST /books/v1` staff-only, which adds a third escalation; see the 0.12.3 re-run below.) |
| Also found, not planted | JWTs signed with the secret `random` accepted on every endpoint (AUTH-006, critical); a valid token under the wrong scheme `Token` accepted on the five new routes, whose guard reads the token without checking the scheme (AUTH-002, critical); open `/users/v1/_debug` with plaintext passwords; open `/openapi.yaml` and `/ui/`; mass assignment on register; version banner, no rate limit, cacheable responses. |
| Errors left | 2 to 3 per run, all explained: `POST /books/v1` returns 400 because the book title is unique and the probe's earlier baseline created it; one AUTH-021 row on `DELETE` because the baseline already consumed the sample user. |

The first runs exposed four defects in authprobe, all fixed in 0.8.1 with tests that fail without the fix: the role matrix probed DELETE in the middle and removed the users behind later roles' tokens (making their columns meaningless); the main pass did the same to the sample record; a route listed in the route dump was reported "documented but not served" because its sample id answered 404; and AUTH-021 called a 404 "token rejected". Still true: this is one deliberately vulnerable app of my own construction, the librarian/admin policy was written by me, and nothing has been run against a service of yours.

## 0.12.3: re-run of the three-role VAmPI lab

0.12.3 changes how role and flow tokens are fetched, how ENUM-002 compares sign-in answers, and how SESS-001 and the role matrix read redirects to a sign-in page. To check that none of this hides a real finding, the lab was rebuilt and all three steps of `test-lab.sh` were run with 0.12.3 and again with 0.12.2 (`npx authprobe@0.12.2`), each time on a fresh database.

| Step | 0.12.3 | Compared with 0.12.2 |
|---|---|---|
| 1. Role matrix only | 22 checks: 18 pass, 3 fail, 1 skip, 0 errors | Identical, including the matrix summary and warnings |
| 2. Full run with token and roles | 3,561 checks: 165 fail, 3 errors | Identical |
| 3. Every check family | 3,571 checks: 174 fail (144 distinct checks), 3 errors | Identical: no finding gained or lost |

| Check | Result |
|---|---|
| ROLE-001 | Three escalations: member on `/staff/export`, librarian on `/admin/audit` (both planted), and member on `POST /books/v1`. The third is correct under the lab's current policy, which allows only librarian and admin to add books, while VAmPI lets anyone signed in do it. The lab README already expects all three. |
| SESS-001 | FAIL: VAmPI's logout does not revoke the JWT. |
| ENUM-002 | FAIL: VAmPI answers "Username does not exist" and "Password is not correct" differently. The new comparison, which ignores CSRF fields and random identifiers, still reports a real difference in wording. |
| AUTH-006, AUTH-002, mass assignment, OAuth, flows | Unchanged from 0.12.2. |

Present in both versions, so not caused by 0.12.3: in step 3 the member column shows 401 on `POST /auth/logout`, where the policy allows it. The matrix probes VAmPI's planted "change any user's password" bug (`PUT /users/v1/{username}/password`) with the member's own name, which really changes that password. After that the member's `tokenCmd` can no longer sign in, so the refreshed token is refused. authprobe reports this with a warning on the role. Like the admin account deleted by the DELETE probe, this comes from how the lab is built and is not a tool defect.
