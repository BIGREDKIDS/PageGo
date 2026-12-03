// PageGo's service declaration. The server (server.mjs) imports this at boot
// to read the port the platform assigns; the app root (module.mjs) provisions
// this node on the platform.
import node from "@prisma/composer/node";
import { compute } from "@prisma/composer-prisma-cloud";

export default compute({
  name: "web",
  deps: {},
  // The build output (dist/) holds the app's static files next to the server,
  // so the artifact serves everything it needs at run time.
  build: node({
    module: import.meta.url,
    dir: "./dist",
    entry: "./server.mjs",
    dependencies: "external",
  }),
});
