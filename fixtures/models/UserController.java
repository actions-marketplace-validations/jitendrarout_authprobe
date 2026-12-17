package demo;
import javax.validation.constraints.*;
import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    @PostMapping
    public ResponseEntity<User> create(@Valid @RequestBody CreateUserRequest req) { return null; }

    @PutMapping("/{id}")
    public ResponseEntity<User> update(@PathVariable Long id, @RequestBody UpdateUserRequest req) { return null; }

    @DeleteMapping("/{id}")
    public void remove(@PathVariable Long id) { }
}

public class CreateUserRequest {
    @NotBlank @Size(min = 8, max = 20)
    private String username;
    @NotNull @Email
    private String email;
    @NotNull @Min(18)
    private Integer age;
    private String nickname;
    @NotNull
    private Role role;
    @NotEmpty
    private List<String> tags;
    @NotNull @Valid
    private Address address;
    private static final long serialVersionUID = 1L;
}
public class Address {
    @NotBlank private String city;
    @Pattern(regexp = "[0-9]+") private String zip;
}
public enum Role { ADMIN, USER }
public record UpdateUserRequest(@NotNull String displayName, Boolean active) {}
