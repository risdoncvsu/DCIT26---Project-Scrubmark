export function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export interface ParsedVideoSource {
  id: string;
  sourceType: 'youtube' | 'google_drive';
}

export function extractVideoSource(input: string): ParsedVideoSource | null {
  const raw = input.trim();
  if (!raw) return null;

  // 1. Check Google Drive File URL: https://drive.google.com/file/d/<FILE_ID>/view
  const driveFileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{15,})/i);
  if (driveFileMatch?.[1]) {
    return { id: driveFileMatch[1], sourceType: 'google_drive' };
  }

  // Check Google Drive ?id=<FILE_ID>
  const driveQueryMatch = raw.match(/drive\.google\.com\/.*[?&]id=([a-zA-Z0-9_-]{15,})/i);
  if (driveQueryMatch?.[1]) {
    return { id: driveQueryMatch[1], sourceType: 'google_drive' };
  }

  // 2. Check YouTube URL formats (watch?v=, youtu.be/, embed/, shorts/, live/)
  const ytMatch = raw.match(
    /(?:youtube\.com\/(?:watch\?.*v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) {
    return { id: ytMatch[1], sourceType: 'youtube' };
  }

  // 3. Raw 11-character YouTube Video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
    return { id: raw, sourceType: 'youtube' };
  }

  // 4. Raw Google Drive File ID (typically 25-44 alphanumeric characters)
  if (/^[a-zA-Z0-9_-]{25,50}$/.test(raw)) {
    return { id: raw, sourceType: 'google_drive' };
  }

  return null;
}

export function formatRelativeDate(dateStr?: string): string {
  if (!dateStr) return 'Recently';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export function buildAuthHeaders(
  user: { id: string; name: string },
  includeJsonContentType = false
): Record<string, string> {
  const headers: Record<string, string> = {
    'x-user-id': String(user.id || '').trim(),
    'x-user-name': encodeURIComponent(String(user.name || 'Creator').trim()),
  };
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

