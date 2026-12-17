using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace Demo;

[ApiController]
[Route("api/widgets")]
public class WidgetsController : ControllerBase
{
    [HttpGet("{id}")]
    public IActionResult Get(int id) => Ok();

    [HttpPost]
    public IActionResult Create([FromBody] CreateWidgetDto dto) => Created("", dto);

    [HttpPut("{id}")]
    public IActionResult Update(int id, [FromBody] CreateWidgetDto dto) => Ok(dto);

    [HttpDelete("{id}")]
    public IActionResult Delete(int id) => NoContent();
}

public class CreateWidgetDto
{
    [Required, StringLength(50, MinimumLength = 3)] public string Name { get; set; } = "";
    [Required, EmailAddress] public string Contact { get; set; } = "";
    [Range(1, 100)] public int Quantity { get; set; }
    public string? Notes { get; set; }
    public required Guid OwnerId { get; init; }
}
