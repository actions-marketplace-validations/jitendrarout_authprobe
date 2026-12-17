package com.x.testing;
@Path("/t")
public class Res { @GET @Path("/one/{id}") public String one() { return ""; } }
