import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { ExpenseModel, type ExpenseDocument } from './expense.model.js';
import type { CreateExpenseInput, ListExpensesQuery, UpdateExpenseInput } from './expense.schema.js';

function toExpenseDto(expense: ExpenseDocument) {
  return {
    id: expense._id.toString(),
    category: expense.category,
    amountPaisa: expense.amountPaisa,
    date: expense.date.toISOString().slice(0, 10),
    unitId: expense.unitId?.toString() ?? null,
    description: expense.description,
    receiptUrl: expense.receiptUrl,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}

export type ExpenseDto = ReturnType<typeof toExpenseDto>;

export async function createExpense(ownerId: string, input: CreateExpenseInput): Promise<ExpenseDto> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const expense = await ExpenseModel.create({
    ownerId: ownerObjectId,
    category: input.category,
    amountPaisa: input.amountPaisa,
    date: new Date(input.date),
    unitId: input.unitId ? assertObjectId(input.unitId, 'Unit not found') : undefined,
    description: input.description ?? '',
    receiptUrl: input.receiptUrl ?? '',
  });
  await logAudit(ownerObjectId, {
    action: 'expense_created',
    entityType: 'expense',
    entityId: expense._id.toString(),
    summary: `Expense created: ${expense.category} - ${expense.amountPaisa}`,
    meta: { category: expense.category, amountPaisa: expense.amountPaisa },
  });
  return toExpenseDto(expense);
}

export async function listExpenses(ownerId: string, query: ListExpensesQuery = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.category) filter.category = query.category;
  if (query.unitId) filter.unitId = assertObjectId(query.unitId, 'Unit not found');
  if (query.from) filter.date = { $gte: new Date(`${query.from}-01`) };
  if (query.to) {
    const endDate = new Date(`${query.to}-01`);
    endDate.setMonth(endDate.getMonth() + 1);
    filter.date = { ...(filter.date as object), $lt: endDate };
  }
  const limit = query.limit ?? 100;
  const page = query.page ?? 1;
  const [items, total] = await Promise.all([
    ExpenseModel.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ExpenseModel.countDocuments(filter),
  ]);
  return {
    items: items.map(toExpenseDto),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getExpenseById(ownerId: string, expenseId: string): Promise<ExpenseDto> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const expense = await ExpenseModel.findOne({
    _id: assertObjectId(expenseId, 'Expense not found'),
    ownerId: ownerObjectId,
  });
  if (!expense) throw ApiError.notFound('Expense not found');
  return toExpenseDto(expense);
}

export async function updateExpense(ownerId: string, expenseId: string, input: UpdateExpenseInput): Promise<ExpenseDto> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const expense = await ExpenseModel.findOne({
    _id: assertObjectId(expenseId, 'Expense not found'),
    ownerId: ownerObjectId,
  });
  if (!expense) throw ApiError.notFound('Expense not found');

  if (input.category) expense.category = input.category;
  if (input.amountPaisa) expense.amountPaisa = input.amountPaisa;
  if (input.date) expense.date = new Date(input.date);
  if (input.unitId !== undefined) expense.unitId = input.unitId ? assertObjectId(input.unitId, 'Unit not found') : null;
  if (input.description !== undefined) expense.description = input.description;
  if (input.receiptUrl !== undefined) expense.receiptUrl = input.receiptUrl ?? '';

  await expense.save();
  await logAudit(ownerObjectId, {
    action: 'expense_updated',
    entityType: 'expense',
    entityId: expense._id.toString(),
    summary: `Expense updated`,
  });
  return toExpenseDto(expense);
}

export async function deleteExpense(ownerId: string, expenseId: string): Promise<{ deleted: boolean }> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const result = await ExpenseModel.deleteOne({
    _id: assertObjectId(expenseId, 'Expense not found'),
    ownerId: ownerObjectId,
  });
  if (result.deletedCount === 0) throw ApiError.notFound('Expense not found');
  await logAudit(ownerObjectId, {
    action: 'expense_deleted',
    entityType: 'expense',
    entityId: expenseId,
    summary: `Expense deleted`,
  });
  return { deleted: true };
}