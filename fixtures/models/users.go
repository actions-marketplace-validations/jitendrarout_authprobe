package main
type SignupRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8"`
	Age      int    `json:"age"`
	Nick     string `json:"nick"`
}
func main() {
	r := gin.Default()
	r.POST("/go/signup", signup)
}
func signup(c *gin.Context) {
	var req SignupRequest
	if err := c.ShouldBindJSON(&req); err != nil { return }
}
