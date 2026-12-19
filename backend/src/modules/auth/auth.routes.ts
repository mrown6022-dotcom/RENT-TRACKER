import { Router } from 'express';
import { requireTrustedOrigin } from '../../middleware/requireTrustedOrigin.js';
import { validateBody } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as authController from './auth.controller.js';
import { loginSchema, recoverSchema, registerSchema } from './auth.schema.js';

export const authRouter: Router = Router();

authRouter.get('/setup-status', authController.setupStatus);
authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
authRouter.post('/refresh', requireTrustedOrigin, authController.refresh);
authRouter.post('/logout', requireTrustedOrigin, authController.logout);
authRouter.get('/device-status', authController.deviceStatus);
authRouter.post('/recover', validateBody(recoverSchema), authController.recover);

authRouter.get('/sessions', requireAuth, authController.listSessions);
authRouter.delete('/sessions/:id', requireAuth, authController.revokeSession);
authRouter.post('/logout-others', requireAuth, authController.logoutOthers);
