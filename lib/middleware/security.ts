import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { 
  UserRole, 
  Permission, 
  hasPermission, 
  logSecurityEvent, 
  sanitizeInput,
  validateSqlInput,
  RATE_LIMITS
} from '@/lib/auth/rbac';

/**
 * 認証・認可ミドルウェア
 */
export async function withAuth(
  request: NextRequest,
  requiredPermissions: Permission[] = []
): Promise<{
  user: any;
  userRole: UserRole;
  isAuthorized: boolean;
  error?: string;
}> {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // Authorization ヘッダーから認証情報を取得
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        user: null,
        userRole: 'viewer' as UserRole,
        isAuthorized: false,
        error: '認証が必要です',
      };
    }

    // ユーザー情報の取得
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return {
        user: null,
        userRole: 'viewer' as UserRole,
        isAuthorized: false,
        error: '無効な認証情報です',
      };
    }

    // ユーザーロールの取得（実際の実装では user_profiles テーブルから取得）
    const userRole: UserRole = 'inspector'; // TODO: 実際のロール取得ロジック

    // 権限チェック
    const isAuthorized = requiredPermissions.length === 0 || 
      requiredPermissions.every(permission => hasPermission(userRole, permission));

    if (!isAuthorized) {
      // 権限不足をログに記録
      await logSecurityEvent(user.id, 'access_denied', 'api_endpoint', {
        ipAddress: getClientIP(request),
        userAgent: request.headers.get('user-agent') || '',
        success: false,
        errorMessage: `Insufficient permissions: ${requiredPermissions.join(', ')}`,
        additionalData: { endpoint: request.url },
      });

      return {
        user,
        userRole,
        isAuthorized: false,
        error: '権限が不足しています',
      };
    }

    return {
      user,
      userRole,
      isAuthorized: true,
    };

  } catch (error) {
    console.error('Auth middleware error:', error);
    return {
      user: null,
      userRole: 'viewer' as UserRole,
      isAuthorized: false,
      error: '認証処理中にエラーが発生しました',
    };
  }
}

/**
 * レート制限ミドルウェア
 */
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export async function withRateLimit(
  request: NextRequest,
  userRole: UserRole
): Promise<{ allowed: boolean; remainingRequests?: number }> {
  const clientIP = getClientIP(request);
  const key = `${clientIP}:${userRole}`;
  const now = Date.now();
  
  const config = RATE_LIMITS[userRole];
  const resetTime = now + config.windowMs;
  
  const current = rateLimitStore.get(key);
  
  if (!current || now > current.resetTime) {
    // 新しい時間窓
    rateLimitStore.set(key, { count: 1, resetTime });
    return { allowed: true, remainingRequests: config.maxRequests - 1 };
  }
  
  if (current.count >= config.maxRequests) {
    // レート制限に達している
    return { allowed: false };
  }
  
  // カウントを増加
  current.count++;
  rateLimitStore.set(key, current);
  
  return { allowed: true, remainingRequests: config.maxRequests - current.count };
}

/**
 * 入力検証ミドルウェア
 */
export async function withInputValidation(
  request: NextRequest
): Promise<{ valid: boolean; sanitizedBody?: any; error?: string }> {
  try {
    const contentType = request.headers.get('content-type');
    
    if (contentType?.includes('application/json')) {
      const body = await request.json();
      const sanitizedBody = sanitizeRequestBody(body);
      
      // SQL インジェクション検証
      const sqlValidation = validateBodyForSqlInjection(sanitizedBody);
      if (!sqlValidation.isValid) {
        return {
          valid: false,
          error: `セキュリティ違反が検出されました: ${sqlValidation.violations.join(', ')}`,
        };
      }
      
      return { valid: true, sanitizedBody };
    }
    
    return { valid: true };
    
  } catch (error) {
    return { valid: false, error: '無効なリクエスト形式です' };
  }
}

/**
 * セキュリティヘッダーの設定
 */
export function withSecurityHeaders(response: NextResponse): NextResponse {
  // XSS Protection
  response.headers.set('X-XSS-Protection', '1; mode=block');
  
  // Content Type Options
  response.headers.set('X-Content-Type-Options', 'nosniff');
  
  // Frame Options
  response.headers.set('X-Frame-Options', 'DENY');
  
  // HSTS (HTTPS Strict Transport Security)
  response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  
  // Content Security Policy
  response.headers.set('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https://api.supabase.co https://*.supabase.co; " +
    "font-src 'self'; " +
    "object-src 'none'; " +
    "media-src 'self'; " +
    "frame-src 'none';"
  );
  
  // Referrer Policy
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Permissions Policy
  response.headers.set('Permissions-Policy', 
    'geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), accelerometer=(), gyroscope=()'
  );
  
  return response;
}

/**
 * 監査ログミドルウェア
 */
