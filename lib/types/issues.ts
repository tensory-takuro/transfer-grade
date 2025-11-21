// Issue管理システムの型定義

export type IssueStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';
export type IssueCategory = 'quality' | 'process' | 'equipment' | 'documentation' | 'safety' | 'other';

export interface UserProfile {
  display_name: string | null;
  email: string;
}

export interface InspectionRecord {
  record_title: string | null;
  status: string | null;
  inspection_date?: string | null;
}

export interface Issue {
  id: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  category: IssueCategory;
  assigned_to: string | null;
  created_by: string;
  inspection_record_id: string | null;
  due_date: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  
  // リレーション
  created_by_profile?: UserProfile;
  assigned_to_profile?: UserProfile;
  inspection_record?: InspectionRecord;
  comments?: IssueComment[];
  attachments?: IssueAttachment[];
  comments_count?: Array<{ count: number }>;
}

export interface IssueComment {
  id: string;
  issue_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  
  // リレーション
  user_profile?: UserProfile;
}

export interface IssueAttachment {
  id: string;
  issue_id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface CreateIssueRequest {
  title: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  category?: IssueCategory;
  assigned_to?: string;
  created_by: string;
  inspection_record_id?: string;
  due_date?: string;
}

export interface UpdateIssueRequest {
  title?: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  category?: IssueCategory;
  assigned_to?: string;
  due_date?: string;
}

export interface CreateCommentRequest {
  content: string;
  user_id: string;
}

export interface IssueFilters {
  status?: IssueStatus;
  priority?: IssuePriority;
  category?: IssueCategory;
  assigned_to?: string;
  created_by?: string;
  inspection_record_id?: string;
  search?: string;
}

export interface IssuePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IssuesResponse {
  issues: Issue[];
  pagination: IssuePagination;
}

export interface IssueResponse {
  issue: Issue;
}

export interface CommentsResponse {
  comments: IssueComment[];
}

export interface CommentResponse {
  comment: IssueComment;
}

// フォーム用の型
export interface IssueFormData {
  title: string;
  description: string;
  priority: IssuePriority;
  category: IssueCategory;
  assigned_to: string;
  inspection_record_id: string;
  due_date: string;
}

// ステータス表示用の設定
export const IssueStatusConfig = {
  open: {
    label: '未対応',
    color: 'red',
    bgColor: 'bg-red-100',
    textColor: 'text-red-800',
  },
  in_progress: {
    label: '対応中',
    color: 'blue',
    bgColor: 'bg-blue-100',
    textColor: 'text-blue-800',
  },
  resolved: {
    label: '解決済み',
    color: 'green',
    bgColor: 'bg-green-100',
    textColor: 'text-green-800',
  },
  closed: {
    label: '完了',
    color: 'gray',
    bgColor: 'bg-gray-100',
    textColor: 'text-gray-800',
  },
} as const;

// 優先度表示用の設定
export const IssuePriorityConfig = {
  low: {
    label: '低',
    color: 'green',
    bgColor: 'bg-green-100',
    textColor: 'text-green-800',
  },
  medium: {
    label: '中',
    color: 'yellow',
    bgColor: 'bg-yellow-100',
    textColor: 'text-yellow-800',
  },
  high: {
    label: '高',
    color: 'orange',
    bgColor: 'bg-orange-100',
    textColor: 'text-orange-800',
  },
  critical: {
    label: '緊急',
    color: 'red',
    bgColor: 'bg-red-100',
    textColor: 'text-red-800',
  },
} as const;

// カテゴリ表示用の設定
export const IssueCategoryConfig = {
  quality: {
    label: '品質',
    color: 'purple',
    bgColor: 'bg-purple-100',
    textColor: 'text-purple-800',
  },
  process: {
    label: 'プロセス',
    color: 'blue',
    bgColor: 'bg-blue-100',
    textColor: 'text-blue-800',
  },
  equipment: {
    label: '設備',
    color: 'orange',
    bgColor: 'bg-orange-100',
    textColor: 'text-orange-800',
  },
  documentation: {
    label: '文書',
    color: 'green',
    bgColor: 'bg-green-100',
    textColor: 'text-green-800',
  },
  safety: {
    label: '安全',
    color: 'red',
    bgColor: 'bg-red-100',
    textColor: 'text-red-800',
  },
  other: {
    label: 'その他',
    color: 'gray',
    bgColor: 'bg-gray-100',
    textColor: 'text-gray-800',
  },
} as const;








