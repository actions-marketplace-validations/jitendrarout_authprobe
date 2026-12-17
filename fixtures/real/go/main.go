package main
func main() {
	r := gin.Default()
	v1 := r.Group("/v1")
	v1.GET("users", h)
	authed := v1.Group("/", AuthMiddleware())
	authed.POST("users/add", h)
	addRoutes(v1)
}
func addRoutes(rg *gin.RouterGroup) {
	u := rg.Group("/orders")
	u.GET("/:id", h)
}
