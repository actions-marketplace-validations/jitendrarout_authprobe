import javax.ws.rs.*;
@Path("/jaxrs")
class J {
  @GET @Path("/list/{id}")
  public String l(@HeaderParam("X-Req") @NotEmpty String h, @HeaderParam("X-Maybe") String m) { return ""; }
  @POST @Consumes("application/xml") public String c() { return ""; }
}
