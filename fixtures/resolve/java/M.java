import io.micronaut.http.annotation.*;
@Controller("/mn")
public class M {
  @Get("/hello") public String hello() { return ""; }
  @Post("/make") public String make(@Body Foo f) { return ""; }
}
