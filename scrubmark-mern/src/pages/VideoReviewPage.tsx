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
  Check,
  RotateCcw,
  RotateCw,
  ChevronUp,
  ChevronDown,
  Trash2,
} from 'lucide-react';
import clsx from 'clsx';
import type { User, Video, Comment } from '../types.ts';
import { formatTime, buildAuthHeaders } from '../utils.ts';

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
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guestNameInput, setGuestNameInput] = useState('');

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

  useEffect(() => {
    const interval = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        const curr = playerRef.current.getCurrentTime();
        if (typeof curr === 'number' && !Number.isNaN(curr)) {
          setCurrentTimestamp(curr);
        }
        if (typeof playerRef.current.getDuration === 'function') {
          const total = playerRef.current.getDuration();
          if (typeof total === 'number' && total > 0) {
            setDuration(total);
          }
        }
      }
    }, 150);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (video?.project_name) {
      document.title = `${video.project_name} — ScrubMark`;
    }
    return () => {
      document.title = 'ScrubMark — Frame-Accurate Video Review';
    };
  }, [video?.project_name]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (playerRef.current) {
          const state = playerRef.current.getPlayerState?.();
          if (state === 1) {
            playerRef.current.pauseVideo();
            setIsPlaying(false);
          } else {
            playerRef.current.playVideo();
            setIsPlaying(true);
          }
        }
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (playerRef.current?.getCurrentTime) {
          const next = Math.max(0, (playerRef.current.getCurrentTime() || 0) - 5);
          playerRef.current.seekTo(next, true);
          setCurrentTimestamp(next);
        }
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (playerRef.current?.getCurrentTime) {
          const next = Math.max(0, (playerRef.current.getCurrentTime() || 0) + 5);
          playerRef.current.seekTo(next, true);
          setCurrentTimestamp(next);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
          <div className="space-y-1">
            <span className="text-xs font-mono text-purple-400">ScrubMark Screening Room</span>
            <h1 className="text-xl font-bold">Join Video Review</h1>
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Enter your display name to scrub the video cut and leave frame-accurate timestamped
            feedback notes. No account registration required.
          </p>
          <input
            type="text"
            required
            placeholder="Your Name (e.g. Sarah — Creative Director)"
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
          type="button"
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-medium cursor-pointer"
        >
          Return to Workspace
        </button>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-[100dvh] bg-neutral-950 text-neutral-400 flex items-center justify-center text-sm font-mono">
        Loading screening room...
      </div>
    );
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
    if (isDrive) {
      setCurrentTimestamp((prev) => Math.max(0, prev + delta));
      return;
    }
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
      headers: buildAuthHeaders(user, true),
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
      headers: buildAuthHeaders(user),
    });
    if (res.ok) {
      const updated = await res.json();
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
    }
  };

  const deleteComment = async (commentId: string) => {
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      headers: buildAuthHeaders(user),
    });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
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
      <header className="h-14 border-b border-neutral-800 px-3 sm:px-6 flex items-center justify-between gap-4 shrink-0 bg-neutral-950 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(user.id.startsWith('client_') ? '/login' : '/dashboard')}
            className="min-h-[40px] min-w-[40px] -ml-1.5 flex items-center justify-center text-neutral-400 hover:text-white rounded-lg cursor-pointer"
            title="Back to Workspace"
          >
            <ArrowLeft size={18} />
          </button>
          <span className="font-bold text-sm tracking-tight text-purple-400 whitespace-nowrap shrink-0">
            ScrubMark
          </span>
          <span className="text-neutral-700" aria-hidden="true">
            ·
          </span>
          <h1 className="font-semibold text-sm sm:text-base text-neutral-100 truncate">
            {video.project_name}
          </h1>
        </div>

        <div className="hidden md:flex items-center gap-4 text-xs text-neutral-400 font-mono tabular-nums">
          <span className="whitespace-nowrap shrink-0">Owner: {video.owner_name}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">Reviewer: {user.name}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={copyShareLink}
            className="min-h-[38px] px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
            <span>{copied ? 'Link Copied' : 'Share Room'}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative overflow-hidden">
        <div className="w-full lg:flex-1 flex flex-col bg-black shrink-0 lg:shrink">
          <div className="w-full aspect-video lg:aspect-auto lg:flex-1 relative bg-black">
            {isDrive ? (
              <iframe
                src={`https://drive.google.com/file/d/${video.youtube_video_id}/preview`}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen"
                title={video.project_name}
              />
            ) : (
              <YouTube
                videoId={video.youtube_video_id}
                className="w-full h-full"
                iframeClassName="w-full h-full"
                opts={{
                  width: '100%',
                  height: '100%',
                  playerVars: {
                    autoplay: 0,
                    controls: 1,
                    rel: 0,
                    modestbranding: 1,
                    playsinline: 1,
                  },
                }}
                onReady={(e: Parameters<NonNullable<YouTubeProps['onReady']>>[0]) => {
                  playerRef.current = e.target;
                  const total = e.target.getDuration?.();
                  if (typeof total === 'number' && total > 0) {
                    setDuration(total);
                  }
                }}
                onStateChange={(e: Parameters<NonNullable<YouTubeProps['onStateChange']>>[0]) => {
                  setIsPlaying(e.data === 1);
                }}
              />
            )}
          </div>

          {!isDrive && duration > 0 && (
            <div className="h-7 bg-neutral-950 border-t border-neutral-900 px-3 sm:px-5 flex items-center gap-3 shrink-0">
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  jumpToTime(ratio * duration);
                }}
                className="relative flex-1 h-2 bg-neutral-800 rounded-full cursor-pointer"
                title="Click to scrub timeline"
              >
                <div
                  className="absolute left-0 top-0 bottom-0 bg-purple-600 rounded-full pointer-events-none"
                  style={{
                    width: `${Math.min(100, (currentTimestamp / duration) * 100)}%`,
                  }}
                />
                {comments.map((note) => {
                  const leftPct = Math.min(99, Math.max(0.5, (note.timestamp_seconds / duration) * 100));
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpToTime(note.timestamp_seconds);
                      }}
                      style={{ left: `${leftPct}%` }}
                      title={`${formatTime(note.timestamp_seconds)} — ${note.author_name}: ${note.content}`}
                      className={clsx(
                        'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-neutral-950 transition-transform hover:scale-125 cursor-pointer',
                        note.is_resolved ? 'bg-emerald-400' : 'bg-amber-400'
                      )}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400 shrink-0">
                {formatTime(currentTimestamp)} / {formatTime(duration)}
              </span>
            </div>
          )}

          <div className="h-14 bg-neutral-950 border-t border-neutral-800 px-3 sm:px-5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-1.5">
              {!isDrive && (
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="min-h-[44px] px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => seekRelative(-5)}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 font-mono tabular-nums text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>-5s</span>
              </button>
              <button
                type="button"
                onClick={() => seekRelative(-1)}
                className="hidden sm:flex min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 font-mono tabular-nums text-xs items-center justify-center cursor-pointer"
              >
                <span>-1s</span>
              </button>
              <button
                type="button"
                onClick={() => seekRelative(1)}
                className="hidden sm:flex min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 font-mono tabular-nums text-xs items-center justify-center cursor-pointer"
              >
                <span>+1s</span>
              </button>
              <button
                type="button"
                onClick={() => seekRelative(5)}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 font-mono tabular-nums text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCw size={13} />
                <span>+5s</span>
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono tabular-nums text-xs text-purple-300">
              <span>Timecode · {formatTime(currentTimestamp)}</span>
            </div>
          </div>
        </div>

        <aside
          className={clsx(
            'w-full lg:w-96 bg-neutral-900 border-t lg:border-t-0 lg:border-l border-neutral-800 flex flex-col transition-all duration-200',
            isDrawerExpanded ? 'flex-1 min-h-0' : 'h-14 lg:h-full lg:flex-1'
          )}
        >
          <div className="px-4 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setIsDrawerExpanded((prev) => !prev)}
              className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white lg:cursor-default cursor-pointer"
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

            <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-lg border border-neutral-800">
              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className={clsx(
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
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
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  activeTab === 'resolved'
                    ? 'bg-purple-600 text-white'
                    : 'text-neutral-400 hover:text-white'
                )}
              >
                Resolved ({resolvedNotes.length})
              </button>
            </div>
          </div>

          {isDrawerExpanded && (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 min-h-0">
              {displayedNotes.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-8">
                  {activeTab === 'active'
                    ? 'No active review notes yet. Pause the video at any frame to leave feedback.'
                    : 'No resolved notes yet.'}
                </p>
              ) : (
                displayedNotes.map((note) => {
                  const canDelete = isOwner || note.user_id === user.id;
                  const isNearCurrentFrame =
                    Math.abs(note.timestamp_seconds - currentTimestamp) < 1.5;
                  return (
                    <div
                      key={note.id}
                      onClick={() => jumpToTime(note.timestamp_seconds)}
                      className={clsx(
                        'p-3 rounded-xl border transition-colors cursor-pointer',
                        isNearCurrentFrame
                          ? 'bg-neutral-950 border-purple-500/70'
                          : 'bg-neutral-950/70 hover:bg-neutral-950 border-neutral-800 hover:border-purple-500/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums font-semibold text-purple-300">
                            {formatTime(note.timestamp_seconds)}
                          </span>
                          <span className="text-neutral-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-neutral-300">{note.author_name}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {isOwner && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                resolveComment(note.id);
                              }}
                              className={clsx(
                                'min-h-[34px] min-w-[34px] -m-1 flex items-center justify-center transition-colors cursor-pointer rounded-lg',
                                note.is_resolved
                                  ? 'text-emerald-400 hover:text-neutral-400'
                                  : 'text-neutral-500 hover:text-emerald-400'
                              )}
                              title={note.is_resolved ? 'Reopen note' : 'Mark resolved'}
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteComment(note.id);
                              }}
                              className="min-h-[34px] min-w-[34px] -m-1 flex items-center justify-center text-neutral-600 hover:text-red-400 transition-colors cursor-pointer rounded-lg"
                              title="Delete note"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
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
                  );
                })
              )}
            </div>
          )}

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
