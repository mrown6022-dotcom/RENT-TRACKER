import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const EXPENSE_CATEGORIES = [
  'maintenance',
  'repairs',
  'plumbing',
  'electricity',
  'water',
  'property_taxes',
  'renovation',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

const expenseSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    category: { type: String, enum: [...EXPENSE_CATEGORIES], required: true, index: true },
    amountPaisa: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', index: true },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    receiptUrl: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

expenseSchema.index({ ownerId: 1, date: -1 });
expenseSchema.index({ ownerId: 1, category: 1, date: -1 });

export type Expense = InferSchemaType<typeof expenseSchema>;
export type ExpenseDocument = HydratedDocument<Expense>;

export const ExpenseModel = model<Expense>('Expense', expenseSchema);