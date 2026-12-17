<?php
// SHIM, NOT LARAVEL: minimal stand-ins for Route facade, Controller, FormRequest and a `jwt` middleware so the
// sample runs without Packagist. authprobe scans routes/ and app/; this file (excluded with --exclude shim) only serves HTTP.
namespace Illuminate\Support\Facades {
    class RouteDef { public array $mw = []; public function __construct(public string $verb, public string $pattern, public $action) {} public function middleware(string $m) { $this->mw[] = $m; return $this; } }
    class Route { public static array $routes = [];
        public static function __callStatic($verb, $a) { return self::$routes[] = new RouteDef(strtoupper($verb), $a[0], $a[1]); } }
}
namespace Illuminate\Foundation\Http {
    class FormRequest {
        public array $data = [];
        public function validated(): array { return array_intersect_key($this->data, array_flip(array_keys($this->rules()))); }
        public function check(): array { $errs = [];
            foreach ($this->rules() as $f => $rule) { $v = $this->data[$f] ?? null; $parts = explode('|', $rule); $present = array_key_exists($f, $this->data) && $v !== null && $v !== '';
                if (in_array('required', $parts) && !$present) { $errs[$f] = 'required'; continue; } if (!$present) continue;
                foreach ($parts as $p) { [$n, $arg] = array_pad(explode(':', $p, 2), 2, null);
                    if ($n === 'string' && !is_string($v)) $errs[$f] = 'string';
                    if ($n === 'numeric' && !is_numeric($v)) $errs[$f] = 'numeric';
                    if ($n === 'email' && !filter_var($v, FILTER_VALIDATE_EMAIL)) $errs[$f] = 'email';
                    if ($n === 'in' && !in_array($v, explode(',', $arg), true)) $errs[$f] = 'in';
                    if ($n === 'min') { if (is_numeric($v) && !is_string($v) ? $v < $arg : strlen((string)$v) < $arg) $errs[$f] = 'min'; }
                    if ($n === 'max' && is_string($v) && strlen($v) > $arg) $errs[$f] = 'max'; } }
            return $errs; } } }
namespace App\Http\Controllers { class Controller {} }
namespace {
    foreach (['app/Http/Requests', 'app/Http/Controllers'] as $d) foreach (glob(__DIR__ . "/../$d/*.php") as $f) if (basename($f) !== 'Controller.php') require_once $f;
    require __DIR__ . '/../routes/api.php';
    use Illuminate\Support\Facades\Route;
    function out($code, $body, $h = []) { http_response_code($code); header('Content-Type: application/json'); foreach ($h as $k => $v) header("$k: $v"); echo json_encode($body); exit; }
    function jwt_mw($arg) { $secret = getenv('JWT_SECRET') ?: 'authprobe-demo-secret';
        $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        // BUG (deliberate): accepts any scheme word ("Basic", "Token", ...) instead of requiring "Bearer".
        if (!preg_match('/^\w+ (.+)$/', $hdr, $m)) out(401, ['error' => 'unauthorized'], ['WWW-Authenticate' => 'Bearer']);
        $t = explode('.', $m[1]); if (count($t) !== 3) out(401, ['error' => 'unauthorized'], ['WWW-Authenticate' => 'Bearer']);
        $good = rtrim(strtr(base64_encode(hash_hmac('sha256', "$t[0].$t[1]", $secret, true)), '+/', '-_'), '=');
        if (!hash_equals($good, $t[2])) out(401, ['error' => 'unauthorized'], ['WWW-Authenticate' => 'Bearer']);
        $c = json_decode(base64_decode(strtr($t[1], '-_', '+/')), true);
        if (isset($c['exp']) && $c['exp'] < time()) out(401, ['error' => 'expired'], ['WWW-Authenticate' => 'Bearer']);
        if (!in_array($c['client_id'] ?? '', ['web-app', 'mobile-app'], true)) out(403, ['error' => 'client not allowed']);
        if ($arg && !in_array($arg, explode(' ', $c['scope'] ?? ''), true)) out(403, ['error' => 'forbidden']); }
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH); $verb = $_SERVER['REQUEST_METHOD']; $pathMatched = false;
    foreach (Route::$routes as $r) {
        $rx = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $r->pattern) . '$#'; if (!preg_match($rx, $path, $mm)) continue;
        $pathMatched = true; if ($r->verb !== $verb) continue;
        foreach ($r->mw as $mw) { [$n, $arg] = array_pad(explode(':', $mw, 2), 2, null); if ($n === 'jwt') jwt_mw($arg); }
        $vars = array_filter($mm, 'is_string', ARRAY_FILTER_USE_KEY);
        if ($r->action instanceof Closure) out(200, ($r->action)());
        [$cls, $meth] = $r->action; $ref = new ReflectionMethod($cls, $meth); $args = [];
        foreach ($ref->getParameters() as $p) { $ty = $p->getType()?->getName();
            if ($ty && is_subclass_of($ty, Illuminate\Foundation\Http\FormRequest::class)) { $fr = new $ty;
                $d = json_decode(file_get_contents('php://input'), true); if (!is_array($d)) out(422, ['message' => 'invalid JSON body']); $fr->data = $d;
                if ($e = $fr->check()) out(422, ['message' => 'validation failed', 'errors' => $e]); $args[] = $fr; }
            else $args[] = $vars[$p->getName()] ?? null; }
        $res = $ref->invokeArgs(new $cls, $args); if (isset($res[1]) && is_int($res[1])) out($res[1], $res[0]); out(200, $res);
    }
    out($pathMatched ? 405 : 404, ['error' => 'not found']);
}
