@Path("/jaxrs")
public class Res {
  @GET
  @Path("/list")
  public String list() { return ""; }

  @POST
  @Path("/add")
  public String add() { return ""; }
}
