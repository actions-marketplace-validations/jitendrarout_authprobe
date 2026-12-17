// Sample API (Rust, axum). Deliberate weakness: GET /api/shadow has no auth.
use axum::{extract::Path, http::{HeaderMap, StatusCode}, routing::{delete, get, post, put}, Json, Router};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B64, Engine};
use hmac::{Hmac, Mac};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::Sha256;

type Rej = (StatusCode, [(&'static str, &'static str); 1], Json<Value>);

#[derive(Deserialize)]
struct NewItem { name: String, price: f64, sku: Option<String> }

fn auth(h: &HeaderMap, scope: Option<&str>) -> Result<(), Rej> {
    let secret = std::env::var("JWT_SECRET").unwrap_or("authprobe-demo-secret".into());
    let rej = |c: u16, m: &str| (StatusCode::from_u16(c).unwrap(), [("www-authenticate", "Bearer")], Json(json!({ "error": m })));
    let t = h.get("authorization").and_then(|v| v.to_str().ok()).unwrap_or("").trim_start_matches("Bearer ").to_string();
    let p: Vec<&str> = t.split('.').collect();
    if p.len() != 3 { return Err(rej(401, "invalid token")); }
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).unwrap();
    mac.update(format!("{}.{}", p[0], p[1]).as_bytes());
    if B64.encode(mac.finalize().into_bytes()) != p[2] { return Err(rej(401, "invalid token")); }
    let c: Value = serde_json::from_slice(&B64.decode(p[1]).unwrap_or_default()).unwrap_or(json!({}));
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64;
    if c["exp"].as_i64().map_or(false, |e| e < now) { return Err(rej(401, "expired")); }
    if !matches!(c["client_id"].as_str(), Some("web-app") | Some("mobile-app")) { return Err(rej(403, "client not allowed")); }
    if let Some(s) = scope { if !c["scope"].as_str().unwrap_or("").split(' ').any(|x| x == s) { return Err(rej(403, "forbidden")); } }
    Ok(())
}

async fn health() -> Json<Value> { Json(json!({ "ok": true })) }
async fn get_item(h: HeaderMap, Path(id): Path<String>) -> Result<Json<Value>, Rej> { auth(&h, None)?; Ok(Json(json!({ "id": id, "name": "widget" }))) }
async fn create_item(h: HeaderMap, Json(b): Json<NewItem>) -> Result<(StatusCode, Json<Value>), Rej> { auth(&h, None)?; Ok((StatusCode::CREATED, Json(json!({ "id": 1, "name": b.name, "price": b.price, "sku": b.sku })))) }
async fn update_item(h: HeaderMap, Path(id): Path<String>, Json(b): Json<NewItem>) -> Result<Json<Value>, Rej> { auth(&h, None)?; Ok(Json(json!({ "id": id, "name": b.name, "price": b.price }))) }
async fn delete_item(h: HeaderMap, Path(id): Path<String>) -> Result<Json<Value>, Rej> { auth(&h, Some("admin"))?; Ok(Json(json!({ "deleted": id }))) }
async fn stats(h: HeaderMap) -> Result<Json<Value>, Rej> { auth(&h, Some("admin"))?; Ok(Json(json!({ "users": 42 }))) }
async fn shadow() -> Json<Value> { Json(json!({ "debug": "internal data" })) } // BUG (deliberate): no authentication

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/public/health", get(health))
        .route("/api/items/:id", get(get_item))
        .route("/api/items", post(create_item))
        .route("/api/items/:id", put(update_item))
        .route("/api/items/:id", delete(delete_item))
        .route("/api/admin/stats", get(stats))
        .route("/api/shadow", get(shadow));
    let port = std::env::var("PORT").unwrap_or("18106".into());
    let l = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}")).await.unwrap();
    axum::serve(l, app).await.unwrap();
}
