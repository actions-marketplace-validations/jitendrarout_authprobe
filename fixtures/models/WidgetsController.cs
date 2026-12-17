using System.ComponentModel.DataAnnotations;
[ApiController]
[Route("api/widgets")]
public class WidgetsController : ControllerBase {
    [HttpPost]
    public IActionResult Create([FromBody] CreateWidgetDto dto) => Ok();
}
public class CreateWidgetDto {
    [Required, StringLength(50, MinimumLength = 3)] public string Name { get; set; }
    [Required, EmailAddress] public string Contact { get; set; }
    [Range(1, 100)] public int Quantity { get; set; }
    public string? Notes { get; set; }
    public required Guid OwnerId { get; init; }
}
