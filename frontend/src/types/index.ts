export interface User {
  id: string;
  email: string;
  display_name: string;
  bio?: string;
  avatar?: string | null;
  profile_picture?: string | null;
  total_doses_logged: number;
  longest_streak: number;
  current_streak: number;
  total_days_tracked: number;
  created_at: string;
  show_peptides_to_friends: boolean;
  show_only_streak_data: boolean;
  appear_on_leaderboards: boolean;
  allow_motivations: boolean;
  friends_list_public: boolean;
  onboarding_completed: boolean;
  selected_peptides: string[];
  interested_peptides: string[];
}

export interface Peptide {
  id: string;
  name: string;
  description: string;
  common_dose_range: string;
  frequency: string;
  timing: string;
  half_life: string;
  storage: string;
  category: string;
  notes?: string;
  dose_unit?: string;
  typical_concentration?: number;
}

export interface ProtocolPeptide {
  peptide_id: string;
  peptide_name: string;
  dose_mcg: number;
  schedule_type: 'daily' | 'eod' | '5on2off' | 'weekly' | 'custom';
  custom_days?: number[];
  reminder_time?: string;
  reconstitution_ratio?: number;
}

export interface Protocol {
  id: string;
  user_id: string;
  name: string;
  peptides: ProtocolPeptide[];
  is_active: boolean;
  created_at: string;
}

export interface DoseLog {
  id: string;
  user_id: string;
  protocol_id: string;
  peptide_id: string;
  peptide_name: string;
  dose_mcg: number;
  logged_at: string;
  scheduled_date: string;
}

export interface ScheduledDose {
  protocol_id: string;
  protocol_name: string;
  peptide_id: string;
  peptide_name: string;
  dose_mcg: number;
  reminder_time?: string;
  is_logged: boolean;
}

export interface Friend {
  id: string;
  display_name: string;
  avatar?: string | null;
  current_streak: number;
  missed_this_week: number;
  weekly_adherence: number;
  peptides: string[];
  allow_motivations: boolean;
}

export interface Motivation {
  id: string;
  from_user_id: string;
  from_user_name: string;
  to_user_id: string;
  message: string;
  created_at: string;
}

export interface FriendRequest {
  id: string;
  from_user: {
    id: string;
    display_name: string;
    avatar?: string | null;
  };
  created_at: string;
}

export interface PeptideRequest {
  id: string;
  user_id: string;
  user_name: string;
  peptide_name: string;
  description?: string;
  common_dose_range?: string;
  category?: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  upvotes?: string[];
  created_at: string;
}

export interface LeaderboardEntry {
  id: string;
  display_name: string;
  avatar?: string | null;
  current_streak: number;
  weekly_adherence: number;
  is_current_user: boolean;
}

export interface Dashboard {
  user: User;
  scheduled_today: ScheduledDose[];
  completed_today: number;
  total_today: number;
  motivations_this_week: number;
  pending_friend_requests: number;
}
