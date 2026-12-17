<?php
// Sample API (PHP, Slim-style routes on a tiny router). Deliberate weaknesses: GET /api/shadow has no auth; alg "none" tokens are accepted.
$SECRET = getenv('JWT_SECRET') ?: 'authprobe-demo-secret';
function b64u($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function out($code, $data) { http_response_code($code); if ($code === 401) header('WWW-Authenticate: Bearer'); header('content-type: application/json'); echo json_encode($data); exit; }
function auth($scope = null) {
    global $SECRET;
    $t = preg_replace('/^Bearer /', '', $_SERVER['HTTP_AUTHORIZATION'] ?? '');
    $parts = explode('.', $t);
    if (count($parts) < 2) out(401, ['error' => 'invalid token']);
    $hdr = json_decode(base64_decode(strtr($parts[0], '-_', '+/')), true);
    // BUG (deliberate): an unsigned token (alg none) skips signature verification
    if (($hdr['alg'] ?? '') !== 'none' && (count($parts) !== 3 || !hash_equals(b64u(hash_hmac('sha256', "$parts[0].$parts[1]", $SECRET, true)), $parts[2]))) out(401, ['error' => 'invalid token']);
    $c = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true) ?: [];
    if (isset($c['exp']) && $c['exp'] < time()) out(401, ['error' => 'expired']);
    if (!in_array($c['client_id'] ?? '', ['web-app', 'mobile-app'])) out(403, ['error' => 'client not allowed']);
    if ($scope && !in_array($scope, explode(' ', $c['scope'] ?? ''))) out(403, ['error' => 'forbidden']);
    return $c;
}
class App {
    public $routes = [];
    function get($p, $h) { $this->routes[] = ['GET', $p, $h]; }
    function post($p, $h) { $this->routes[] = ['POST', $p, $h]; }
    function put($p, $h) { $this->routes[] = ['PUT', $p, $h]; }
    function delete($p, $h) { $this->routes[] = ['DELETE', $p, $h]; }
    function run() {
        $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        foreach ($this->routes as [$m, $p, $h]) {
            $re = '#^' . preg_replace('/\{(\w+)\}/', '(?P<$1>[^/]+)', $p) . '$#';
            if ($m === $_SERVER['REQUEST_METHOD'] && preg_match($re, $path, $mm)) { $h(array_filter($mm, 'is_string', ARRAY_FILTER_USE_KEY)); return; }
        }
        out(404, ['error' => 'not found']);
    }
}
$app = new App();
$app->get('/api/public/health', function ($args) { out(200, ['ok' => true]); });
$app->get('/api/items/{id}', function ($args) { auth(); out(200, ['id' => $args['id'], 'name' => 'widget']); });
$app->post('/api/items', function ($args) {
    auth();
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    if (!is_string($body['name'] ?? null) || !is_numeric($body['price'] ?? null)) out(400, ['error' => 'name and price are required']);
    out(201, ['id' => 1, 'name' => $body['name'], 'price' => $body['price']]);
});
$app->put('/api/items/{id}', function ($args) {
    auth();
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    if (!is_string($body['name'] ?? null) || !is_numeric($body['price'] ?? null)) out(400, ['error' => 'name and price are required']);
    out(200, ['id' => $args['id']] + $body);
});
$app->delete('/api/items/{id}', function ($args) { auth('admin'); out(200, ['deleted' => $args['id']]); });
$app->get('/api/admin/stats', function ($args) { auth('admin'); out(200, ['users' => 42]); });
$app->get('/api/shadow', function ($args) { out(200, ['debug' => 'internal data']); }); // BUG (deliberate): no authentication
$app->run();
