# ScrubMark MERN Stack — Complete Execution Guide & Source Blueprint

This standalone guide provides the step-by-step execution instructions, architecture, Mongoose schemas, Express REST API server, and mobile-ready React + React Router components to build **ScrubMark** on the **MERN Stack (MongoDB, Express, React, React Router, Mongoose)**.

All temporary research demo and raffle features have been removed, leaving a focused, mobile-ready video review application with a responsive stacked player and bottom notes drawer on mobile viewports.

---

## Step 1: Project Initialization & Dependencies

Run the following commands in a new project folder to scaffold the full-stack Vite + React + TypeScript + Express + Mongoose workspace:

```bash
# 1. Create a new Vite React + TypeScript project
npm create vite@latest scrubmark-mern -- --template react-ts
cd scrubmark-mern

# 2. Install Frontend Dependencies (React Router, YouTube Player, Icons, Tailwind)
npm install react-router-dom react-youtube lucide-react clsx tailwindcss @tailwindcss/vite

# 3. Install Backend Dependencies (Express, Mongoose, In-Memory Fallback, Auth)
npm install express mongoose mongodb-memory-server bcryptjs cors dotenv

# 4. Install TypeScript & Dev Server Tooling
npm install -D tsx @types/express @types/bcryptjs @types/cors @types/node
```

### Environment Variables (`.env.example`)

Create a `.env` file in the root of your new project:

```env
PORT=3000
# Primary MongoDB Atlas or local MongoDB URI.
# If left empty or unreachable in local dev, the app automatically falls back to mongodb-memory-server.
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/scrubmark?retryWrites=true&w=majority
```

---

## Step 2: Recommended Project Structure

```text
scrubmark-mern/
├── .env
├── package.json
├── vite.config.ts
├── server.ts                  # Express + Mongoose API & Vite middleware entry
├── server/
│   ├── db.ts                  # MongoDB Atlas connection + automatic in-memory fallback
│   └── models/
│       ├── User.ts            # Mongoose User schema
│       ├── Video.ts           # Mongoose Video schema
│       └── Comment.ts         # Mongoose Comment schema
└── src/
    ├── main.tsx               # React entry point with BrowserRouter
    ├── App.tsx                # React Router routes (/login, /register, /dashboard, /review/:videoId)
    ├── types.ts               # Shared TypeScript interfaces
    ├── utils.ts               # Timecode formatting & YouTube/Google Drive URL parser
    └── pages/
        ├── AuthPage.tsx       # Creator Login/Register + Guest Reviewer prompt
        ├── DashboardPage.tsx  # Responsive Creator Project Grid & Add Video modal
        └── VideoReviewPage.tsx# Desktop split view + Mobile stacked player & bottom notes drawer
```

---

## Step 3: MongoDB & Mongoose Persistence Layer

### 3.1 Database Connection with Automatic In-Memory Fallback (`server/db.ts`)

```typescript
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();

  if (uri) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log('Connected to MongoDB Atlas / External MongoDB instance.');
      return;
    } catch (err) {
      console.warn('Could not connect to MONGODB_URI, starting automatic in-memory MongoDB fallback...', err);
    }
  }

  // Automatic fallback to in-memory MongoDB server for zero-config local development
  memoryServer = await MongoMemoryServer.create();
  const memoryUri = memoryServer.getUri();
  await mongoose.connect(memoryUri);
  console.log('Connected to In-Memory MongoDB Server (fallback active).');
}
```

### 3.2 Mongoose User Model (`server/models/User.ts`)

```typescript
import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  created_at: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true },
    created_at: { type: Date, default: Date.now },
  },
  {
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
      },
    },
  }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
```

### 3.3 Mongoose Video Model (`server/models/Video.ts`)

```typescript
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
    source_type: { type: String, enum: ['youtube', 'google_drive'], default: 'youtube' },
    user_id: { type: String, required: true, index: true },
    owner_name: { type: String, required: true, trim: true },
    created_at: { type: Date, default: Date.now },
  },
  {
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

export const VideoModel = mongoose.models.Video || mongoose.model<IVideo>('Video', VideoSchema);
```

### 3.4 Mongoose Comment Model (`server/models/Comment.ts`)

```typescript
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
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

// Compound index to return review notes sorted along the video timeline
CommentSchema.index({ video_id: 1, timestamp_seconds: 1, created_at: 1 });

export const CommentModel = mongoose.models.Comment || mongoose.model<IComment>('Comment', CommentSchema);
```

---

## Step 4: Express + Mongoose Backend Server (`server.ts`)

