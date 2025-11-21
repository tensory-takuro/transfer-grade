import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// システム設定の取得（一時的にモックデータを返す）
export async function GET(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    // モックデータを返す（データベーステーブルが存在しないため）
    const mockConfigs = {
      general: [
        { key: 'system_name', value: '受入検査自動化システム', is_sensitive: false, data_type: 'string' },
        { key: 'max_file_size', value: '10MB', is_sensitive: false, data_type: 'string' }
      ],
      ai: [
        { key: 'llm_model', value: 'gemini-2.5-flash', is_sensitive: false, data_type: 'string' },
        { key: 'validation_threshold', value: '0.8', is_sensitive: false, data_type: 'number' }
      ]
    };

    return NextResponse.json({
      configs: mockConfigs,
      message: 'システム設定を取得しました（モックデータ）',
    });

  } catch (error) {
    console.error('System config API error:', error);
    return NextResponse.json(
      {
        error: 'システム設定取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// システム設定の更新（一時的にモックレスポンスを返す）
export async function PUT(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    const { category, key, value, data_type, is_sensitive } = await request.json();

    // モックレスポンス（実際には更新処理は実行されない）
    return NextResponse.json({
      message: 'システム設定が更新されました（モックレスポンス）',
      updated: { category, key, value, data_type, is_sensitive },
    });

  } catch (error) {
    console.error('System config update error:', error);
    return NextResponse.json(
      {
        error: 'システム設定更新中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}