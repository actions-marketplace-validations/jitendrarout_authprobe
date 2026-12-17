CROW_ROUTE(app, "/crow/hello")([](){ return "x"; });
CROW_ROUTE(app, "/crow/post").methods("POST"_method)([](){ return "x"; });
svr.Get("/hl/hi", handler);
