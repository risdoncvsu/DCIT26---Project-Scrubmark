import React from 'react';
import {
  Trash2,
  Share2,
  Check,
  ExternalLink,
  Film,
  Pencil,
} from 'lucide-react';
import type { Video } from '../types.ts';
import { formatRelativeDate } from '../utils.ts';

interface VideoCardProps {
  video: Video;
  isCopied: boolean;
  isConfirmingDelete: boolean;
  onOpen: (videoId: string) => void;
  onCopyLink: (e: React.MouseEvent, videoId: string) => void;
  onEdit: (e: React.MouseEvent, video: Video) => void;
  onRequestDelete: (videoId: string) => void;
  onConfirmDelete: (videoId: string) => void;
  onCancelDelete: () => void;
}

export function VideoCard({
  video,
  isCopied,
  isConfirmingDelete,
  onOpen,
  onCopyLink,
  onEdit,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: VideoCardProps) {
  const isDrive =
    video.source_type === 'google_drive' || video.youtube_video_id.length > 20;
  const activeCount = video.active_notes_count ?? 0;
  const resolvedCount = video.resolved_notes_count ?? 0;

  return (
    <div
      onClick={() => onOpen(video.id)}
      className="group bg-neutral-900 border border-neutral-800 hover:border-purple-500/60 rounded-2xl overflow-hidden flex flex-col transition-colors cursor-pointer"
    >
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

        <div
          className="pt-3.5 border-t border-neutral-800/80 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={(e) => onCopyLink(e, video.id)}
            className="h-9 px-3 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isCopied ? (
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

          {isConfirmingDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onConfirmDelete(video.id)}
                className="h-9 px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                className="h-9 px-2 rounded-lg bg-neutral-800 text-neutral-300 text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => onEdit(e, video)}
                className="h-9 w-9 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                title="Edit project"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(video.id)}
                className="h-9 w-9 rounded-lg bg-neutral-950 hover:bg-red-950/60 border border-neutral-800 hover:border-red-800/60 text-neutral-400 hover:text-red-300 flex items-center justify-center cursor-pointer transition-colors"
                title="Delete project"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