```typescript
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { connectDatabase } from './server/db';
import { UserModel } from './server/models/User';
import { VideoModel } from './server/models/Video';
import { CommentModel } from './server/models/Comment';

dotenv.config();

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

  // Identity Middleware (Supports Creator IDs and Guest Reviewer Headers)
  app.use((req, _res, next) => {
    const uid = req.headers['x-user-id'];
    const uname = req.headers['x-user-name'];
    if (typeof uid === 'string' && uid.trim()) req.userId = uid.trim();
    if (typeof uname === 'string' && uname.trim()) req.userName = uname.trim();
    next();
  });

  // POST /api/auth/register
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      const normalizedEmail = String(email).toLowerCase().trim();
      const existing = await UserModel.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await UserModel.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
      });
      res.status(201).json(user.toJSON());
    } catch (err) {
      res.status(500).json({ error: 'Failed to register user' });
    }
  });

  // POST /api/auth/login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }
      const user = await UserModel.findOne({ email: String(email).toLowerCase().trim() });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      res.json(user.toJSON());
    } catch (err) {
      res.status(500).json({ error: 'Failed to sign in' });
    }
  });

  // GET /api/auth/me
  app.get('/api/auth/me', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Not authenticated' });
    try {
      const user = await UserModel.findById(req.userId);
      if (!user) return res.status(401).json({ error: 'User not found' });
      res.json(user.toJSON());
    } catch {
      res.status(401).json({ error: 'Invalid session' });
    }
  });

  // GET /api/videos - List creator's video projects
  app.get('/api/videos', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    const videos = await VideoModel.find({ user_id: req.userId }).sort({ created_at: -1 });
    res.json(videos.map((v) => v.toJSON()));
  });

  // POST /api/videos - Create a new video review room
  app.post('/api/videos', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    const { project_name, youtube_video_id, source_type } = req.body;
    if (!project_name || !youtube_video_id) {
      return res.status(400).json({ error: 'Project name and video ID are required' });
    }
    const resolvedSourceType =
      source_type || (String(youtube_video_id).length > 20 ? 'google_drive' : 'youtube');

    const video = await VideoModel.create({
      project_name: String(project_name).trim(),
      youtube_video_id: String(youtube_video_id).trim(),
      source_type: resolvedSourceType,
      user_id: req.userId,
      owner_name: req.userName || 'Creator',
    });
    res.status(201).json(video.toJSON());
  });

  // GET /api/videos/:id - Fetch single video project
  app.get('/api/videos/:id', async (req, res) => {
    try {
      const video = await VideoModel.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video review room not found' });
      res.json(video.toJSON());
    } catch {
      res.status(404).json({ error: 'Video review room not found' });
    }
  });

  // DELETE /api/videos/:id - Delete video project & associated comments (Owner only)
  app.delete('/api/videos/:id', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const video = await VideoModel.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video not found' });
      if (video.user_id !== req.userId) {
        return res.status(403).json({ error: 'Only the project owner can delete this video' });
      }
      await CommentModel.deleteMany({ video_id: video.id });
      await video.deleteOne();
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete project' });
    }
  });

  // GET /api/videos/:id/comments - List timestamped comments for a video
  app.get('/api/videos/:id/comments', async (req, res) => {
    const comments = await CommentModel.find({ video_id: req.params.id }).sort({
      timestamp_seconds: 1,
      created_at: 1,
    });
    res.json(comments.map((c) => c.toJSON()));
  });

  // POST /api/videos/:id/comments - Add a timestamped note (Creator or Guest Reviewer)
  app.post('/api/videos/:id/comments', async (req, res) => {
    try {
      const { content, timestamp_seconds } = req.body;
      if (!content || !String(content).trim()) {
        return res.status(400).json({ error: 'Comment content is required' });
      }
      const video = await VideoModel.findById(req.params.id);
      if (!video) return res.status(404).json({ error: 'Video not found' });

      const comment = await CommentModel.create({
        video_id: req.params.id,
        user_id: req.userId || `client_${Date.now()}`,
        author_name: req.userName || 'Client Reviewer',
        content: String(content).trim(),
        timestamp_seconds: Number(timestamp_seconds) || 0,
        is_resolved: false,
      });
      res.status(201).json(comment.toJSON());
    } catch {
      res.status(500).json({ error: 'Failed to post review note' });
    }
  });

  // PATCH /api/comments/:id/resolve - Toggle comment resolution (Owner only)
  app.patch('/api/comments/:id/resolve', async (req, res) => {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const comment = await CommentModel.findById(req.params.id);
      if (!comment) return res.status(404).json({ error: 'Comment not found' });

      const video = await VideoModel.findById(comment.video_id);
      if (!video || video.user_id !== req.userId) {
        return res.status(403).json({ error: 'Only the project owner can resolve review notes' });
      }

      comment.is_resolved = !comment.is_resolved;
      await comment.save();
      res.json(comment.toJSON());
    } catch {
      res.status(500).json({ error: 'Failed to update note status' });
    }
  });

  // Mount Vite in development or static dist in production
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
```

