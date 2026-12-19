import type { RentalUnitDocument } from './unit.model.js';

export function toUnitDto(unit: RentalUnitDocument) {
  return {
    id: unit._id.toString(),
    name: unit.name,
    unitNumber: unit.unitNumber,
    floor: unit.floor,
    monthlyRentPaisa: unit.monthlyRentPaisa,
    dueDay: unit.dueDay,
    notes: unit.notes,
    isArchived: unit.isArchived,
    archivedAt: unit.archivedAt,
    createdAt: unit.createdAt,
    updatedAt: unit.updatedAt,
  };
}

export type UnitDto = ReturnType<typeof toUnitDto>;
