import express, { Router } from "express";
import { AdminController } from "../controllers/admin.controller";
import { requireAdminSession } from "../middleware/admin-session.middleware";

const adminRouter = Router();
const adminController = new AdminController();

adminRouter.get("/", (_req, res): void => {
  res.redirect("/admin/dashboard");
});
adminRouter.get("/login", adminController.showLogin);
adminRouter.post("/login", express.urlencoded({ extended: false }), adminController.login);
adminRouter.post("/logout", adminController.logout);
adminRouter.get("/dashboard", requireAdminSession, adminController.dashboard);

export default adminRouter;
