import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { authenticate, authorizeRoles } from "../middleware/auth.middleware";
import { createRateLimiter } from "../middleware/rate-limiter.middleware";
import { UserRepository } from "../repositories/user.repository";
import { AuthService } from "../services/auth.service";
import { UserRole } from "../types/models";

const authRouter = Router();
const userRepository = new UserRepository();
const authService = new AuthService(userRepository);
const authController = new AuthController(authService);
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
});

authRouter.post("/register", authLimiter, authController.register);
authRouter.post("/login", authLimiter, authController.login);
authRouter.get("/me", authenticate, authController.me);
authRouter.get(
  "/admin-check",
  authenticate,
  authorizeRoles(UserRole.ADMIN),
  (_req, res): void => {
    res.status(200).json({
      success: true,
      message: "Admin access verified",
      data: { authorized: true },
    });
  },
);

export default authRouter;
