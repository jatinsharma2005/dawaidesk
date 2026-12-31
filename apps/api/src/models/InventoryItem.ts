import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';
import { normaliseKey } from '../utils/sanitize';

export const AVAILABILITY = ['in_stock', 'limited', 'out_of_stock'] as const;
export type Availability = (typeof AVAILABILITY)[number];

export const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Ointment',
  'Cream',
  'Gel',
  'Drops',
  'Inhaler',
  'Powder',
  'Solution',
  'Lotion',
  'Spray',
  'Device',
  'Other',
] as const;

const inventorySchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    brandName: { type: String, trim: true, maxlength: 160, default: '' },
    genericName: { type: String, trim: true, maxlength: 300, default: '' },
    manufacturer: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, trim: true, maxlength: 80, default: 'General' },
    packSize: { type: String, required: true, trim: true, maxlength: 80 },
    strength: { type: String, trim: true, maxlength: 80, default: '' },
    dosageForm: { type: String, enum: DOSAGE_FORMS, default: 'Tablet' },
    availability: { type: String, enum: AVAILABILITY, required: true, default: 'in_stock' },
    publicDescription: { type: String, trim: true, maxlength: 500, default: '' },
    isPublished: { type: Boolean, default: true },
    /** Shown publicly only when hospital disclosure mode is enabled and the field is switched on. */
    hospitalDisclosure: {
      ptr: { type: Number, min: 0, default: null },
      ptc: { type: Number, min: 0, default: null },
    },
    /** Private commercial data — never serialised by public endpoints. */
    internal: {
      purchaseCost: { type: Number, min: 0, default: null },
      supplier: { type: String, trim: true, maxlength: 160, default: '' },
      notes: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    /** Normalised name|strength|pack|manufacturer used to detect duplicates. */
    dedupeKey: { type: String, required: true },
    availabilityUpdatedAt: { type: Date, default: () => new Date() },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

inventorySchema.index({ pharmacy: 1, dedupeKey: 1 }, { unique: true });
inventorySchema.index({ pharmacy: 1, isPublished: 1, name: 1 });
inventorySchema.index({ pharmacy: 1, category: 1 });
inventorySchema.index({ pharmacy: 1, manufacturer: 1 });
inventorySchema.index({ pharmacy: 1, updatedAt: -1 });

export function computeDedupeKey(item: { name: string; strength?: string | null; packSize: string; manufacturer: string }) {
  return normaliseKey(item.name, item.strength, item.packSize, item.manufacturer);
}

inventorySchema.pre('validate', function (next) {
  this.dedupeKey = computeDedupeKey({
    name: this.name,
    strength: this.strength,
    packSize: this.packSize,
    manufacturer: this.manufacturer,
  });
  if (this.isModified('availability')) this.availabilityUpdatedAt = new Date();
  next();
});

export type InventoryAttrs = InferSchemaType<typeof inventorySchema>;
export type InventoryDoc = HydratedDocument<InventoryAttrs>;
export const InventoryItem: Model<InventoryAttrs> = model<InventoryAttrs>('InventoryItem', inventorySchema, 'inventory');
