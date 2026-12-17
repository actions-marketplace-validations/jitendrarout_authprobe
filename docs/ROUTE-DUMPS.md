# Route dumps: the exact route table of the running app

Reading source finds routes by pattern; it cannot see how routers are mounted at run time, which is why you get "relative duplicates" such as `/patients/{id}` next to `/api/v1/patients/{id}`. The framework itself knows the real table. Print it, give it to authprobe with `--endpoints`, and discovery stops guessing.

```
node authprobe.mjs --base-url http://localhost:3000 --i-have-authorization \
  --openapi openapi.json --endpoints routes.txt --no-mutating
```

The dump is detected automatically (Fastify, Express and Flask are verified; anything else can be written as plain `METHOD /path` lines). Combined with a spec it also gives an exact answer to "which documented routes does the app not register?" (report section *Endpoint inventory*, list *Documented but not served*, note "not in the route table") and "which registered routes are in no spec?" (*Undocumented endpoints*). No request is needed for either.

Use `--endpoints` **without** `--repo` so source scanning does not add its guesses back. The dump decides what exists, the spec supplies bodies and security.

## Fastify (verified with Fastify 4.29 and 5)

Create `dump-routes.mjs` next to your server code. Import whatever builds the Fastify instance **without listening**; the file name and export below are examples, change them:

```js
import { buildApp } from './src/app.js';        // your app factory
const app = await buildApp();
await app.ready();                                // all plugins and prefixes are applied now
console.log(app.printRoutes());                   // default format, not { commonPrefix: false }
await app.close();
```

```
node dump-routes.mjs > routes.txt
```

If the app starts itself in `server.ts` and has no factory, temporarily add `app.ready().then(() => { console.log(app.printRoutes()); process.exit(0); })` after the plugins are registered, run it once, and remove the line.

## Express (verified with Express 4.22 and express-list-endpoints 7.1)

Express keeps no public route list, and rebuilding paths from its internal regular expressions is fragile, so use the small `express-list-endpoints` package (dev dependency, used only to print):

```
npm i -D express-list-endpoints
```

```js
import listEndpoints from 'express-list-endpoints';
import { app } from './src/app.js';              // the Express app, not started with app.listen()
console.log(JSON.stringify(listEndpoints(app), null, 2));
```

```
node dump-routes.mjs > routes.json
node authprobe.mjs ... --endpoints routes.json
```

Nested routers (`app.use('/api/v1', router)`) keep their prefix. A route bound with `app.all()` becomes GET, POST, PUT, PATCH and DELETE.

## Flask (verified with Flask 3)

```
FLASK_APP=app.py flask routes > routes.txt
```

`<int:id>` and `<path:name>` become `{id}` and `{name}`. HEAD and OPTIONS are dropped.

## Frameworks that publish an OpenAPI document themselves

FastAPI, NestJS with `@nestjs/swagger`, Spring with springdoc and DRF with drf-spectacular serve their spec from the running app, and that spec is generated from the registered routes, so it is exact. Save it and pass it with `--openapi`:

```
curl -s http://localhost:8000/openapi.json -o openapi.live.json
node authprobe.mjs ... --openapi openapi.live.json
```

To compare it with the hand-written spec, run once with each and diff the endpoint lists, or put the live document in `--endpoints` form with `jq -r '.paths | to_entries[] | .key as $p | .value | keys[] | ascii_upcase + " " + $p'`.

## Hand-written routers

A server that dispatches with `if (req.url === ...)` chains has no route table to print. Use the Postman collection or OpenAPI document, `--heuristic` discovery (low confidence), or list the routes yourself, one `METHOD /path` per line, and mark the file as complete only if it is.

## What a dump cannot tell you

- Request bodies. Supply them with `--openapi` or `--bodies`.
- Which routes are public. Use `--public`.
- Routes added after startup (feature flags, lazily loaded plugins) if the dump was taken before they exist.
