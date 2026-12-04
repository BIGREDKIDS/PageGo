// PageGo's app root: the entry the Prisma Composer deploy loads.
import { appRoot } from "@prisma/composer";
import pagegoService from "./service.mjs";

export default appRoot("pagego", ({ provision }) => {
  provision(pagegoService);
});
