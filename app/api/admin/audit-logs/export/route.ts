import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// CSV エクスポート（一時的にモックデータを返す）
export async function GET(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    // モックCSVデータを生成
    const csvData = [
      'ID,ユーザーID,アクション,テーブル名,レコードID,作成日時',
      '1,' + authResult.user.id + ',create,receipt_inspection_records,rec_001,' + new Date().toISOString(),
      '2,' + authResult.user.id + ',update,receipt_inspection_records,rec_001,' + new Date(Date.now() - 3600000).toISOString(),
    ].join('\n');

    // CSVファイルとして返す
    return new NextResponse(csvData, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="audit-logs-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    });

  } catch (error) {
    console.error('Audit logs export error:', error);
    return NextResponse.json(
      {
        error: '監査ログエクスポート中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}