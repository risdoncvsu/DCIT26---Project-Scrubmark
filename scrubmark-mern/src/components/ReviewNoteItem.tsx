import React, { useState } from 'react';
import { CheckCircle2, Trash2, Pencil, Check, X } from 'lucide-react';
import clsx from 'clsx';
import type { Comment } from '../types.ts';
import { formatTime } from '../utils.ts';

interface ReviewNoteItemProps {
  note: Comment;
  isNearCurrentFrame: boolean;
  isOwner: boolean;
  isAuthor: boolean;
  onJump: (seconds: number) => void;
  onToggleResolve: (commentId: string) => void;
  onEdit: (commentId: string, content: string) => Promise<void>;
  onDelete: (commentId: string) => void;
}

export function ReviewNoteItem({
  note,
  isNearCurrentFrame,
  isOwner,
  isAuthor,
  onJump,
  onToggleResolve,
  onEdit,
  onDelete,
}: ReviewNoteItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(note.content);
  const [isSaving, setIsSaving] = useState(false);

  const canDelete = isOwner || isAuthor;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = draftContent.trim();
    if (!trimmed) return;
    setIsSaving(true);
    try {
      await onEdit(note.id, trimmed);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      onClick={() => {
        if (!isEditing) onJump(note.timestamp_seconds);
      }}
      className={clsx(
        'p-3 rounded-xl border transition-colors cursor-pointer',
        isNearCurrentFrame
          ? 'bg-neutral-950 border-purple-500/70'
          : 'bg-neutral-950/70 hover:bg-neutral-950 border-neutral-800 hover:border-purple-500/50'
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="font-mono tabular-nums font-semibold text-purple-300 shrink-0">
            {formatTime(note.timestamp_seconds)}
          </span>
          <span className="text-neutral-600" aria-hidden="true">
            ·
          </span>
          <span className="font-medium text-neutral-300 truncate">{note.author_name}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isOwner && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleResolve(note.id);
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
          {isAuthor && !isEditing && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDraftContent(note.content);
                setIsEditing(true);
              }}
              className="min-h-[34px] min-w-[34px] -m-1 flex items-center justify-center text-neutral-600 hover:text-white transition-colors cursor-pointer rounded-lg"
              title="Edit note"
            >
              <Pencil size={13} />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(note.id);
              }}
              className="min-h-[34px] min-w-[34px] -m-1 flex items-center justify-center text-neutral-600 hover:text-red-400 transition-colors cursor-pointer rounded-lg"
              title="Delete note"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {isEditing ? (
        <form
          onSubmit={handleSaveEdit}
          onClick={(e) => e.stopPropagation()}
          className="mt-2 flex items-center gap-1.5"
        >
          <input
            type="text"
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            autoFocus
            className="flex-1 h-9 bg-neutral-900 border border-neutral-700 focus:border-purple-500 rounded-lg px-2.5 text-xs text-white outline-none"
          />
          <button
            type="submit"
            disabled={isSaving}
            className="h-9 w-9 rounded-lg bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            title="Save edit"
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="h-9 w-9 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 flex items-center justify-center cursor-pointer"
            title="Cancel edit"
          >
            <X size={14} />
          </button>
        </form>
      ) : (
        <p
          className={clsx(
            'text-xs sm:text-sm leading-relaxed',
            note.is_resolved ? 'line-through text-neutral-500' : 'text-neutral-200'
          )}
        >
          {note.content}
        </p>
      )}
    </div>
  );
}
