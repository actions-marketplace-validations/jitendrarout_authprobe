# VAmPI roles lab

A local, deliberately vulnerable target for authprobe's role matrix (ROLE-001). It is [VAmPI](https://github.com/erev0s/VAmPI) (MIT) plus three roles and five routes. Never expose it beyond localhost.

| Role | Account (password `pass1`) |
|---|---|
| admin | `admin` |
| librarian | `lib1` |
| member | `name1` (also `name2`, `name3`) |

| Route | Intended access | State |
|---|---|---|
| `GET /staff/inventory`, `POST /staff/books/approve` | librarian, admin | correct |
| `GET /staff/export` | librarian, admin | **bug: no role check**, a member gets every book and its secret |
| `GET /admin/reports` | admin | correct |
| `GET /admin/audit` | admin | **bug: librarians allowed** (copy-pasted guard) |
| `POST /auth/logout` | any signed-in user | **bug: revokes nothing** (stateless JWT), found by SESS-001 |

VAmPI's own weaknesses are still there (guessable JWT secret `random`, open `/users/v1/_debug`, mass assignment on register, any user may change another's password, and so on), and the lab adds one more of its own: the token check in `roles_ext.py` accepts any auth scheme word (`Token <jwt>` works), which authprobe reports as AUTH-002.

```bash
./setup.sh        # clones VAmPI, adds the lab files, creates a venv
./run-lab.sh      # terminal 1: http://127.0.0.1:5099
./test-lab.sh     # terminal 2: role matrix, then a full run; reports in ./report-roles and ./report-full
```

Step 3 runs SESS-001 (the token still works after logout: FAIL), ENUM-002 (VAmPI says "Password is not correct" for a real user and "Username does not exist" for an unknown one: FAIL) and ENUM-001 (skipped: no route returns a real object that the other user is refused).

Expected: ROLE-001 reports three escalations (member on `/staff/export`, librarian on `/admin/audit`, and a member adding books on `POST /books/v1`, which VAmPI allows to anyone signed in while the lab policy says staff only). Fix `roles_ext.py`, restart, run again with `--baseline report-full/report.json` to see them listed as fixed.

`routes.txt` is the Flask route table (`python dump_routes.py > routes.txt`; VAmPI's import layout stops `flask routes` from loading). `openapi-roles-lab.yml` is VAmPI's spec plus the five new routes; it is only for authprobe, the application serves its own spec.

Known limits that show up here and are not tool bugs: `POST /books/v1` has a unique book title, so the same sample body used for several roles gives 400/500 on later roles (reported as unclear), and the DELETE probe removes a user, which is why authprobe runs it last.

The role matrix shows one `refused where the policy allows` cell, admin on `POST /auth/logout`: the matrix probes `DELETE /users/v1/{username}` first and, with the role's own id, that deletes the admin account, so its token no longer works. That is the lab, not the tool; the ordering is why authprobe runs DELETE late and warns about it.

## Everything at once (step 3 of `test-lab.sh`)

The lab plants one weakness per check family, so one run exercises the whole tool. Expected findings:

| Check | Planted weakness | Where |
|---|---|---|
| ROLE-001 | three role escalations | `/staff/export`, `/admin/audit`, `POST /books/v1` |
| SESS-001 | logout revokes nothing (stateless JWT) | `POST /auth/logout` |
| SESS-002, OAUTH-004 | refresh tokens and authorization codes can be reused | `POST /oauth/token` |
| OAUTH-001..003 | any redirect URI accepted, PKCE not required, state dropped | `GET /oauth/authorize` |
| ENUM-001 | 403 for a real foreign record, 404 for a made-up one | `GET /records/{rid}` |
| ENUM-002 | different answers for an existing and an unknown user | `POST /users/v1/login` |
| FLOW-001 | another user reads a book's secret; another user changes someone's email | `flows.json` |
| Source versus service | `@jwt_required` is declared but is a no-op; no guard at all | `GET /lab/guarded-broken`, `GET /lab/unguarded-report` |
| Hand-written router | `POST /hr/notes/{id}/publish` is discovered from `startswith`/`endswith`, with its body and required query read from the code | `/hr/<path:rest>` |
| CSRF | the cookie is detected and sent, so credential-less writes reach the auth layer | `POST /csrf/transfer` |
| AUTH-001..., JWT checks | HS256 secret `random`, scheme `Token`, mass assignment, debug route | VAmPI itself |

Known, explained results: three `ERROR`s (a duplicate book title answers 400 before auth; a sample user consumed by an earlier DELETE) and `GET /oauth/authorize` is `unclear` in the role matrix because a 302 says nothing about access. `lab_seed` adds a book named `lab-fixed-book` after `/createdb`, because VAmPI's own seed uses random titles.
