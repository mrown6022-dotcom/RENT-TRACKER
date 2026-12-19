import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import { readParam } from '../../utils/params.js';
import { parseQuery } from '../../utils/query.js';
import * as expenseService from './expense.service.js';
import { listExpensesQuerySchema } from './expense.schema.js';
import type { CreateExpenseInput, UpdateExpenseInput } from './expense.schema.js';

export async function createExpense(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await expenseService.createExpense(user.id, req.body as CreateExpenseInput), 201);
}

export async function listExpenses(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseQuery(listExpensesQuerySchema, req.query);
  sendSuccess(res, await expenseService.listExpenses(user.id, query));
}

export async function getExpense(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await expenseService.getExpenseById(user.id, readParam(req.params.expenseId)));
}

export async function updateExpense(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await expenseService.updateExpense(user.id, readParam(req.params.expenseId), req.body as UpdateExpenseInput));
}

export async function deleteExpense(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await expenseService.deleteExpense(user.id, readParam(req.params.expenseId)));
}