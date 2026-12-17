#[get("/rust/ping")]
async fn ping() {}
#[post("/rust/items")]
async fn items() {}
fn app() { Router::new().route("/axum/users", get(list).post(create)); }
