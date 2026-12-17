fun Application.module() {
  routing {
    get("/ktor/ping") { call.respond("ok") }
    post("/ktor/echo") { call.respond("ok") }
  }
}
