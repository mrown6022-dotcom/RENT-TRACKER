import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { toPropertyDto } from './property.dto.js';
import { PropertyModel } from './property.model.js';
import type { UpdatePropertyInput } from './property.schema.js';

const DEFAULT_PROPERTY = { name: 'My House', address: '' };

/** Returns the owner's property, creating the default property on first access. */
export async function getOrCreateProperty(ownerId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  let property = await PropertyModel.findOne({ ownerId: ownerObjectId });
  if (!property) {
    property = await PropertyModel.findOneAndUpdate(
      { ownerId: ownerObjectId },
      { $setOnInsert: { ownerId: ownerObjectId, ...DEFAULT_PROPERTY } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }
  if (!property) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to load property');
  }
  return toPropertyDto(property);
}

export async function updateProperty(ownerId: string, input: UpdatePropertyInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const property = await PropertyModel.findOneAndUpdate(
    { ownerId: ownerObjectId },
    {
      $set: { name: input.name, address: input.address },
      $setOnInsert: { ownerId: ownerObjectId },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
  );
  if (!property) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to update property');
  }
  await logAudit(ownerObjectId, {
    action: 'property_updated',
    entityType: 'property',
    entityId: property._id.toString(),
    summary: `Property set to "${property.name}"`,
  });
  return toPropertyDto(property);
}

/** Internal helper for reports/services that need the property name/address. */
export async function getPropertyInfo(ownerId: string | Types.ObjectId) {
  return getOrCreateProperty(ownerId.toString());
}
