import { Types } from 'mongoose';
import { ApiError } from './ApiError.js';

export function assertObjectId(id: string, message = 'Resource not found'): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw ApiError.notFound(message);
  }
  return new Types.ObjectId(id);
}
