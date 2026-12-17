import type { Endpoint } from '../types.js';
import type { WalkFile } from './walk.js';

/**
 * What protects a route, as far as the source says. This is a hint read with regular expressions, not an analysis: it looks at the lines around the
 * route declaration (decorators and annotations above it, middleware arguments and chained calls on it). Its value is the comparison with the live
 * run: "the code declares a guard, yet the running service answered 2xx without credentials" is a contradiction worth a human look, and
 * "no guard found in the code and the service answered 2xx" corroborates a finding.
 */
export interface GuardEvidence { state: 'guarded' | 'anonymous'; evidence: string; file: string; line: number }

const GUARDED: RegExp[] = [
  /\[Authorize\b/,
  /@(login_required|jwt_required|token_required|auth_required|requires_auth|require_auth|permission_required|roles_required|PreAuthorize|PostAuthorize|Secured|RolesAllowed|Authorize|UseGuards|Authenticated|IsAuthenticated|RequiresAuthentication|Auth)\b/,
  /\bDepends\(\s*\w*(current_user|get_current|auth|verify|require|token|jwt)\w*/i,
  /\b(preHandler|onRequest|preValidation|beforeHandle|beforeEnter)\b\s*:\s*[^\n]*(auth|jwt|verify|guard|protect|session|token)/i,
  /\b(authenticate|requireAuth|requireLogin|isAuthenticated|ensureAuthenticated|ensureLoggedIn|checkJwt|jwtCheck|verifyToken|authMiddleware|authRequired|protect|requireUser|passport\.authenticate)\b/,
  /->middleware\(\s*\[?\s*['"](auth|auth:[\w-]+|verified|jwt\.auth)['"]/,
  /\b(before_action|before_filter)\s+:(authenticate\w*|require_login|authorize\w*)/,
  /permission_classes\s*=\s*\[[^\]]*(IsAuthenticated|IsAdminUser|DjangoModelPermissions)/,
  /\b(RequireAuth|AuthMiddleware|JWTMiddleware|AuthRequired|RequireLogin)\b/,
  /\.(authenticated|hasAuthority|hasRole|hasAnyRole)\(/,
];
const ANONYMOUS: RegExp[] = [
  /\[AllowAnonymous\b/,
  /@(AllowAnonymous|PermitAll|Public|SkipAuth|NoAuth|PublicRoute|AnonymousAllowed|OptionalAuth)\b/,
  /permission_classes\s*=\s*\[\s*AllowAny/,
  /\.permitAll\(\)/,
  /\bauth\s*:\s*(false|['"]none['"])/,
  /->withoutMiddleware\(/,
  /\bskip_before_action\s+:authenticate/,
];

export function guardFor(window: string): { state: 'guarded' | 'anonymous'; evidence: string } | undefined {
  for (const re of ANONYMOUS) { const m = re.exec(window); if (m) return { state: 'anonymous', evidence: m[0].trim().slice(0, 60) }; }
  for (const re of GUARDED) { const m = re.exec(window); if (m) return { state: 'guarded', evidence: m[0].trim().slice(0, 60) }; }
  return undefined;
}

/** Sets `guard` on code-discovered endpoints. Returns how many were found guarded or anonymous. */
export function attachGuards(files: WalkFile[], endpoints: Endpoint[], read: (f: WalkFile) => string | undefined): number {
  const byFile = new Map<string, Endpoint[]>();
  for (const e of endpoints) if (e.location && (e.sources ?? []).includes('code')) byFile.set(e.location.file, [...(byFile.get(e.location.file) ?? []), e]);
  const fileByRel = new Map(files.map((f) => [f.rel, f]));
  let n = 0;
  for (const [rel, list] of byFile) {
    const f = fileByRel.get(rel); const text = f && read(f); if (!text) continue;
    const lines = text.split('\n');
    for (const e of list) {
      const at = e.location!.line;
      // Only the code that belongs to this route: the decorators/annotations stacked directly above it, the route line, the decorators below it
      // and the handler's signature (up to its first opening line). Never the previous route's decorators or the next route's.
      const isDeco = (l: string): boolean => /^\s*(@|\[[A-Z]|#\[)/.test(l);
      const parts: string[] = [];
      for (let k = at - 2; k >= 0 && isDeco(lines[k]) && at - 1 - k <= 8; k--) parts.unshift(lines[k]);
      let k = at - 1; parts.push(lines[k] ?? '');
      const opens = (l: string): boolean => /[{};:)]\s*(\/\/.*|#.*)?$|=>\s*$/.test(l) && !/^\s*@/.test(l);
      if (!opens(lines[k] ?? '')) for (k++; k < lines.length && k <= at + 8; k++) { parts.push(lines[k]); if (!isDeco(lines[k]) && opens(lines[k])) break; }
      const hit = guardFor(parts.join('\n'));
      if (hit) { e.guard = { ...hit, file: rel, line: at }; n++; }
    }
  }
  return n;
}
