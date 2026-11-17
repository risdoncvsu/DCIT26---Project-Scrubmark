export interface User {
  id: string;
  name: string;
  email: string;
  created_at?: string;
}

export interface Video {
  id: string;
  project_name: string;
  youtube_video_id: string;
  source_type?: 'youtube' | 'google_drive';
  user_id: string;
  owner_name: string;
  created_at: string;
  active_notes_count?: number;
  resolved_notes_count?: number;
  total_notes_count?: number;
}

export interface Comment {
  id: string;
  video_id: string;
  user_id: string;
  author_name: string;
  content: string;
  timestamp_seconds: number;
  is_resolved: boolean;
  created_at: string;
}