---

## Step 5: React Router & Mobile-Ready Frontend Architecture

### 5.1 Declarative Routing Setup (`src/App.tsx`)

Uses `react-router-dom` with dedicated routes for `/login`, `/register`, `/dashboard`, and `/review/:videoId` (plus automatic redirect for legacy `/?v=:videoId` links).

```tsx
import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import type { User } from './types';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { VideoReviewPage } from './pages/VideoReviewPage';

function RootRedirect({ user }: { user: User | null }) {
  const [searchParams] = useSearchParams();
  const legacyVideoId = searchParams.get('v');
  if (legacyVideoId) {
    return <Navigate to={`/review/${legacyVideoId}`} replace />;
  }
  return <Navigate to={user && !user.id.startsWith('client_') ? '/dashboard' : '/login'} replace />;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('scrubmark_user');
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const handleLogin = (newUser: User) => {
    setUser(newUser);
    localStorage.setItem('scrubmark_user', JSON.stringify(newUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('scrubmark_user');
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect user={user} />} />
        <Route path="/login" element={<AuthPage mode="login" user={user} onLogin={handleLogin} />} />
        <Route path="/register" element={<AuthPage mode="register" user={user} onLogin={handleLogin} />} />
        <Route
          path="/dashboard"
          element={
            user && !user.id.startsWith('client_') ? (
              <DashboardPage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/review/:videoId"
          element={<VideoReviewPage user={user} onLogin={handleLogin} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
```

### 5.2 Mobile-Ready Video Review Room with Stacked Player & Bottom Notes Drawer (`src/pages/VideoReviewPage.tsx`)

On mobile screens (`< 1024px`), the 16:9 video player and touch-friendly transport bar (`44x44px` hit targets) stay pinned at the top of the screen while timestamped notes and the comment composer live inside an interactive bottom drawer:

