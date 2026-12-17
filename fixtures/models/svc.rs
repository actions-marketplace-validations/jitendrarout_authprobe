#[derive(Deserialize)]
struct NewTodo { title: String, done: bool, note: Option<String>, #[serde(default)] prio: i32 }
#[post("/rs/todos")]
async fn add(body: web::Json<NewTodo>) -> HttpResponse { HttpResponse::Ok().finish() }
