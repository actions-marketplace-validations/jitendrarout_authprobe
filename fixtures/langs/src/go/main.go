package main
func main() {
  r.GET("/go/users/:id", h)
  r.Post("/go/chi", h)
  http.HandleFunc("/go/legacy", h)
  mux.HandleFunc("POST /go/new", h)
  router.HandleFunc("/go/gorilla", h).Methods("PUT")
  client.Get("/should/not/match")
}
