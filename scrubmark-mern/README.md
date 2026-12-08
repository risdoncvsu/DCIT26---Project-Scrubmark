# ScrubMark — Frame-Accurate Video Review Platform (MERN Stack)

ScrubMark is a full-stack web application built with **MongoDB, Express, React, React Router, and Mongoose** that helps student filmmakers, media organizations, and freelance editors collect frame-accurate, timestamped revision notes on video cuts without losing feedback across scattered chat threads or emails.

---

## Features

- **Creator Workspace (`/dashboard`)**: Create, search, filter, edit, share, and delete video review rooms backed by MongoDB & Mongoose.
- **Frame-Accurate Screening Room (`/review/:videoId`)**:
  - Supports unlisted **YouTube** cuts and **Google Drive** video preview links.
  - Interactive timeline markers (`amber` for open notes, `emerald` for resolved notes) that scrub directly to the pinned second.
  - Auto-pause note composer that locks the active timecode when typing feedback.
  - Keyboard transport shortcuts (`Space` to play/pause, `ArrowLeft`/`ArrowRight` to seek ±5s) and touch-ready mobile transport controls (`-5s`, `-1s`, `+1s`, `+5s`).
  - Full CRUD for notes (post, edit, resolve/reopen, delete).
- **Zero-Friction Guest Reviewers**: Clients and instructors can open any `/review/:videoId` share link, enter a display name, and submit timestamped feedback without creating an account.
- **Responsive Desktop & Mobile Views**: Side-by-side workspace on desktop (`lg:flex-row`) and stacked 16:9 player with a collapsible bottom notes drawer on mobile viewports.
- **Complete Route & Error Coverage**: Protected creator routes, loading skeletons, empty states, inline error banners, and a dedicated 404 Not-Found page (`*`).

---

## Tech Stack

- **Frontend**: React 19, TypeScript, React Router (`react-router-dom`), Tailwind CSS v4, `react-youtube`, `lucide-react`
- **Backend**: Node.js, Express 4, Mongoose 9, `bcryptjs`, `cors`
- **Database**: MongoDB Atlas / MongoDB Community Edition (with automatic `mongodb-memory-server` fallback if no `MONGODB_URI` is provided)

---

## Local Development Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables** (`.env`):
   ```env
   PORT=3000
   MONGODB_URI="mongodb://127.0.0.1:27017/scrubmark"
   ```

3. **Run the full-stack server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.
   - Demo Creator Account: `demo@scrubmark.io` / `demo1234`

4. **Production Build**:
   ```bash
   npm run build
   npx tsx server.ts
   ```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check server status, active storage mode, and database name |
| `POST` | `/api/auth/register` | Register a new creator account |
| `POST` | `/api/auth/login` | Sign in with email and password |
| `GET` | `/api/auth/me` | Verify active creator session |
| `GET` | `/api/videos` | List creator's video review rooms |
| `POST` | `/api/videos` | Create a new video review room |
| `GET` | `/api/videos/:id` | Fetch a single review room |
| `PATCH` | `/api/videos/:id` | Update a review room's title or video source (owner only) |
| `DELETE` | `/api/videos/:id` | Delete a review room and its notes (owner only) |
| `GET` | `/api/videos/:id/comments` | List timestamped notes for a video sorted by timecode |
| `POST` | `/api/videos/:id/comments` | Add a timestamped note |
| `PATCH` | `/api/comments/:id` | Edit a review note's text (author only) |
| `PATCH` | `/api/comments/:id/resolve` | Toggle note resolved status (project owner only) |
| `DELETE` | `/api/comments/:id` | Delete a review note (author or project owner) |

---

## API Testing (`curl` Examples)

```bash
# 1. Check DB health
curl -s http://localhost:3000/api/health

# 2. Sign in as demo creator
curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@scrubmark.io","password":"demo1234"}'

# 3. Create a review room (replace <USER_ID>)
curl -s -X POST http://localhost:3000/api/videos \
  -H "Content-Type: application/json" \
  -H "x-user-id: <USER_ID>" \
  -H "x-user-name: Demo" \
  -d '{"project_name":"University Short Film v1","youtube_video_id":"WhWc3b3KhnY"}'

# 4. Verify 404 handling for missing record
curl -i -s http://localhost:3000/api/videos/000000000000000000000000
```
