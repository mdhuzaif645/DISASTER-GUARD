import { Router } from 'express';
import { adminRouter } from './adminRoutes.ts';
import { authRouter } from './authRoutes.ts';
import { communityRouter } from './communityRoutes.ts';
import { operationsRouter } from './operationsRoutes.ts';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/', operationsRouter);
apiRouter.use('/', communityRouter);
apiRouter.use('/', adminRouter);
