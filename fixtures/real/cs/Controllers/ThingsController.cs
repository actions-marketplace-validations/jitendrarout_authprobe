[ApiController]
[Route("api/[controller]")]
public class ThingsController : ControllerBase {
    [HttpGet("{id:int}")] public IActionResult Get(int id) => Ok();
    [Authorize(Roles = "Admin")] [HttpDelete("{id}")] public IActionResult Del(int id) => Ok();
    [AllowAnonymous] [HttpGet("[action]")] public IActionResult Ping() => Ok();
}
