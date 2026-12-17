package x;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping(value = {"/v1", "/v2"}, produces = "application/json")
@Authenticated
public class A {
  @GetMapping(path = {"/items/{id:[0-9]+}", "/things/{id}"})
  public Item get(@PathVariable Long id, @RequestHeader(value = "X-Tenant", required = true) String tenant, @RequestHeader(value = "X-Opt", required = false) String opt) { return null; }
  @UnAuthenticated
  @GetMapping(Consts.PUB)
  public String pub() { return ""; }
  @RolesAllowed({"ADMIN"})
  @DeleteMapping(Paths.BASE + "/purge")
  public void purge() {}
  @PreAuthorize("hasAnyRole('USER','SUPPORT')")
  @PostMapping(value = "/notes", consumes = "application/vnd.x+json")
  public void note(@RequestBody Foo f) {}
}
