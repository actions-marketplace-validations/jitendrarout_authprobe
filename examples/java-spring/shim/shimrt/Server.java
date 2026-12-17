package shimrt;
import com.sun.net.httpserver.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import javax.crypto.Mac; import javax.crypto.spec.SecretKeySpec;
import java.lang.annotation.Annotation; import java.lang.reflect.*; import java.net.InetSocketAddress; import java.nio.charset.StandardCharsets; import java.util.*;

/**
 * SHIM, NOT SPRING: a tiny reflection dispatcher that honours the Spring MVC annotations used in
 * demo.ItemController plus a SecurityFilterChain-like auth filter, so the sample can actually run
 * without Maven Central. The controller source is what authprobe scans; this file only makes it serve HTTP.
 */
public class Server {
    static final String SECRET = System.getenv().getOrDefault("JWT_SECRET", "authprobe-demo-secret");
    static final Set<String> ALLOWED = Set.of("web-app", "mobile-app");
    static final Set<String> PERMIT_ALL = Set.of("/api/public/health", "/api/shadow"); // SecurityConfig.permitAll() (shadow is the deliberate gap)
    record Route(String method, String[] segs, Object bean, Method m) {}
    static final List<Route> routes = new ArrayList<>();

    public static void main(String[] a) throws Exception {
        for (String cn : new String[]{"demo.ItemController"}) register(Class.forName(cn));
        HttpServer srv = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(System.getenv().getOrDefault("PORT", "18108"))), 0);
        srv.createContext("/", Server::handle); srv.start();
    }
    static void register(Class<?> c) throws Exception {
        String base = c.getAnnotation(RequestMapping.class).value()[0]; Object bean = c.getDeclaredConstructor().newInstance();
        for (Method m : c.getDeclaredMethods()) for (Annotation an : m.getAnnotations()) {
            String verb = an instanceof GetMapping ? "GET" : an instanceof PostMapping ? "POST" : an instanceof PutMapping ? "PUT" : an instanceof DeleteMapping ? "DELETE" : null;
            if (verb == null) continue; String[] vs = (String[]) an.annotationType().getMethod("value").invoke(an); String p = vs.length > 0 ? vs[0] : "";
            routes.add(new Route(verb, (base + p).substring(1).split("/"), bean, m));
        }
    }
    static void send(HttpExchange x, int code, String body, String... hdr) throws java.io.IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8); x.getResponseHeaders().add("Content-Type", "application/json");
        for (int i = 0; i + 1 < hdr.length; i += 2) x.getResponseHeaders().add(hdr[i], hdr[i + 1]);
        x.sendResponseHeaders(code, b.length == 0 ? -1 : b.length); if (b.length > 0) x.getResponseBody().write(b); x.close();
    }
    static void handle(HttpExchange x) throws java.io.IOException {
        try {
            String path = x.getRequestURI().getPath(), verb = x.getRequestMethod(); String[] ps = path.substring(1).split("/");
            Route hit = null; Map<String,String> vars = new HashMap<>(); boolean pathMatched = false;
            for (Route r : routes) { if (r.segs.length != ps.length) continue; Map<String,String> v = new HashMap<>(); boolean ok = true;
                for (int i = 0; i < ps.length && ok; i++) { String s = r.segs[i]; if (s.startsWith("{")) v.put(s.substring(1, s.length() - 1), ps[i]); else ok = s.equals(ps[i]); }
                if (!ok) continue; pathMatched = true; if (r.method.equals(verb)) { hit = r; vars = v; break; } }
            if (hit == null) { send(x, pathMatched ? 405 : 404, "{\"error\":\"not found\"}"); return; }
            if (!PERMIT_ALL.contains(path)) {
                String h = x.getRequestHeaders().getFirst("Authorization"); String tok = h != null && h.startsWith("Bearer ") ? h.substring(7) : null; String[] t = tok == null ? new String[0] : tok.split("\\.");
                // Planted weakness (realistic default of a misconfigured exception handler): the JWT library's exception, with package and frames, is returned to the client.
                if (tok != null && t.length != 3) { send(x, 401, "{\"timestamp\":\"2026-01-01T00:00:00Z\",\"status\":401,\"error\":\"Unauthorized\",\"exception\":\"io.jsonwebtoken.MalformedJwtException\",\"message\":\"JWT strings must contain exactly 2 period characters. Found: " + (t.length - 1) + "\",\"trace\":\"io.jsonwebtoken.MalformedJwtException: JWT strings must contain exactly 2 period characters.\\n\\tat io.jsonwebtoken.impl.DefaultJwtParser.parse(DefaultJwtParser.java:329)\\n\\tat com.acme.shop.security.JwtAuthFilter.doFilterInternal(JwtAuthFilter.java:58)\\n\\tat org.springframework.web.filter.OncePerRequestFilter.doFilter(OncePerRequestFilter.java:117)\"}", "WWW-Authenticate", "Bearer"); return; }
                if (t.length != 3 || !sig(t[0] + "." + t[1]).equals(t[2])) { send(x, 401, "{\"error\":\"unauthorized\"}", "WWW-Authenticate", "Bearer"); return; }
                @SuppressWarnings("unchecked") Map<String,Object> cl = (Map<String,Object>) Json.parse(new String(Base64.getUrlDecoder().decode(t[1]), StandardCharsets.UTF_8));
                if (cl.get("exp") instanceof Double e && e < System.currentTimeMillis() / 1000.0) { send(x, 401, "{\"error\":\"expired\"}", "WWW-Authenticate", "Bearer"); return; }
                if (!ALLOWED.contains(String.valueOf(cl.get("client_id")))) { send(x, 403, "{\"error\":\"client not allowed\"}"); return; }
                boolean admin = path.startsWith("/api/admin/") || verb.equals("DELETE");
                if (admin && !Arrays.asList(String.valueOf(cl.getOrDefault("scope", "")).split(" ")).contains("admin")) { send(x, 403, "{\"error\":\"forbidden\"}"); return; }
            }
            Parameter[] pa = hit.m.getParameters(); Object[] args = new Object[pa.length];
            for (int i = 0; i < pa.length; i++) {
                if (pa[i].isAnnotationPresent(PathVariable.class)) args[i] = Long.valueOf(vars.get(pa[i].getName()));
                else if (pa[i].isAnnotationPresent(RequestBody.class)) {
                    String raw = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); Object j;
                    try { j = Json.parse(raw); } catch (Exception e) { send(x, 400, "{\"error\":\"malformed JSON\"}"); return; }
                    if (!(j instanceof Map)) { send(x, 400, "{\"error\":\"expected object\"}"); return; }
                    Constructor<?> ctor = pa[i].getType().getDeclaredConstructor(); ctor.setAccessible(true); Object bean = ctor.newInstance(); List<String> errs = new ArrayList<>();
                    for (Field f : pa[i].getType().getDeclaredFields()) { f.setAccessible(true); Object v = ((Map<?,?>) j).get(f.getName()); f.set(bean, v); errs.addAll(check(f, v)); }
                    if (!errs.isEmpty()) { send(x, 400, Json.write(Map.of("errors", errs.toString()))); return; }
                    args[i] = bean;
                }
            }
            Object out = hit.m.invoke(hit.bean, args); int code = 200; if (out instanceof ResponseEntity<?> re) { code = re.status; out = re.body; }
            send(x, code, out == null ? "" : Json.write(out));
        } catch (Exception e) { if (System.getenv("SHIM_DEBUG") != null) e.printStackTrace(); try { send(x, 500, "{\"error\":\"server error\"}"); } catch (Exception ignored) {} }
    }
    static List<String> check(Field f, Object v) {
        List<String> e = new ArrayList<>(); String n = f.getName();
        if (f.isAnnotationPresent(NotNull.class) && v == null) e.add(n + " must not be null");
        if (f.isAnnotationPresent(NotBlank.class) && (v == null || v.toString().isBlank())) e.add(n + " must not be blank");
        if (f.isAnnotationPresent(Positive.class) && v != null && !(v instanceof Double d && d > 0)) e.add(n + " must be positive");
        Size sz = f.getAnnotation(Size.class); if (sz != null && v != null && (v.toString().length() < sz.min() || v.toString().length() > sz.max())) e.add(n + " size");
        if (f.isAnnotationPresent(Email.class) && v != null && !v.toString().matches("[^@\\s]+@[^@\\s]+")) e.add(n + " must be an email");
        return e;
    }
    static String sig(String in) { try { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256")); return Base64.getUrlEncoder().withoutPadding().encodeToString(m.doFinal(in.getBytes(StandardCharsets.UTF_8))); } catch (Exception e) { throw new RuntimeException(e); } }
}
