var app = WebApplication.CreateBuilder(args).Build();
var g = app.MapGroup("/min");
g.MapGet("/hello", () => "x").AllowAnonymous();
g.MapPost("/make", () => "y").RequireAuthorization();
