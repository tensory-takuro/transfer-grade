import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 監査ログの取得（一時的にモックデータを返す）
export async function GET(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    // クエリパラメータの取得
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const action = url.searchParams.get('action');
    const table_name = url.searchParams.get('table_name');
    const user_id = url.searchParams.get('user_id');

    // モックデータを生成
    const mockLogs = [
      {
        id: '1',
        user_id: authResult.user.id,
        action: 'create',
        table_name: 'receipt_inspection_records',
        record_id: 'rec_001',
        old_values: {},
        new_values: { status: 'pending' },
        ip_address: '192.168.1.100',
        user_agent: 'Chrome/91.0',
        created_at: new Date().toISOString(),
      },
      {
        id: '2',
        user_id: authResult.user.id,
        action: 'update',
        table_name: 'receipt_inspection_records',
        record_id: 'rec_001',
        old_values: { status: 'pending' },
        new_values: { status: 'approved' },
        ip_address: '192.168.1.100',
        user_agent: 'Chrome/91.0',
        created_at: new Date(Date.now() - 3600000).toISOString(),
      }
    ];

    // フィルタリング（モック）
    let filteredLogs = mockLogs;
    if (action) {
      filteredLogs = filteredLogs.filter(log => log.action === action);
    }
    if (table_name) {
      filteredLogs = filteredLogs.filter(log => log.table_name === table_name);
    }
    if (user_id) {
      filteredLogs = filteredLogs.filter(log => log.user_id === user_id);
    }

    // ページネーション（モック）
    const total = filteredLogs.length;
    const startIndex = (page - 1) * limit;
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + limit);

    return NextResponse.json({
      logs: paginatedLogs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      message: '監査ログを取得しました（モックデータ）',
    });

  } catch (error) {
    console.error('Audit logs API error:', error);
    return NextResponse.json(
      {
        error: '監査ログ取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}