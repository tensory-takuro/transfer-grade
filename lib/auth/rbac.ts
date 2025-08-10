/**
 * Role-Based Access Control (RBAC) システム
 */

export type UserRole = 'admin' | 'inspector' | 'viewer' | 'operator';

export type Permission = 
  // ファイル操作
  | 'file:upload'
  | 'file:download'
  | 'file:delete'
  // 検査記録操作
  | 'inspection:create'
  | 'inspection:read'
  | 'inspection:update'
  | 'inspection:delete'
  | 'inspection:approve'
  // マスタデータ操作
  | 'master_data:create'
  | 'master_data:read'
  | 'master_data:update'
  | 'master_data:delete'
  // システム管理
  | 'system:admin'
  | 'system:audit_log'
  | 'system:user_management'
  // OCR・LLM操作
  | 'ai:ocr_process'
  | 'ai:llm_validate'
  | 'ai:reprocess';

// ロール定義
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    // 全権限
    'file:upload', 'file:download', 'file:delete',
    'inspection:create', 'inspection:read', 'inspection:update', 'inspection:delete', 'inspection:approve',
    'master_data:create', 'master_data:read', 'master_data:update', 'master_data:delete',
    'system:admin', 'system:audit_log', 'system:user_management',
    'ai:ocr_process', 'ai:llm_validate', 'ai:reprocess',
  ],
  inspector: [
    // 検査担当者：検査業務に必要な権限
    'file:upload', 'file:download',
    'inspection:create', 'inspection:read', 'inspection:update', 'inspection:approve',
    'master_data:read',
    'ai:ocr_process', 'ai:llm_validate', 'ai:reprocess',
  ],
  operator: [
    // オペレータ：日常的な検査処理
    'file:upload', 'file:download',
    'inspection:create', 'inspection:read', 'inspection:update',
    'master_data:read',
    'ai:ocr_process', 'ai:llm_validate',
  ],
  viewer: [
    // 閲覧者：参照のみ
    'file:download',
    'inspection:read',
    'master_data:read',
  ],
};

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  department?: string;
  created_at: string;
  last_login_at?: string;
  is_active: boolean;
}

/**
 * ユーザーが特定の権限を持っているかチェック
 */
export function hasPermission(userRole: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[userRole]?.includes(permission) || false;
}

/**
 * 複数の権限をすべて持っているかチェック
 */
export function hasAllPermissions(userRole: UserRole, permissions: Permission[]): boolean {
  return permissions.every(permission => hasPermission(userRole, permission));
}

/**
 * 複数の権限のうち少なくとも1つを持っているかチェック
 */
export function hasAnyPermission(userRole: UserRole, permissions: Permission[]): boolean {
  return permissions.some(permission => hasPermission(userRole, permission));
}

/**
 * リソースへのアクセス権限チェック
 */
export function canAccessResource(
  userRole: UserRole,
  action: 'create' | 'read' | 'update' | 'delete',
  resourceType: 'file' | 'inspection' | 'master_data'
): boolean {
  const permission = `${resourceType}:${action}` as Permission;
  return hasPermission(userRole, permission);
}

/**
 * APIエンドポイント用の権限チェックミドルウェア
 */
export function requirePermissions(requiredPermissions: Permission[]) {
  return (userRole: UserRole): boolean => {
    return hasAllPermissions(userRole, requiredPermissions);
  };
}

/**
 * 権限に基づくデータフィルタリング
 */
export interface DataAccessRules {
  canViewAll: boolean;
  canViewOwn: boolean;
  canViewDepartment: boolean;
  restrictedFields: string[];
}

export function getDataAccessRules(userRole: UserRole): DataAccessRules {
  switch (userRole) {
    case 'admin':
      return {
        canViewAll: true,
        canViewOwn: true,
        canViewDepartment: true,
        restrictedFields: [],
      };
    
    case 'inspector':
      return {
        canViewAll: true,
        canViewOwn: true,
        canViewDepartment: true,
        restrictedFields: ['audit_logs'], // 監査ログは制限
      };
    
    case 'operator':
      return {
        canViewAll: false,
        canViewOwn: true,
        canViewDepartment: true,
        restrictedFields: ['audit_logs', 'system_settings'],
      };
    
    case 'viewer':
      return {
        canViewAll: false,
        canViewOwn: true,
        canViewDepartment: false,
        restrictedFields: ['audit_logs', 'system_settings', 'personal_data'],
      };
    
    default:
      return {
        canViewAll: false,
        canViewOwn: false,
        canViewDepartment: false,
        restrictedFields: ['*'], // 全フィールド制限
      };
  }
}

/**
 * セキュリティ監査ログ
 */
export interface SecurityAuditLog {
  id: string;
  user_id: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  ip_address: string;
  user_agent: string;
  timestamp: string;
  success: boolean;
  error_message?: string;
  additional_data?: Record<string, any>;
}

/**
 * セキュリティイベントの記録
 */
