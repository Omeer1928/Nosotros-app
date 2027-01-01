// Tipos de la base de datos. Regénéralos con:
//   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts
// Esta versión está escrita a mano a partir de supabase/migrations/

export type DateStatus = 'proposed' | 'accepted' | 'done' | 'cancelled';

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Profile = {
  id: string;
  full_name: string;
  nickname: string | null;
  birthday: string | null;
  avatar_path: string | null;
  created_at: string;
};

export type Couple = {
  id: string;
  user_a: string;
  user_b: string | null;
  together_since: string | null;
  how_we_met: string | null;
  created_at: string;
};

export type CoupleDate = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  category: string;
  starts_at: string;
  place_name: string | null;
  place_lat: number | null;
  place_lng: number | null;
  remind_offsets: number[];
  reminders_sent: number[];
  rescheduled_at: string | null;
  repeats_weekly: boolean;
  notes: string | null;
  status: DateStatus;
  created_at: string;
};

export type Wish = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  category: string;
  place_name: string | null;
  place_lat: number | null;
  place_lng: number | null;
  link: string | null;
  notes: string | null;
  date_id: string | null;
  done_at: string | null;
  /** Fotos en el bucket "wishes" (pareja/deseo/foto.jpg), en orden */
  photos: string[];
  created_at: string;
};

export type SpecialDate = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  kind: string;
  date: string;
  yearly: boolean;
  notify_days: number[];
  notified_keys: string[];
  created_at: string;
};

export type Memory = {
  id: string;
  couple_id: string;
  date_id: string | null;
  created_by: string;
  title: string;
  description: string | null;
  memory_date: string;
  place_name: string | null;
  tags: string[];
  is_favorite: boolean;
  created_at: string;
};

export type MemoryMedia = {
  id: string;
  memory_id: string;
  couple_id: string;
  path: string;
  position: number;
  created_at: string;
};

export type MemoryComment = {
  id: string;
  memory_id: string;
  couple_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, 'id'>;
      couples: Table<Couple, 'user_a'>;
      dates: Table<CoupleDate, 'couple_id' | 'created_by' | 'title' | 'starts_at'>;
      wishes: Table<Wish, 'couple_id' | 'created_by' | 'title'>;
      special_dates: Table<SpecialDate, 'couple_id' | 'created_by' | 'title' | 'date'>;
      memories: Table<Memory, 'couple_id' | 'created_by' | 'title'>;
      memory_media: Table<MemoryMedia, 'memory_id' | 'couple_id' | 'path'>;
      memory_comments: Table<MemoryComment, 'memory_id' | 'couple_id' | 'author_id' | 'body'>;
      push_subscriptions: Table<PushSubscriptionRow, 'user_id' | 'endpoint' | 'p256dh' | 'auth'>;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_pair_code: { Args: Record<string, never>; Returns: string };
      redeem_pair_code: { Args: { p_code: string }; Returns: string };
      unlink_couple: { Args: Record<string, never>; Returns: undefined };
      my_couple_id: { Args: Record<string, never>; Returns: string | null };
    };
    Enums: { date_status: DateStatus };
    CompositeTypes: { [_ in never]: never };
  };
};
