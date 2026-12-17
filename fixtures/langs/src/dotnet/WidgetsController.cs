[ApiController]
[Route("api/[controller]")]
public class WidgetsController : ControllerBase {
  [HttpGet] public IActionResult List() => Ok();
  [HttpGet("{id}")] public IActionResult One(int id) => Ok();
  [HttpPost] public IActionResult Create() => Ok();
}