export async function withAuditLog(
  request: NextRequest,
  user: any,
  action: string,
  resourceType: string,
  resourceId?: string
): Promise<void> {
  try {
    await logSecurityEvent(user.id, action, resourceType, {
      resourceId,
      ipAddress: getClientIP(request),
      userAgent: request.headers.get('user-agent') || '',
      success: true,
      additionalData: {
        method: request.method,
        url: request.url,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Audit log error:', error);
    // 監査ログの失敗は処理を停止しない
  }
}

/**
 * クライアントIPアドレスの取得
 */
function getClientIP(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0] ||
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    request.ip ||
    'unknown'
  );
}

/**
 * リクエストボディのサニタイゼーション
 */
function sanitizeRequestBody(body: any): any {
  if (typeof body === 'string') {
    return sanitizeInput(body);
  }
  
  if (Array.isArray(body)) {
    return body.map(item => sanitizeRequestBody(item));
  }
  
  if (typeof body === 'object' && body !== null) {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(body)) {
      const sanitizedKey = sanitizeInput(key);
      sanitized[sanitizedKey] = sanitizeRequestBody(value);
    }
    return sanitized;
  }
  
  return body;
}

/**
 * SQL インジェクション検証
 */
function validateBodyForSqlInjection(body: any): { isValid: boolean; violations: string[] } {
  const violations: string[] = [];
  
  function checkValue(value: any, path: string = ''): void {
    if (typeof value === 'string') {
      if (!validateSqlInput(value)) {
        violations.push(`Suspicious SQL pattern in ${path || 'body'}: ${value.substring(0, 50)}...`);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => checkValue(item, `${path}[${index}]`));
    } else if (typeof value === 'object' && value !== null) {
      Object.entries(value).forEach(([key, val]) => 
        checkValue(val, path ? `${path}.${key}` : key)
      );
    }
  }
  
  checkValue(body);
  
  return {
    isValid: violations.length === 0,
    violations,
  };
}

/**
 * APIレスポンスの統一フォーマット
 */
export function createSecureResponse(
  data: any,
  status: number = 200,
  headers: Record<string, string> = {}
): NextResponse {
  const response = NextResponse.json(data, { status });
  
  // 基本セキュリティヘッダーを設定
  const secureResponse = withSecurityHeaders(response);
  
  // 追加ヘッダーを設定
  Object.entries(headers).forEach(([key, value]) => {
    secureResponse.headers.set(key, value);
  });
  
  return secureResponse;
}

/**
 * エラーレスポンスの統一フォーマット
 */
export function createErrorResponse(
  message: string,
  status: number = 400,
  code?: string
): NextResponse {
  const errorData = {
    error: message,
    code,
    timestamp: new Date().toISOString(),
  };
  
  return createSecureResponse(errorData, status);
}

/**
 * 統合セキュリティミドルウェア
 */
export async function withSecurity(
  request: NextRequest,
  options: {
    requiredPermissions?: Permission[];
    enableRateLimit?: boolean;
    enableInputValidation?: boolean;
    enableAuditLog?: boolean;
    action?: string;
    resourceType?: string;
  } = {}
): Promise<{
  success: boolean;
  user?: any;
  userRole?: UserRole;
  sanitizedBody?: any;
  error?: string;
  response?: NextResponse;
}> {
  try {
    // 1. 認証・認可チェック
    const authResult = await withAuth(request, options.requiredPermissions);
    if (!authResult.isAuthorized) {
      return {
        success: false,
        error: authResult.error,
        response: createErrorResponse(authResult.error || '認証エラー', 401),
      };
    }

    // 2. レート制限チェック
    if (options.enableRateLimit !== false) {
      const rateLimitResult = await withRateLimit(request, authResult.userRole);
      if (!rateLimitResult.allowed) {
        return {
          success: false,
          error: 'レート制限に達しました',
          response: createErrorResponse('レート制限に達しました', 429, 'RATE_LIMIT_EXCEEDED'),
        };
      }
    }

    // 3. 入力検証
    let sanitizedBody;
    if (options.enableInputValidation !== false) {
      const validationResult = await withInputValidation(request);
      if (!validationResult.valid) {
        return {
          success: false,
          error: validationResult.error,
          response: createErrorResponse(validationResult.error || '入力検証エラー', 400, 'VALIDATION_ERROR'),
        };
      }
      sanitizedBody = validationResult.sanitizedBody;
    }

    // 4. 監査ログ
    if (options.enableAuditLog !== false && options.action && options.resourceType) {
      await withAuditLog(
        request, 
        authResult.user, 
        options.action, 
        options.resourceType
      );
    }

    return {
      success: true,
      user: authResult.user,
      userRole: authResult.userRole,
      sanitizedBody,
    };

  } catch (error) {
    console.error('Security middleware error:', error);
    return {
      success: false,
      error: 'セキュリティ処理中にエラーが発生しました',
      response: createErrorResponse('内部エラーが発生しました', 500, 'INTERNAL_ERROR'),
    };
  }
}
