import { Router } from "express";
import { LogController } from "../controllers/log.controller";
import { authenticate, authorizeRoles } from "../middleware/auth.middleware";
import { UserRole } from "../types/models";

const logRouter = Router();
const logController = new LogController();

logRouter.get("/", authenticate, authorizeRoles(UserRole.ADMIN), logController.list);

export default logRouter;
