import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { logLoginEvent } from '../../utils/activity.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { assertObjectId } from '../../utils/objectId.js';
import { isDuplicateKeyError } from '../../utils/mongoErrors.js';
import { toOwnerDto } from '../auth/owner.dto.js';
import { OwnerModel } from '../auth/owner.model.js';
import { SessionModel } from '../auth/session.model.js';
import type {
  ChangePasswordInput,
  RotateRecoveryKeyInput,
  UpdateProfileInput,
} from './owner.schema.js';

export async function getOwnerProfile(ownerId: string) {
  const owner = await OwnerModel.findById(assertObjectId(ownerId, 'Owner not found'));
  if (!owner) {
    throw ApiError.notFound('Owner not found');
  }
  return toOwnerDto(owner);
}

export async function updateOwnerProfile(ownerId: string, input: UpdateProfileInput) {
  try {
    const owner = await OwnerModel.findByIdAndUpdate(
      assertObjectId(ownerId, 'Owner not found'),
      { $set: { name: input.name, email: input.email } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!owner) {
      throw ApiError.notFound('Owner not found');
    }
    return toOwnerDto(owner);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict('Email is already in use');
    }
    throw error;
  }
}

export async function changeOwnerPassword(
  ownerId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
) {
  const owner = await OwnerModel.findById(assertObjectId(ownerId, 'Owner not found'));
  if (!owner) {
    throw ApiError.notFound('Owner not found');
  }

  const currentValid = await verifyPassword(input.currentPassword, owner.passwordHash);
  if (!currentValid) {
    throw new ApiError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await OwnerModel.updateOne({ _id: owner._id }, { $set: { passwordHash } });

  await SessionModel.updateMany(
    {
      ownerId: owner._id,
      revokedAt: null,
      _id: { $ne: new Types.ObjectId(currentSessionId) },
    },
    { $set: { revokedAt: new Date() } },
  );

  await logLoginEvent(owner._id, 'password_changed', {
    detail: 'Password changed; all other sessions revoked',
  });

  return { changed: true };
}

export async function rotateOwnerRecoveryKey(
  ownerId: string,
  input: RotateRecoveryKeyInput,
) {
  const owner = await OwnerModel.findById(assertObjectId(ownerId, 'Owner not found'));
  if (!owner) {
    throw ApiError.notFound('Owner not found');
  }

  const passwordValid = await verifyPassword(input.password, owner.passwordHash);
  if (!passwordValid) {
    throw new ApiError(400, 'INVALID_PASSWORD', 'Password is incorrect');
  }

  const recoveryKey = crypto.randomBytes(32).toString('hex');
  const recoveryKeyHash = await hashPassword(recoveryKey);
  await OwnerModel.updateOne({ _id: owner._id }, { $set: { recoveryKeyHash } });

  await logLoginEvent(owner._id, 'recovery_key_rotated', {
    detail: 'Recovery key rotated',
  });

  return { recoveryKey };
}
