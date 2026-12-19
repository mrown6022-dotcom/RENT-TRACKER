import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as dashboardService from './dashboard.service.js';

export async function getDashboard(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const rawYear = req.query.year;
  let year: string | undefined;
  if (rawYear !== undefined) {
    if (typeof rawYear !== 'string') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
        year: ['Provide a single year'],
      });
    }
    year = rawYear;
  }
  sendSuccess(res, await dashboardService.getDashboard(user.id, year));
}
