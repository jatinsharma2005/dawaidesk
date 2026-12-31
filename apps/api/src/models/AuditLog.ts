import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

const auditLogSchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    /** Snapshot so history stays readable even if the user is later renamed or deactivated. */
    userName: { type: String, default: '' },
    userEmail: { type: String, default: '' },
    userRole: { type: String, default: '' },
    action: { type: String, required: true, maxlength: 80 },
    entity: { type: String, required: true, maxlength: 60 },
    entityId: { type: String, default: null },
    summary: { type: String, required: true, maxlength: 500 },
    changes: { type: [String], default: [] },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ pharmacy: 1, createdAt: -1 });
auditLogSchema.index({ pharmacy: 1, entity: 1, createdAt: -1 });
auditLogSchema.index({ pharmacy: 1, action: 1, createdAt: -1 });

// ----- Append-only enforcement --------------------------------------------
// Audit records can be created but never changed or removed through Mongoose.
function rejectMutation(next: (err?: Error) => void) {
  next(new Error('Audit log records are immutable'));
}

auditLogSchema.pre('save', function (next) {
  if (!this.isNew) return rejectMutation(next);
  next();
});

for (const op of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'findOneAndDelete',
  'deleteOne',
  'deleteMany',
] as const) {
  auditLogSchema.pre(op, function (next) {
    rejectMutation(next);
  });
}
auditLogSchema.pre('deleteOne', { document: true, query: false }, function (next) {
  rejectMutation(next);
});

export type AuditLogAttrs = InferSchemaType<typeof auditLogSchema>;
export type AuditLogDoc = HydratedDocument<AuditLogAttrs>;
export const AuditLog: Model<AuditLogAttrs> = model<AuditLogAttrs>('AuditLog', auditLogSchema);
