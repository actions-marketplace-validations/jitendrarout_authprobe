package org.springframework.http;
public class ResponseEntity<T> {
    public final int status; public final T body;
    private ResponseEntity(int s, T b) { status = s; body = b; }
    public static <T> ResponseEntity<T> ok(T body) { return new ResponseEntity<>(200, body); }
    public static <T> ResponseEntity<T> status(int s, T body) { return new ResponseEntity<>(s, body); }
}
