package com.x.testing;
@RegisterRestClient
@Path("/remote")
public interface Cli { @GET @Path("/skip") String skip(); }
