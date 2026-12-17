// Sample API (Go net/http). Deliberate weaknesses: GET /api/shadow has no auth; tokens are also accepted in ?access_token=.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"
)

var secret = []byte(getenv("JWT_SECRET", "authprobe-demo-secret"))

func getenv(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

type NewItem struct {
	Name  string  `json:"name" binding:"required,min=3"`
	Price float64 `json:"price" binding:"required"`
	Sku   string  `json:"sku"`
}

func write(w http.ResponseWriter, code int, v any) {
	w.Header().Set("content-type", "application/json")
	if code == 401 {
		w.Header().Set("WWW-Authenticate", "Bearer")
	}
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func auth(w http.ResponseWriter, r *http.Request, scope string) bool {
	tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if tok == "" {
		tok = r.URL.Query().Get("access_token") // BUG (deliberate): token accepted in the URL
	}
	parts := strings.Split(tok, ".")
	if len(parts) != 3 {
		write(w, 401, map[string]string{"error": "invalid token"})
		return false
	}
	m := hmac.New(sha256.New, secret)
	m.Write([]byte(parts[0] + "." + parts[1]))
	if base64.RawURLEncoding.EncodeToString(m.Sum(nil)) != parts[2] {
		write(w, 401, map[string]string{"error": "invalid token"})
		return false
	}
	raw, _ := base64.RawURLEncoding.DecodeString(parts[1])
	var c map[string]any
	json.Unmarshal(raw, &c)
	if exp, ok := c["exp"].(float64); ok && exp < float64(time.Now().Unix()) {
		write(w, 401, map[string]string{"error": "expired"})
		return false
	}
	if cid, _ := c["client_id"].(string); cid != "web-app" && cid != "mobile-app" {
		write(w, 403, map[string]string{"error": "client not allowed"})
		return false
	}
	if scope != "" && !strings.Contains(" "+toStr(c["scope"])+" ", " "+scope+" ") {
		write(w, 403, map[string]string{"error": "forbidden"})
		return false
	}
	return true
}

func toStr(v any) string { s, _ := v.(string); return s }

func createItem(w http.ResponseWriter, r *http.Request) {
	if !auth(w, r, "") {
		return
	}
	var req NewItem
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" || req.Price == 0 {
		write(w, 400, map[string]string{"error": "name and price are required"})
		return
	}
	write(w, 201, req)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/public/health", func(w http.ResponseWriter, r *http.Request) { write(w, 200, map[string]bool{"ok": true}) })
	mux.HandleFunc("GET /api/items/{id}", func(w http.ResponseWriter, r *http.Request) {
		if auth(w, r, "") {
			write(w, 200, map[string]string{"id": r.PathValue("id"), "name": "widget"})
		}
	})
	mux.HandleFunc("POST /api/items", createItem)
	mux.HandleFunc("PUT /api/items/{id}", createItem)
	mux.HandleFunc("DELETE /api/items/{id}", func(w http.ResponseWriter, r *http.Request) {
		if auth(w, r, "admin") {
			write(w, 200, map[string]string{"deleted": r.PathValue("id")})
		}
	})
	mux.HandleFunc("GET /api/admin/stats", func(w http.ResponseWriter, r *http.Request) {
		if auth(w, r, "admin") {
			write(w, 200, map[string]int{"users": 42})
		}
	})
	mux.HandleFunc("GET /api/shadow", func(w http.ResponseWriter, r *http.Request) { // BUG (deliberate): no authentication
		write(w, 200, map[string]string{"debug": "internal data"})
	})
	http.ListenAndServe("127.0.0.1:"+getenv("PORT", "18104"), mux)
}