export async function logSecurityEvent(
  userId: string,
  action: string,
  resourceType: string,
  details: {
    resourceId?: string;
    ipAddress: string;
    userAgent: string;
    success: boolean;
    errorMessage?: string;
    additionalData?: Record<string, any>;
  }
): Promise<void> {
  try {
    // 実際の実装では、Supabaseのaudit_logsテーブルに保存
    const auditLog: Omit<SecurityAuditLog, 'id'> = {
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: details.resourceId,
      ip_address: details.ipAddress,
      user_agent: details.userAgent,
      timestamp: new Date().toISOString(),
      success: details.success,
      error_message: details.errorMessage,
      additional_data: details.additionalData,
    };

    // TODO: Supabaseへの保存処理
    console.log('Security audit log:', auditLog);
    
  } catch (error) {
    console.error('Failed to log security event:', error);
    // セキュリティログの失敗は致命的なので、適切な処理が必要
  }
}

/**
 * 入力サニタイゼーション
 */
export function sanitizeInput(input: string): string {
  // XSS防止のための基本的なサニタイゼーション
  return input
    .replace(/[<>]/g, '') // HTML タグの削除
    .replace(/javascript:/gi, '') // JavaScript URL の削除
    .replace(/on\w+\s*=/gi, '') // イベントハンドラの削除
    .trim()
    .slice(0, 1000); // 長すぎる入力の制限
}

/**
 * SQL インジェクション防止用のバリデーション
 */
export function validateSqlInput(input: string): boolean {
  const sqlKeywords = [
    'DROP', 'DELETE', 'INSERT', 'UPDATE', 'SELECT', 'UNION', 'ALTER', 'CREATE',
    'EXEC', 'EXECUTE', 'SCRIPT', '--', ';', '/*', '*/', 'xp_'
  ];
  
  const upperInput = input.toUpperCase();
  return !sqlKeywords.some(keyword => upperInput.includes(keyword));
}

/**
 * ファイルアップロードのセキュリティチェック
 */
export interface FileSecurityCheck {
  isAllowed: boolean;
  reason?: string;
  sanitizedFilename: string;
}

export function validateFileUpload(
  filename: string,
  mimeType: string,
  fileSize: number,
  userRole: UserRole
): FileSecurityCheck {
  // ファイル名のサニタイゼーション
  const sanitizedFilename = filename
    .replace(/[^a-zA-Z0-9._-]/g, '_') // 安全でない文字を_に変換
    .replace(/\.{2,}/g, '.') // 連続するドットを単一に
    .slice(0, 255); // 長さ制限

  // 許可されたMIMEタイプ
  const allowedMimeTypes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
  ];

  // ファイルサイズ制限（ロールに応じて）
  const maxFileSizes: Record<UserRole, number> = {
    admin: 50 * 1024 * 1024, // 50MB
    inspector: 20 * 1024 * 1024, // 20MB
    operator: 20 * 1024 * 1024, // 20MB
    viewer: 0, // アップロード不可
  };

  // MIMEタイプチェック
  if (!allowedMimeTypes.includes(mimeType)) {
    return {
      isAllowed: false,
      reason: `許可されていないファイル形式です: ${mimeType}`,
      sanitizedFilename,
    };
  }

  // ファイルサイズチェック
  const maxSize = maxFileSizes[userRole];
  if (fileSize > maxSize) {
    return {
      isAllowed: false,
      reason: `ファイルサイズが制限を超えています: ${fileSize} > ${maxSize}`,
      sanitizedFilename,
    };
  }

  // 権限チェック
  if (!hasPermission(userRole, 'file:upload')) {
    return {
      isAllowed: false,
      reason: 'ファイルアップロード権限がありません',
      sanitizedFilename,
    };
  }

  return {
    isAllowed: true,
    sanitizedFilename,
  };
}

/**
 * API レート制限
 */
export interface RateLimitConfig {
  windowMs: number; // 時間窓（ミリ秒）
  maxRequests: number; // 最大リクエスト数
}

export const RATE_LIMITS: Record<UserRole, RateLimitConfig> = {
  admin: { windowMs: 60 * 1000, maxRequests: 1000 }, // 1分間に1000リクエスト
  inspector: { windowMs: 60 * 1000, maxRequests: 500 }, // 1分間に500リクエスト
  operator: { windowMs: 60 * 1000, maxRequests: 300 }, // 1分間に300リクエスト
  viewer: { windowMs: 60 * 1000, maxRequests: 100 }, // 1分間に100リクエスト
};

/**
 * パスワード強度チェック
 */
export interface PasswordStrength {
  isStrong: boolean;
  score: number; // 0-4
  feedback: string[];
}

export function checkPasswordStrength(password: string): PasswordStrength {
  const feedback: string[] = [];
  let score = 0;

  // 長さチェック
  if (password.length >= 8) score++;
  else feedback.push('8文字以上にしてください');

  // 小文字チェック
  if (/[a-z]/.test(password)) score++;
  else feedback.push('小文字を含めてください');

  // 大文字チェック
  if (/[A-Z]/.test(password)) score++;
  else feedback.push('大文字を含めてください');

  // 数字チェック
  if (/[0-9]/.test(password)) score++;
  else feedback.push('数字を含めてください');

  // 特殊文字チェック
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  else feedback.push('特殊文字を含めてください');

  // 一般的なパスワードチェック
  const commonPasswords = ['password', '123456', 'qwerty', 'admin'];
  if (commonPasswords.some(common => password.toLowerCase().includes(common))) {
    score = Math.max(0, score - 2);
    feedback.push('一般的すぎるパスワードです');
  }

  return {
    isStrong: score >= 4,
    score: Math.min(4, score),
    feedback,
  };
}
