import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import { UserModel, IUser } from './models/User.ts';
import { VideoModel, IVideo } from './models/Video.ts';
import { CommentModel, IComment } from './models/Comment.ts';

let memoryServer: MongoMemoryServer | null = null;
let isNativeMongoConnected = false;
let storageMode: 'mongodb' | 'in-memory' = 'in-memory';

const fallbackUsers = new Map<string, IUser>();
const fallbackVideos = new Map<string, IVideo>();
const fallbackComments = new Map<string, IComment>();

mongoose.connection.on('error', () => {});

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim().replace(/^["']|["']$/g, '');

  const isPlaceholderUri =
    !uri ||
    uri === 'MY_MONGODB_URI' ||
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('example.mongodb.net');

  if (!isPlaceholderUri && uri) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 15000,
        family: 4,
      });
      isNativeMongoConnected = true;
      storageMode = 'mongodb';
      console.log(
        `Connected to MongoDB Atlas / External MongoDB instance (db: ${mongoose.connection.name}).`
      );
      await seedInitialWorkspace();
      return;
    } catch (err) {
      await mongoose.disconnect().catch(() => {});
      console.log(
        'MONGODB_URI unreachable (verify Atlas Network Access allows 0.0.0.0/0); activating in-memory MongoDB store.',
        err instanceof Error ? err.message : ''
      );
    }
  }

  try {
    const memPromise = MongoMemoryServer.create();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('MongoMemoryServer startup timeout')), 3500)
    );
    memoryServer = await Promise.race([memPromise, timeoutPromise]);
    const memoryUri = memoryServer.getUri();
    await mongoose.connect(memoryUri);
    isNativeMongoConnected = true;
    storageMode = 'in-memory';
    console.log('Connected to local In-Memory MongoDB Server.');
  } catch {
    await mongoose.disconnect().catch(() => {});
    isNativeMongoConnected = false;
    storageMode = 'in-memory';
    console.log('Using Mongoose HydratedDocument in-memory persistence store.');
  }

  await seedInitialWorkspace();
}

export const db = {
  isNativeConnected: () => isNativeMongoConnected,
  getStorageMode: () => storageMode,
  getDatabaseName: () =>
    storageMode === 'mongodb' ? mongoose.connection.name || 'default' : 'in-memory',

  users: {
    async findOneByEmail(email: string): Promise<IUser | null> {
      const normalized = email.toLowerCase().trim();
      if (db.isNativeConnected()) {
        return UserModel.findOne({ email: normalized });
      }
      for (const u of fallbackUsers.values()) {
        if (u.email === normalized) return u;
      }
      return null;
    },

    async findById(id: string): Promise<IUser | null> {
      if (db.isNativeConnected()) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        return UserModel.findById(id);
      }
      return fallbackUsers.get(id) || null;
    },

    async create(data: { name: string; email: string; password: string }): Promise<IUser> {
      if (db.isNativeConnected()) {
        return UserModel.create(data);
      }
      const doc = new UserModel({
        name: data.name,
        email: data.email.toLowerCase().trim(),
        password: data.password,
        created_at: new Date(),
      });
      const err = doc.validateSync();
      if (err) throw err;
      fallbackUsers.set(doc._id.toString(), doc);
      return doc;
    },
  },

  videos: {
    async findByUserId(userId: string): Promise<IVideo[]> {
      if (db.isNativeConnected()) {
        return VideoModel.find({ user_id: userId }).sort({ created_at: -1 });
      }
      return Array.from(fallbackVideos.values())
        .filter((v) => v.user_id === userId)
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    },

    async findById(id: string): Promise<IVideo | null> {
      if (db.isNativeConnected()) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        return VideoModel.findById(id);
      }
      return fallbackVideos.get(id) || null;
    },

    async create(data: {
      project_name: string;
      youtube_video_id: string;
      source_type: 'youtube' | 'google_drive';
      user_id: string;
      owner_name: string;
    }): Promise<IVideo> {
      if (db.isNativeConnected()) {
        return VideoModel.create(data);
      }
      const doc = new VideoModel({
        ...data,
        created_at: new Date(),
      });
      const err = doc.validateSync();
      if (err) throw err;
      fallbackVideos.set(doc._id.toString(), doc);
      return doc;
    },

    async updateById(
      id: string,
      data: { project_name?: string; youtube_video_id?: string; source_type?: 'youtube' | 'google_drive' }
    ): Promise<IVideo | null> {
      if (db.isNativeConnected()) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        return VideoModel.findByIdAndUpdate(id, { $set: data }, { new: true });
      }
      const video = fallbackVideos.get(id);
      if (!video) return null;
      if (data.project_name !== undefined) video.project_name = data.project_name;
      if (data.youtube_video_id !== undefined) video.youtube_video_id = data.youtube_video_id;
      if (data.source_type !== undefined) video.source_type = data.source_type;
      return video;
    },

    async deleteById(id: string): Promise<void> {
      if (db.isNativeConnected()) {
        await VideoModel.findByIdAndDelete(id);
        return;
      }
      fallbackVideos.delete(id);
    },
  },

  comments: {
    async findByVideoId(videoId: string): Promise<IComment[]> {
      if (db.isNativeConnected()) {
        return CommentModel.find({ video_id: videoId }).sort({
          timestamp_seconds: 1,
          created_at: 1,
        });
      }
      return Array.from(fallbackComments.values())
        .filter((c) => c.video_id === videoId)
        .sort(
          (a, b) =>
            a.timestamp_seconds - b.timestamp_seconds ||
            a.created_at.getTime() - b.created_at.getTime()
        );
    },

    async findById(id: string): Promise<IComment | null> {
      if (db.isNativeConnected()) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        return CommentModel.findById(id);
      }
      return fallbackComments.get(id) || null;
    },

    async create(data: {
      video_id: string;
      user_id: string;
      author_name: string;
      content: string;
      timestamp_seconds: number;
      is_resolved?: boolean;
    }): Promise<IComment> {
      if (db.isNativeConnected()) {
        return CommentModel.create({
          ...data,
          is_resolved: data.is_resolved ?? false,
        });
      }
      const doc = new CommentModel({
        ...data,
        is_resolved: data.is_resolved ?? false,
        created_at: new Date(),
      });
      const err = doc.validateSync();
      if (err) throw err;
      fallbackComments.set(doc._id.toString(), doc);
      return doc;
    },

    async updateContent(id: string, content: string): Promise<IComment | null> {
      if (db.isNativeConnected()) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        return CommentModel.findByIdAndUpdate(id, { $set: { content } }, { new: true });
      }
      const comment = fallbackComments.get(id);
      if (!comment) return null;
      comment.content = content;
      return comment;
    },

    async toggleResolve(id: string): Promise<IComment | null> {
      if (db.isNativeConnected()) {
        const comment = await CommentModel.findById(id);
        if (!comment) return null;
        comment.is_resolved = !comment.is_resolved;
        await comment.save();
        return comment;
      }
      const comment = fallbackComments.get(id);
      if (!comment) return null;
      comment.is_resolved = !comment.is_resolved;
      return comment;
    },

    async deleteById(id: string): Promise<void> {
      if (db.isNativeConnected()) {
        await CommentModel.findByIdAndDelete(id);
        return;
      }
      fallbackComments.delete(id);
    },

    async deleteManyByVideoId(videoId: string): Promise<void> {
      if (db.isNativeConnected()) {
        await CommentModel.deleteMany({ video_id: videoId });
        return;
      }
      for (const [key, comment] of fallbackComments.entries()) {
        if (comment.video_id === videoId) {
          fallbackComments.delete(key);
        }
      }
    },
  },
};