```tsx
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import YouTube, { YouTubeProps } from 'react-youtube';
import {
  ArrowLeft,
  MessageSquare,
  CheckCircle2,
  Play,
  Pause,
  Share2,
  Copy,
  Check,
  RotateCcw,
  RotateCw,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import clsx from 'clsx';
import type { User, Video, Comment } from '../types';
import { formatTime } from '../utils';

interface VideoReviewPageProps {
  user: User | null;
  onLogin: (user: User) => void;
}

export function VideoReviewPage({ user, onLogin }: VideoReviewPageProps) {
  const { videoId } = useParams<{ videoId: string }>();
  const navigate = useNavigate();

  const [video, setVideo] = useState<Video | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [currentTimestamp, setCurrentTimestamp] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState('');

  // Mobile Bottom Drawer State ('expanded' | 'collapsed')
  const [isDrawerExpanded, setIsDrawerExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'resolved'>('active');

  const playerRef = useRef<any>(null);

  useEffect(() => {
    if (!videoId) return;
    const loadRoom = async () => {
      try {
        const [vidRes, comRes] = await Promise.all([
          fetch(`/api/videos/${encodeURIComponent(videoId)}`),
          fetch(`/api/videos/${encodeURIComponent(videoId)}/comments`),
        ]);
        if (!vidRes.ok) {
          setLoadError('Video review room not found.');
          return;
        }
        setVideo(await vidRes.json());
        if (comRes.ok) setComments(await comRes.json());
      } catch {
        setLoadError('Could not load video review room.');
      }
    };
    loadRoom();
  }, [videoId]);

  // Poll YouTube player timestamp every 150ms
  useEffect(() => {
    const interval = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        setCurrentTimestamp(playerRef.current.getCurrentTime() || 0);
      }
    }, 150);
    return () => clearInterval(interval);
  }, []);

  // Prompt unauthenticated client reviewers for their display name
  if (!user) {
    const handleGuestJoin = (e: React.FormEvent) => {
      e.preventDefault();
      if (!guestNameInput.trim()) return;
      onLogin({
        id: 'client_' + Math.random().toString(36).slice(2, 10),
        name: guestNameInput.trim(),
        email: '',
      });
    };

    return (
      <div className="min-h-[100dvh] bg-neutral-950 text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleGuestJoin}
          className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4"
        >
          <h1 className="text-xl font-bold">Join Video Review</h1>
          <p className="text-xs text-neutral-400">
            Enter your display name to scrub the video cut and leave timestamped feedback notes.
          </p>
          <input
            type="text"
            required
            placeholder="Your Name (e.g. Sarah - Client)"
            value={guestNameInput}
            onChange={(e) => setGuestNameInput(e.target.value)}
            className="w-full h-12 bg-neutral-950 border border-neutral-800 rounded-xl px-4 text-sm text-white outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Enter Review Room
          </button>
        </form>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-[100dvh] bg-neutral-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-sm text-neutral-300">{loadError}</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-medium"
        >
          Return to Workspace
        </button>
      </div>
    );
  }

  if (!video) {
    return <div className="min-h-[100dvh] bg-neutral-950 text-neutral-400 flex items-center justify-center">Loading review room...</div>;
  }

  const isOwner = video.user_id === user.id;
  const isDrive = video.source_type === 'google_drive' || video.youtube_video_id.length > 20;
  const activeNotes = comments.filter((c) => !c.is_resolved);
  const resolvedNotes = comments.filter((c) => c.is_resolved);
  const displayedNotes = activeTab === 'active' ? activeNotes : resolvedNotes;

  const togglePlayPause = () => {
    if (!playerRef.current) return;
    const state = playerRef.current.getPlayerState?.();
    if (state === 1) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
    } else {
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  };

  const seekRelative = (delta: number) => {
    if (!playerRef.current?.getCurrentTime) return;
    const next = Math.max(0, (playerRef.current.getCurrentTime() || 0) + delta);
    playerRef.current.seekTo(next, true);
    setCurrentTimestamp(next);
  };

  const jumpToTime = (seconds: number) => {
    setCurrentTimestamp(seconds);
    if (playerRef.current?.seekTo) {
      playerRef.current.seekTo(seconds, true);
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  };

  const handleCommentFocus = () => {
    if (playerRef.current?.pauseVideo) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
      setCurrentTimestamp(playerRef.current.getCurrentTime() || currentTimestamp);
    }
    setIsDrawerExpanded(true);
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !videoId) return;

    const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': user.id,
        'x-user-name': user.name,
      },
      body: JSON.stringify({
        content: newComment.trim(),
        timestamp_seconds: currentTimestamp,
      }),
    });

    if (res.ok) {
      const added = await res.json();
      setComments((prev) =>
        [...prev, added].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds)
      );
      setNewComment('');
      setActiveTab('active');
    }
  };

  const resolveComment = async (commentId: string) => {
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}/resolve`, {
      method: 'PATCH',
      headers: {
        'x-user-id': user.id,
        'x-user-name': user.name,
      },
    });
    if (res.ok) {
      const updated = await res.json();
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
    }
  };

  const copyShareLink = () => {
    const shareUrl = `${window.location.origin}/review/${video.id}`;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-neutral-950 text-white overflow-hidden">
      {/* Compact Sticky Top Bar */}
      <header className="h-13 border-b border-neutral-800 px-3 sm:px-5 flex items-center justify-between shrink-0 bg-neutral-950 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          {!user.id.startsWith('client_') && (
            <button
              onClick={() => navigate('/dashboard')}
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-neutral-400 hover:text-white rounded-lg"
              title="Back to Dashboard"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <span className="font-bold text-sm tracking-tight text-purple-400 shrink-0">ScrubMark</span>
          <span className="text-neutral-700">·</span>
          <h1 className="font-semibold text-sm sm:text-base text-neutral-100 truncate">
            {video.project_name}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={copyShareLink}
            className="min-h-[38px] px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
            <span>{copied ? 'Link Copied' : 'Share'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace (Desktop Side-by-Side / Mobile Stacked Player + Bottom Drawer) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative overflow-hidden">
        {/* Top / Left: 16:9 Media Stage + Touch Transport Bar */}
        <div className="w-full lg:flex-1 flex flex-col bg-black shrink-0 lg:shrink">
          <div className="w-full aspect-video lg:aspect-auto lg:flex-1 relative bg-black">
            {isDrive ? (
              <iframe
                src={`https://drive.google.com/file/d/${video.youtube_video_id}/preview`}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen"
              />
            ) : (
              <YouTube
                videoId={video.youtube_video_id}
                className="w-full h-full"
                iframeClassName="w-full h-full"
                opts={{
                  width: '100%',
                  height: '100%',
                  playerVars: { autoplay: 0, controls: 1, rel: 0, modestbranding: 1, playsinline: 1 },
                }}
                onReady={(e: YouTubeProps['onReady']) => {
                  playerRef.current = e.target;
                }}
                onStateChange={(e: YouTubeProps['onStateChange']) => {
                  setIsPlaying(e.data === 1);
                }}
              />
            )}
          </div>

          {/* Mobile & Desktop Touch-Ready Transport Bar (44px+ touch hitboxes) */}
          <div className="h-13 bg-neutral-950 border-t border-neutral-800 px-3 sm:px-5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlayPause}
                className="min-h-[44px] px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => seekRelative(-5)}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-mono tabular-nums text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>-5s</span>
              </button>
              <button
                type="button"
                onClick={() => seekRelative(5)}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-mono tabular-nums text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCw size={13} />
                <span>+5s</span>
              </button>
            </div>

            <div className="font-mono tabular-nums text-xs text-purple-300">
              Timecode · {formatTime(currentTimestamp)}
            </div>
          </div>
        </div>

        {/* Bottom Drawer (Mobile) / Right Sidebar (Desktop) for Review Notes */}
        <aside
          className={clsx(
            'w-full lg:w-96 bg-neutral-900 border-t lg:border-t-0 lg:border-l border-neutral-800 flex flex-col transition-all duration-200',
            isDrawerExpanded ? 'flex-1 min-h-0' : 'h-14 lg:h-full lg:flex-1'
          )}
        >
          {/* Drawer Grab Handle & Header */}
          <div className="px-4 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setIsDrawerExpanded((prev) => !prev)}
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white lg:cursor-default"
            >
              <MessageSquare size={15} className="text-purple-400" />
              <span>Review Notes</span>
              <span className="text-neutral-500 font-mono tabular-nums">
                · {activeNotes.length} active
              </span>
              <span className="lg:hidden ml-1 text-neutral-400">
                {isDrawerExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </span>
            </button>

            {/* Interactive Segmented Filter Control */}
            <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-lg border border-neutral-800">
              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className={clsx(
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer',
                  activeTab === 'active'
                    ? 'bg-purple-600 text-white'
                    : 'text-neutral-400 hover:text-white'
                )}
              >
                Active ({activeNotes.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('resolved')}
                className={clsx(
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer',
                  activeTab === 'resolved'
                    ? 'bg-purple-600 text-white'
                    : 'text-neutral-400 hover:text-white'
                )}
              >
                Resolved ({resolvedNotes.length})
              </button>
            </div>
          </div>

          {/* Scrollable Notes List */}
          {isDrawerExpanded && (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 min-h-0">
              {displayedNotes.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-8">
                  {activeTab === 'active'
                    ? 'No active review notes yet. Pause the video at any frame to leave feedback.'
                    : 'No resolved notes yet.'}
                </p>
              ) : (
                displayedNotes.map((note) => (
                  <div
                    key={note.id}
                    onClick={() => jumpToTime(note.timestamp_seconds)}
                    className="p-3 rounded-xl bg-neutral-950/70 hover:bg-neutral-950 border border-neutral-800 hover:border-purple-500/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums font-semibold text-purple-300">
                          {formatTime(note.timestamp_seconds)}
                        </span>
                        <span className="text-neutral-600">·</span>
                        <span className="font-medium text-neutral-300">{note.author_name}</span>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            resolveComment(note.id);
                          }}
                          className="min-h-[36px] min-w-[36px] -m-1.5 flex items-center justify-center text-neutral-500 hover:text-emerald-400 transition-colors cursor-pointer"
                          title={note.is_resolved ? 'Reopen note' : 'Mark resolved'}
                        >
                          <CheckCircle2 size={16} />
                        </button>
                      )}
                    </div>
                    <p
                      className={clsx(
                        'text-xs sm:text-sm leading-relaxed',
                        note.is_resolved ? 'line-through text-neutral-500' : 'text-neutral-200'
                      )}
                    >
                      {note.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Bottom-Anchored Comment Composer */}
          <form
            onSubmit={submitComment}
            className="p-3 border-t border-neutral-800 bg-neutral-950 shrink-0 space-y-2"
          >
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>
                Note at{' '}
                <strong className="font-mono tabular-nums text-purple-300">
                  {formatTime(currentTimestamp)}
                </strong>
              </span>
              <span>Posting as {user.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newComment}
                onFocus={handleCommentFocus}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a frame-accurate review note..."
                className="flex-1 h-11 bg-neutral-900 border border-neutral-800 focus:border-purple-500 rounded-xl px-3.5 text-xs sm:text-sm text-white outline-none"
              />
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Post Note
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
```
