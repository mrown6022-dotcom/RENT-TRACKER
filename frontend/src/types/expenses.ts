export type ExpenseCategory =
  | 'maintenance'
  | 'repairs'
  | 'plumbing'
  | 'electricity'
  | 'water'
  | 'property_taxes'
  | 'renovation'
  | 'other';

export interface ExpenseDto {
  id: string;
  category: ExpenseCategory;
  amountPaisa: number;
  date: string;
  unitId: string | null;
  unitName: string | null;
  description: string;
  receiptUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListExpensesQuery {
  category?: string;
  unitId?: string;
  from?: string;
  to?: string;
  limit?: number;
  page?: number;
}

export interface ListExpensesResponse {
  items: ExpenseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}