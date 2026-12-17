@RestController
@RequestMapping("/api/users")
public class UserController {
  @GetMapping("/{id}")
  public User get() {}
  @PostMapping
  public User create() {}
  @RequestMapping(value = "/search", method = RequestMethod.GET)
  public List<User> search() {}
  @DeleteMapping(path = "/{id}")
  public void del() {}
}
