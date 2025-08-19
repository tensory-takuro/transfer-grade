import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 検証ルールの取得（一時的にモックデータを返す）
export async function GET(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    // モックデータを返す（データベーステーブルが存在しないため）
    const mockRules = [
      {
        id: '1',
        rule_name: '検査基準チェック',
        rule_type: 'inspection_criteria',
        conditions: { min_score: 0.8 },
        actions: { alert: true },
        is_active: true,
        priority: 1,
      },
      {
        id: '2',
        rule_name: 'ファイル形式検証',
        rule_type: 'file_validation',
        conditions: { allowed_types: ['pdf', 'image'] },
        actions: { reject: true },
        is_active: true,
        priority: 2,
      }
    ];

    return NextResponse.json({
      rules: mockRules,
      total: mockRules.length,
      message: '検証ルールを取得しました（モックデータ）',
    });

  } catch (error) {
    console.error('Validation rules API error:', error);
    return NextResponse.json(
      {
        error: '検証ルール取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 検証ルールの作成（一時的にモックレスポンスを返す）
export async function POST(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    const ruleData = await request.json();

    return NextResponse.json({
      message: '検証ルールが作成されました（モックレスポンス）',
      rule: { ...ruleData, id: Date.now().toString() },
    }, { status: 201 });

  } catch (error) {
    console.error('Validation rule creation error:', error);
    return NextResponse.json(
      {
        error: '検証ルール作成中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 検証ルールの更新（一時的にモックレスポンスを返す）
export async function PUT(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }

    const ruleData = await request.json();

    return NextResponse.json({
      message: '検証ルールが更新されました（モックレスポンス）',
      rule: ruleData,
    });

  } catch (error) {
    console.error('Validation rule update error:', error);
    return NextResponse.json(
      {
        error: '検証ルール更新中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}