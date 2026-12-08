import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, db } from './server/db.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userName?: string;
    }
  }
}

async function startServer() {
  await connectDatabase();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.use((req, _res, next) => {
    const uid = req.headers['x-user-id'];
    const uname = req.headers['x-user-name'];
    if (typeof uid === 'string' && uid.trim()) req.userId = uid.trim();
    if (typeof uname === 'string' && uname.trim()) {
      try {
        req.userName = decodeURIComponent(uname.trim());
      } catch {
        req.userName = uname.trim();
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: db.getStorageMode(),
      database: db.getDatabaseName(),
    });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      const normalizedEmail = String(email).toLowerCase().trim();
      const existing = await db.users.findOneByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      const hashedPassword = await bcrypt.hash(String(password), 10);
      const user = await db.users.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
      });
      res.status(201).json(user.toJSON());
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Failed to register user' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }
      const user = await db.users.findOneByEmail(String(email).toLowerCase().trim());
      if (!user || !(await bcrypt.compare(String(password), user.password))) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      res.json(user.toJSON());
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Failed to sign in' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
      const user = await db.users.findById(req.userId);
      if (!user) return res.status(401).json({ error: 'User not found' });
      res.json(user.toJSON());
    } catch {
      res.status(401).json({ error: 'Invalid session' });
    }
  });

  app.get('/api/videos', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const videos = await db.videos.findByUserId(req.userId);
      const enriched = await Promise.all(
        videos.map(async (v) => {
          const json = v.toJSON();
          const comments = await db.comments.findByVideoId(json.id);
          const activeCount = comments.filter((c) => !c.is_resolved).length;
          const resolvedCount = comments.filter((c) => c.is_resolved).length;
          return {
            ...json,
            active_notes_count: activeCount,
            resolved_notes_count: resolvedCount,
            total_notes_count: comments.length,
          };
        })
      );
      res.json(enriched);
    } catch {
      res.status(500).json({ error: 'Failed to load video projects' });
    }
  });

  app.post('/api/videos', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const { project_name, youtube_video_id, source_type } = req.body;
      if (!project_name || !youtube_video_id) {
        return res.status(400).json({ error: 'Project name and video ID are required' });
      }
      const resolvedSourceType: 'youtube' | 'google_drive' =
        source_type === 'google_drive' || String(youtube_video_id).length > 20
          ? 'google_drive'
          : 'youtube';

      const video = await db.videos.create({
        project_name: String(project_name).trim(),
        youtube_video_id: String(youtube_video_id).trim(),
        source_type: resolvedSourceType,
        user_id: req.userId,
        owner_name: req.userName || 'Creator',
      });
      res.status(201).json({
        ...video.toJSON(),
        active_notes_count: 0,
        resolved_notes_count: 0,
        total_notes_count: 0,
      });
    } catch {
      res.status(500).json({ error: 'Failed to create video project' });
    }
  });

  app.get('/api/videos/:id', async (req, res) => {
    try {
      const video = await db.videos.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video review room not found' });
      res.json(video.toJSON());
    } catch {
      res.status(404).json({ error: 'Video review room not found' });
    }
  });

  app.patch('/api/videos/:id', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const video = await db.videos.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video not found' });
      if (video.user_id !== req.userId) {
        return res.status(403).json({ error: 'Only the project owner can update this video' });
      }
      const { project_name, youtube_video_id, source_type } = req.body;
      const updates: {
        project_name?: string;
        youtube_video_id?: string;
        source_type?: 'youtube' | 'google_drive';
      } = {};
      if (typeof project_name === 'string' && project_name.trim()) {
        updates.project_name = project_name.trim();
      }
      if (typeof youtube_video_id === 'string' && youtube_video_id.trim()) {
        updates.youtube_video_id = youtube_video_id.trim();
        updates.source_type =
          source_type === 'google_drive' || updates.youtube_video_id.length > 20
            ? 'google_drive'
            : 'youtube';
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid update fields provided' });
      }
      const updated = await db.videos.updateById(req.params.id, updates);
      if (!updated) return res.status(404).json({ error: 'Video not found' });
      const comments = await db.comments.findByVideoId(req.params.id);
      res.json({
        ...updated.toJSON(),
        active_notes_count: comments.filter((c) => !c.is_resolved).length,
        resolved_notes_count: comments.filter((c) => c.is_resolved).length,
        total_notes_count: comments.length,
      });
    } catch {
      res.status(500).json({ error: 'Failed to update video project' });
    }
  });

  app.delete('/api/videos/:id', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const video = await db.videos.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video not found' });
      if (video.user_id !== req.userId) {
        return res.status(403).json({ error: 'Only the project owner can delete this video' });
      }
      await db.comments.deleteManyByVideoId(req.params.id);
      await db.videos.deleteById(req.params.id);
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete project' });
    }
  });

  app.get('/api/videos/:id/comments', async (req, res) => {
    try {
      const comments = await db.comments.findByVideoId(req.params.id);
      res.json(comments.map((c) => c.toJSON()));
    } catch {
      res.status(500).json({ error: 'Failed to fetch comments' });
    }
  });

  app.post('/api/videos/:id/comments', async (req, res) => {
    try {
      const { content, timestamp_seconds } = req.body;
      if (!content || !String(content).trim()) {
        return res.status(400).json({ error: 'Comment content is required' });
      }
      const video = await db.videos.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video not found' });

      const comment = await db.comments.create({
        video_id: req.params.id,
        user_id: req.userId || `client_${Date.now()}`,
        author_name: req.userName || 'Client Reviewer',
        content: String(content).trim(),
        timestamp_seconds: Math.max(0, Number(timestamp_seconds) || 0),
        is_resolved: false,
      });
      res.status(201).json(comment.toJSON());
    } catch {
      res.status(500).json({ error: 'Failed to post review note' });
    }
  });

  app.patch('/api/comments/:id', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const comment = await db.comments.findById(req.params.id);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });
      if (comment.user_id !== req.userId) {
        return res.status(403).json({ error: 'Only the note author can edit this note' });
      }
      const { content } = req.body;
      if (!content || !String(content).trim()) {
        return res.status(400).json({ error: 'Comment content is required' });
      }
      const updated = await db.comments.updateContent(req.params.id, String(content).trim());
      if (!updated) return res.status(404).json({ error: 'Comment not found' });
      res.json(updated.toJSON());
    } catch {
      res.status(500).json({ error: 'Failed to update review note' });
    }
  });

  app.patch('/api/comments/:id/resolve', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const comment = await db.comments.findById(req.params.id);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });

      const video = await db.videos.findById(comment.video_id);
      if (!video || video.user_id !== req.userId) {
        return res
          .status(403)
          .json({ error: 'Only the project owner can resolve review notes' });
      }

      const updated = await db.comments.toggleResolve(req.params.id);
      if (!updated) return res.status(404).json({ error: 'Comment not found' });
      res.json(updated.toJSON());
    } catch {
      res.status(500).json({ error: 'Failed to update note status' });
    }
  });

  app.delete('/api/comments/:id', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const comment = await db.comments.findById(req.params.id);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });

      const video = await db.videos.findById(comment.video_id);
      const isVideoOwner = video && video.user_id === req.userId;
      const isCommentAuthor = comment.user_id === req.userId;

      if (!isVideoOwner && !isCommentAuthor) {
        return res.status(403).json({ error: 'Not authorized to delete this note' });
      }

      await db.comments.deleteById(req.params.id);
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete review note' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScrubMark MERN Server listening on http://localhost:${PORT}`);
  });
}

startServer();
