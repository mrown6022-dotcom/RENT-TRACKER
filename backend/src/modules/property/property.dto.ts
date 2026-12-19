import type { PropertyDocument } from './property.model.js';

export function toPropertyDto(property: PropertyDocument) {
  return {
    id: property._id.toString(),
    name: property.name,
    address: property.address,
    createdAt: property.createdAt,
    updatedAt: property.updatedAt,
  };
}
