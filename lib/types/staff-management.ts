/**
 * 職員管理・ユーザー権限管理の型定義
 */

// 権限レベル
export type PermissionLevel = 'admin' | 'manager' | 'inspector' | 'viewer';

// 部署情報
export interface Department {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

// 役職情報
export interface Position {
  id: string;
  name: string;
  level: number; // 1(高) - 10(低)
  description?: string;
  created_at: string;
  updated_at: string;
}

// 職員情報
export interface Staff {
  id: string;
  name: string;
  email: string;
  department_id: string;
  department_name?: string; // JOIN結果
  position_id: string;
  position_name?: string; // JOIN結果
  phone?: string;
  employee_id?: string; // 社員番号
  hire_date?: string;
  status: 'active' | 'inactive' | 'suspended';
  
  // 権限情報
  permission_level: PermissionLevel;
  permissions: StaffPermissions;
  
  // システム管理
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
}

// 職員権限の詳細設定
export interface StaffPermissions {
  // 検査記録関連
  can_create_inspection_records: boolean;
  can_edit_inspection_records: boolean;
  can_delete_inspection_records: boolean;
  can_approve_inspection_records: boolean;
  
  // マスタデータ関連
  can_create_master_data: boolean;
  can_edit_master_data: boolean;
  can_delete_master_data: boolean;
  
  // ユーザー管理関連
  can_manage_users: boolean;
  can_manage_staff: boolean;
  can_manage_permissions: boolean;
  
  // システム管理関連
  can_access_admin_dashboard: boolean;
  can_view_system_logs: boolean;
  can_manage_system_settings: boolean;
}

// ユーザー認証情報（Supabase Auth連携）
export interface UserAuth {
  id: string; // Supabase Auth User ID
  email: string;
  email_confirmed: boolean;
  last_sign_in_at?: string;
  created_at: string;
  updated_at: string;
  
  // 職員情報との連携
  staff_id?: string;
  staff?: Staff; // JOIN結果
  
  // 権限情報（職員情報から継承）
  permission_level?: PermissionLevel;
  is_active: boolean;
}

// 権限レベルの表示設定
export const PERMISSION_LEVEL_CONFIG = {
  admin: {
    label: '管理者',
    description: 'すべての機能にアクセス可能',
    color: 'bg-red-100 text-red-800 border-red-200',
    priority: 1
  },
  manager: {
    label: 'マネージャー',
    description: '部署内の管理権限',
    color: 'bg-purple-100 text-purple-800 border-purple-200',
    priority: 2
  },
  inspector: {
    label: '検査員',
    description: '検査記録の作成・編集',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    priority: 3
  },
  viewer: {
    label: '閲覧者',
    description: '閲覧のみ可能',
    color: 'bg-gray-100 text-gray-800 border-gray-200',
    priority: 4
  }
};

// デフォルト権限設定
export const DEFAULT_PERMISSIONS: Record<PermissionLevel, StaffPermissions> = {
  admin: {
    can_create_inspection_records: true,
    can_edit_inspection_records: true,
    can_delete_inspection_records: true,
    can_approve_inspection_records: true,
    can_create_master_data: true,
    can_edit_master_data: true,
    can_delete_master_data: true,
    can_manage_users: true,
    can_manage_staff: true,
    can_manage_permissions: true,
    can_access_admin_dashboard: true,
    can_view_system_logs: true,
    can_manage_system_settings: true,
  },
  manager: {
    can_create_inspection_records: true,
    can_edit_inspection_records: true,
    can_delete_inspection_records: true,
    can_approve_inspection_records: true,
    can_create_master_data: true,
    can_edit_master_data: true,
    can_delete_master_data: false,
    can_manage_users: false,
    can_manage_staff: true,
    can_manage_permissions: false,
    can_access_admin_dashboard: true,
    can_view_system_logs: true,
    can_manage_system_settings: false,
  },
  inspector: {
    can_create_inspection_records: true,
    can_edit_inspection_records: true,
    can_delete_inspection_records: false,
    can_approve_inspection_records: false,
    can_create_master_data: false,
    can_edit_master_data: false,
    can_delete_master_data: false,
    can_manage_users: false,
    can_manage_staff: false,
    can_manage_permissions: false,
    can_access_admin_dashboard: false,
    can_view_system_logs: false,
    can_manage_system_settings: false,
  },
  viewer: {
    can_create_inspection_records: false,
    can_edit_inspection_records: false,
    can_delete_inspection_records: false,
    can_approve_inspection_records: false,
    can_create_master_data: false,
    can_edit_master_data: false,
    can_delete_master_data: false,
    can_manage_users: false,
    can_manage_staff: false,
    can_manage_permissions: false,
    can_access_admin_dashboard: false,
    can_view_system_logs: false,
    can_manage_system_settings: false,
  }
};