async function seedInitialWorkspace(): Promise<void> {
  try {
    const existingDemo = await db.users.findOneByEmail('demo@scrubmark.io');
    if (existingDemo) return;

    const hashedPassword = await bcrypt.hash('demo1234', 10);
    const demoUser = await db.users.create({
      name: 'Risdon — Lead Editor',
      email: 'demo@scrubmark.io',
      password: hashedPassword,
    });

    const userId = demoUser._id.toString();

    const cutOne = await db.videos.create({
      project_name: 'Blender Open Movie — Spring Cut v3 (Color Pass)',
      youtube_video_id: 'WhWc3b3KhnY',
      source_type: 'youtube',
      user_id: userId,
      owner_name: demoUser.name,
    });

    const cutTwo = await db.videos.create({
      project_name: 'Charge — Cyberpunk Short Film Rough Assembly',
      youtube_video_id: 'UXqq0ZvbOnk',
      source_type: 'youtube',
      user_id: userId,
      owner_name: demoUser.name,
    });

    const cutOneId = cutOne._id.toString();
    const cutTwoId = cutTwo._id.toString();

    await db.comments.create({
      video_id: cutOneId,
      user_id: 'client_sarah',
      author_name: 'Sarah Jenkins (Creative Director)',
      content: 'Love the atmospheric fog opening here. Can we bring up the shadow detail on the rocks by ~10%?',
      timestamp_seconds: 14,
      is_resolved: false,
    });

    await db.comments.create({
      video_id: cutOneId,
      user_id: 'client_marcus',
      author_name: 'Marcus Vance (Sound Lead)',
      content: 'Foley sync on the staff footsteps feels 3 frames early right at this cut.',
      timestamp_seconds: 48,
      is_resolved: false,
    });

    await db.comments.create({
      video_id: cutOneId,
      user_id: userId,
      author_name: demoUser.name,
      content: 'Title card kerning and fade duration updated per v2 client notes.',
      timestamp_seconds: 8,
      is_resolved: true,
    });

    await db.comments.create({
      video_id: cutTwoId,
      user_id: 'client_elena',
      author_name: 'Elena Rostova (Producer)',
      content: 'Check highlight roll-off on the neon signage in this wide shot before final LUT export.',
      timestamp_seconds: 27,
      is_resolved: false,
    });
  } catch {
    console.log('Workspace seed completed or skipped.');
  }
}
