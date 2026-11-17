import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Video as VideoIcon,
  Trash2,
  Share2,
  Check,
  Search,
  ExternalLink,
  X,
  Film,
  LogOut,
} from 'lucide-react';
import clsx from 'clsx';
import type { User, Video } from '../types.ts';
import { extractVideoSource, formatRelativeDate, buildAuthHeaders } from '../utils.ts';

interface DashboardPageProps {
  user: User;
  onLogout: () => void;
}

const SAMPLE_PRESETS = [
  {
    label: 'Blender Open Movie - Spring (YouTube)',
    projectName: 'Spring - Director Cut v4',
    url: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
  },
  {
    label: 'Blender Open Movie - Charge (YouTube)',
    projectName: 'Charge - VFX & Sound Pass',
    url: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
  },
  {
    label: 'Sintel - 4K Remaster Cut (YouTube)',
    projectName: 'Sintel - Final Color Grade',
    url: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
  },
];

export function DashboardPage({ user, onLogout }: DashboardPageProps) {
  const navigate = useNavigate();

  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'youtube' | 'google_drive'>('all');

  // Create Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Copy Link & Delete state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchVideos = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/videos', {
        headers: buildAuthHeaders(user),
      });
      if (!res.ok) {
        throw new Error('Failed to load projects');
      }
      const data = await res.json();
      setVideos(data);
    } catch {
      setError('Could not load your video review rooms.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, [user.id]);

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!projectName.trim()) {
      setFormError('Please enter a project or cut name.');
      return;
    }

    const parsed = extractVideoSource(videoUrlInput);
    if (!parsed) {
      setFormError(
        'Enter a valid YouTube URL (or 11-character video ID) or a Google Drive video share URL.'
      );
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: buildAuthHeaders(user, true),
        body: JSON.stringify({
          project_name: projectName.trim(),
          youtube_video_id: parsed.id,
          source_type: parsed.sourceType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not create review room.');
        setIsCreating(false);
        return;
      }

      setVideos((prev) => [data, ...prev]);
      setProjectName('');
      setVideoUrlInput('');
      setIsModalOpen(false);
    } catch {
      setFormError('Network error while creating review room.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(user),
      });
      if (res.ok) {
        setVideos((prev) => prev.filter((v) => v.id !== videoId));
        setConfirmDeleteId(null);
      }
    } catch {
      // ignore
    }
  };

  const handleCopyShareLink = (e: React.MouseEvent, videoId: string) => {
    e.stopPropagation();
    const url = `${window.location.origin}/review/${videoId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(videoId);
    setTimeout(() => {
      setCopiedId((current) => (current === videoId ? null : current));
    }, 2000);
  };

  const filteredVideos = videos.filter((v) => {
    const matchesSearch =
      !searchQuery.trim() ||
      v.project_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.youtube_video_id.toLowerCase().includes(searchQuery.toLowerCase());
    const resolvedSource =
      v.source_type || (v.youtube_video_id.length > 20 ? 'google_drive' : 'youtube');
    const matchesSource = sourceFilter === 'all' || resolvedSource === sourceFilter;
    return matchesSearch && matchesSource;
  });

  const totalActiveNotes = videos.reduce((acc, v) => acc + (v.active_notes_count || 0), 0);
  const totalResolvedNotes = videos.reduce((acc, v) => acc + (v.resolved_notes_count || 0), 0);

  return (
    <div className="min-h-[100dvh] bg-neutral-950 text-neutral-100 flex flex-col">
      {/* Top Bar Contract: 3 Zones */}
      <header className="h-16 border-b border-neutral-800 px-4 sm:px-8 flex items-center justify-between gap-8 shrink-0 bg-neutral-950">
        <Link
          to="/dashboard"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ScrubMark
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-neutral-400">
          <span className="text-white whitespace-nowrap shrink-0">Review Rooms</span>
          <span className="text-neutral-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            {videos.length} Cuts
          </span>
          <span className="text-neutral-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            {totalActiveNotes} Open Notes
          </span>
          <span className="text-neutral-600" aria-hidden="true">
            ·
          </span>
          <span className="whitespace-nowrap shrink-0">{user.name}</span>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={15} />
            <span>New Video Cut</span>
          </button>
        </div>
      </header>

      {/* Workspace Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Workspace Header & Account Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-800/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
              <span>Creator Studio</span>
              <span aria-hidden="true">·</span>
              <span>{user.email || user.name}</span>
              <span aria-hidden="true">·</span>
              <span>{totalResolvedNotes} Resolved Notes</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Video Review Rooms
            </h1>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end">
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              size={15}
              className="text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search review rooms by title or video ID..."
              className="w-full h-10 bg-neutral-900 border border-neutral-800 focus:border-purple-500 rounded-xl pl-10 pr-3.5 text-xs sm:text-sm text-white outline-none transition-colors"
            />
          </div>

          {/* Interactive Segmented Source Filter */}
          <div className="flex items-center gap-1 p-1 bg-neutral-900 border border-neutral-800 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSourceFilter('all')}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                sourceFilter === 'all'
                  ? 'bg-purple-600 text-white'
                  : 'text-neutral-400 hover:text-white'
              )}
            >
              All Sources ({videos.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('youtube')}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                sourceFilter === 'youtube'
                  ? 'bg-purple-600 text-white'
                  : 'text-neutral-400 hover:text-white'
              )}
            >
              YouTube
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('google_drive')}
              className={clsx(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                sourceFilter === 'google_drive'
                  ? 'bg-purple-600 text-white'
                  : 'text-neutral-400 hover:text-white'
              )}
            >
              Google Drive
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchVideos}
              className="underline font-medium hover:text-white cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading / Empty / Populated Project Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-neutral-800/70" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-neutral-800 rounded w-3/4" />
                  <div className="h-3 bg-neutral-800/70 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-10 text-center max-w-lg mx-auto my-8 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-neutral-800/80 border border-neutral-700 flex items-center justify-center mx-auto text-purple-400">
              <VideoIcon size={20} />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-white">
                {videos.length === 0 ? 'No video review rooms yet' : 'No matching review rooms'}
              </h2>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {videos.length === 0
                  ? 'Create your first screening room using an unlisted YouTube video URL or Google Drive video link to start collecting frame-accurate notes.'
                  : 'Try clearing your search query or switching the source filter.'}
              </p>
            </div>
            {videos.length === 0 && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus size={15} />
                <span>Create First Review Room</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => {
              const isDrive =
                video.source_type === 'google_drive' || video.youtube_video_id.length > 20;
              const activeCount = video.active_notes_count ?? 0;
              const resolvedCount = video.resolved_notes_count ?? 0;

              return (
                <div
                  key={video.id}
                  onClick={() => navigate(`/review/${video.id}`)}
                  className="group bg-neutral-900 border border-neutral-800 hover:border-purple-500/60 rounded-2xl overflow-hidden flex flex-col transition-colors cursor-pointer"
                >
                  {/* 16:9 Media Preview Surface */}
                  <div className="aspect-video bg-neutral-950 relative overflow-hidden border-b border-neutral-800">
                    {!isDrive ? (
                      <img
                        src={`https://i.ytimg.com/vi/${video.youtube_video_id}/hqdefault.jpg`}
                        alt={video.project_name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : null}

                    {/* Resilient Fallback & Scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-between p-3.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-neutral-300">
                        <span>{isDrive ? 'Google Drive Cut' : 'YouTube Cut'}</span>
                        <span>{formatRelativeDate(video.created_at)}</span>
                      </div>

                      {isDrive && (
                        <div className="my-auto flex flex-col items-center justify-center text-neutral-400 gap-1.5">
                          <Film size={26} className="text-purple-400" />
                          <span className="text-xs font-mono">Drive Preview Embedded</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono tabular-nums text-purple-300 font-medium">
                          {activeCount} active · {resolvedCount} resolved
                        </span>
                        <span className="text-white font-medium inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                          <span>Open Cut</span>
                          <ExternalLink size={12} />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-white group-hover:text-purple-300 transition-colors line-clamp-1">
                        {video.project_name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
                        <span>ID: {video.youtube_video_id.slice(0, 14)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Owner: {video.owner_name}</span>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div
                      className="pt-3.5 border-t border-neutral-800/80 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleCopyShareLink(e, video.id)}
                        className="h-9 px-3 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {copiedId === video.id ? (
                          <>
                            <Check size={13} className="text-emerald-400" />
                            <span className="text-emerald-300">Client Link Copied</span>
                          </>
                        ) : (
                          <>
                            <Share2 size={13} />
                            <span>Copy Client Link</span>
                          </>
                        )}
                      </button>

                      {confirmDeleteId === video.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteVideo(video.id)}
                            className="h-9 px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-9 px-2 rounded-lg bg-neutral-800 text-neutral-300 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(video.id)}
                          className="h-9 w-9 rounded-lg bg-neutral-950 hover:bg-red-950/60 border border-neutral-800 hover:border-red-800/60 text-neutral-400 hover:text-red-300 flex items-center justify-center cursor-pointer transition-colors"
                          title="Delete project"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* New Video Review Room Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">New Video Review Room</h2>
                <p className="text-xs text-neutral-400">
                  Link an unlisted YouTube upload or Google Drive video file for client review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="h-9 w-9 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateVideo} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  Project / Cut Title
                </label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Nike Summer Campaign — Director Cut v2"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl px-3.5 text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  YouTube URL, YouTube Video ID, or Google Drive Share Link
                </label>
                <input
                  type="text"
                  required
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://drive.google.com/file/d/..."
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl px-3.5 text-sm text-white outline-none font-mono"
                />
              </div>

              {/* Quick Sample Presets for Instant Testing */}
              <div className="space-y-2 pt-1">
                <span className="block text-xs text-neutral-400">
                  Or load a sample open-movie review cut:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setProjectName(preset.projectName);
                        setVideoUrlInput(preset.url);
                        setFormError(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-10 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="h-10 px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? 'Creating Room...' : 'Create Review Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
