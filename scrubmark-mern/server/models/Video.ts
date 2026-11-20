import mongoose, { Schema, Document } from 'mongoose';

export interface IVideo extends Document {
  project_name: string;
  youtube_video_id: string;
  source_type: 'youtube' | 'google_drive';
  user_id: string;
  owner_name: string;
  created_at: Date;
}

const VideoSchema = new Schema<IVideo>(
  {
    project_name: { type: String, required: true, trim: true },
    youtube_video_id: { type: String, required: true, trim: true },
    source_type: {
      type: String,
      enum: ['youtube', 'google_drive'],
      default: 'youtube',
    },
    user_id: { type: String, required: true, index: true },
    owner_name: { type: String, required: true, trim: true },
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

export const VideoModel =
  (mongoose.models.Video as mongoose.Model<IVideo>) ||
  mongoose.model<IVideo>('Video', VideoSchema);
