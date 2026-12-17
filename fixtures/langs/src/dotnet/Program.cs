app.MapGet("/minimal/ping", () => "ok");
app.UsePathBase("/base");
