import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const propertySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120, default: 'My House' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
);

export type Property = InferSchemaType<typeof propertySchema>;
export type PropertyDocument = HydratedDocument<Property>;

export const PropertyModel = model<Property>('Property', propertySchema);
