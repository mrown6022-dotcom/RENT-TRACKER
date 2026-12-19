import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as propertyController from './property.controller.js';
import { updatePropertySchema } from './property.schema.js';

export const propertyRouter: Router = Router();
propertyRouter.use(requireAuth);
propertyRouter.get('/', propertyController.getProperty);
propertyRouter.put('/', validateBody(updatePropertySchema), propertyController.updateProperty);
