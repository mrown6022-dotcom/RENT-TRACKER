import type { OwnerDocument } from './owner.model.js';

export function toOwnerDto(owner: OwnerDocument) {
  return {
    id: owner._id.toString(),
    name: owner.name,
    email: owner.email,
    lastLoginAt: owner.lastLoginAt,
    createdAt: owner.createdAt,
  };
}
