import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as expenseController from './expense.controller.js';
import { createExpenseSchema, updateExpenseSchema } from './expense.schema.js';

export const expenseRouter: Router = Router();
expenseRouter.use(requireAuth);
expenseRouter.post('/', validateBody(createExpenseSchema), expenseController.createExpense);
expenseRouter.get('/', expenseController.listExpenses);
expenseRouter.get('/:expenseId', expenseController.getExpense);
expenseRouter.patch('/:expenseId', validateBody(updateExpenseSchema), expenseController.updateExpense);
expenseRouter.delete('/:expenseId', expenseController.deleteExpense);