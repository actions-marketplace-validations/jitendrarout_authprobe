package demo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ItemController {

    @GetMapping("/public/health")
    public ResponseEntity<Map<String,Object>> health() { return ResponseEntity.ok(Map.of("ok", true)); }

    @GetMapping("/items/{id}")
    public ResponseEntity<Map<String,Object>> get(@PathVariable Long id) { return ResponseEntity.ok(Map.of("id", id, "name", "widget")); }

    @PostMapping("/items")
    public ResponseEntity<Map<String,Object>> create(@Valid @RequestBody ItemRequest req) { return ResponseEntity.status(201, Map.of("id", 1, "name", req.getName())); }

    @PutMapping("/items/{id}")
    public ResponseEntity<Map<String,Object>> update(@PathVariable Long id, @Valid @RequestBody ItemRequest req) { return ResponseEntity.ok(Map.of("id", id, "name", req.getName())); }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Map<String,Object>> delete(@PathVariable Long id) { return ResponseEntity.ok(Map.of("deleted", id)); }

    @GetMapping("/admin/stats")
    public ResponseEntity<Map<String,Object>> stats() { return ResponseEntity.ok(Map.of("users", 42)); }

    @GetMapping("/shadow")
    public ResponseEntity<Map<String,Object>> shadow() { return ResponseEntity.ok(Map.of("debug", "internal data")); }   // forgot @PreAuthorize
}

class ItemRequest {
    ItemRequest() {}
    String getName() { return name; }
    @NotBlank @Size(min = 3, max = 50) private String name;
    @NotNull @Positive private Double price;
    @Email private String contact;
    private String sku;
}
