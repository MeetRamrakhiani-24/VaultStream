import express, { Router } from "express";
import { FileController } from "../controllers/file.controller";
import { authenticate, authorizeRoles } from "../middleware/auth.middleware";
import { UserRole } from "../types/models";

const fileRouter = Router();
const fileController = new FileController();

fileRouter.use(authenticate);

fileRouter.post(
  "/upload",
  authorizeRoles(UserRole.ADMIN, UserRole.EDITOR),
  fileController.upload,
);
fileRouter.get("/", fileController.list);
fileRouter.get("/:id", fileController.getById);
fileRouter.get("/:id/download", fileController.download);
fileRouter.patch(
  "/:id",
  authorizeRoles(UserRole.ADMIN, UserRole.EDITOR),
  express.json(),
  fileController.update,
);
fileRouter.delete(
  "/:id",
  authorizeRoles(UserRole.ADMIN, UserRole.EDITOR),
  fileController.delete,
);

export default fileRouter;
