import mongoose, { Schema, Document } from 'mongoose';

export interface IComment extends Document {
  video_id: string;
  user_id: string;
  author_name: string;
  content: string;
  timestamp_seconds: number;
  is_resolved: boolean;
  created_at: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    video_id: { type: String, required: true, index: true },
    user_id: { type: String, required: true },
    author_name: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    timestamp_seconds: { type: Number, required: true, default: 0 },
    is_resolved: { type: Boolean, default: false },
    created_at: { type: Date, default: Date.now },
  },
  {
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

// Compound index to return review notes sorted along the video timeline
CommentSchema.index({ video_id: 1, timestamp_seconds: 1, created_at: 1 });

export const CommentModel =
  (mongoose.models.Comment as mongoose.Model<IComment>) ||
  mongoose.model<IComment>('Comment', CommentSchema);
