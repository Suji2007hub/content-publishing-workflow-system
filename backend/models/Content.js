const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    outcome: { type: String, enum: ['PUBLISHED', 'REJECTED'], required: true },
    reviewedBy: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      name: { type: String, required: true },
      role: { type: String, enum: ['EDITOR'], required: true },
    },
    reason: { type: String, trim: true, maxlength: 1000, default: '' },
    reviewedAt: { type: Date, required: true },
  },
  { _id: false },
);

const authorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { _id: false },
);

const contentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 50000 },
    author: { type: authorSchema, required: true },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'PUBLISHED', 'REJECTED'],
      default: 'DRAFT',
      required: true,
    },
    submittedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    review: { type: reviewSchema, default: null },
    reviewHistory: { type: [reviewSchema], default: [] },
  },
  { timestamps: true, collection: 'contents' },
);

contentSchema.index({ 'author.userId': 1, updatedAt: -1 });
contentSchema.index({ status: 1, submittedAt: 1 });

module.exports = mongoose.models.Content || mongoose.model('Content', contentSchema);
