# Source versus service

When the scan finds a route in code, it also looks at the code that belongs to that route: the decorators or annotations directly above and below it, the middleware on the route line, and the handler's signature. It recognises common guards (`@login_required`, `@jwt_required`, `@PreAuthorize`, `[Authorize]`, `@UseGuards`, `Depends(get_current_user)`, `requireAuth`, `->middleware('auth')`, `before_action :authenticate_user!`, ...) and anonymous markers (`@AllowAnonymous`, `@Public`, `permitAll()`, `AllowAny`).

This is a regular-expression hint, not an analysis. It is compared with the answer to a request without credentials (AUTH-001):

- **Guard declared but not applied:** the code shows a guard, the service answered 2xx. The finding gets a "Code check" note, and the report has a table.
- **No guard found, and open:** the code shows nothing and the service answered 2xx. The two agree.
- **Marked anonymous but refused:** the marker may be out of date.

A guard that sits on a class, in a router group or in a global middleware is not seen; a route with "no guard found" may still be protected that way. The live answer is always the verdict; the code only explains it.
