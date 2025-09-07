/**
 * マスタデータの個別操作API（取得・更新・削除）
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { AcceptanceStandard } from '@/lib/types/database-tables';

// 個別マスタデータの取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    if (!id) {
      return NextResponse.json(
        { error: 'マスタデータIDが必要です' },
        { status: 400 }
      );
    }

    // Supabaseクライアントの作成（認証付き）
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      return NextResponse.json(
        { error: 'マスタデータが見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data
    });

  } catch (error: any) {
    console.error('マスタデータ取得エラー:', error);
    return NextResponse.json(
      { 
        error: 'マスタデータの取得に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// マスタデータの削除
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    if (!id) {
      return NextResponse.json(
        { error: 'マスタデータIDが必要です' },
        { status: 400 }
      );
    }

    // Supabaseクライアントの作成（認証付き）
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    console.log('削除API開始:', id);

    // 削除前にマスタデータの存在確認
    const { data: existingData, error: checkError } = await supabase
      .from('acceptance_standards')
      .select('id, product_grade, version')
      .eq('id', id)
      .single();

    if (checkError || !existingData) {
      return NextResponse.json(
        { error: 'マスタデータが見つかりません' },
        { status: 404 }
      );
    }

    // 使用中チェック：このマスタデータを参照している検査記録があるかチェック
    const { data: usageCheck, error: usageError } = await supabase
      .from('acceptance_inspection_records')
      .select('id, record_title')
      .eq('product_grade', (existingData as any).product_grade)
      .limit(5);

    if (usageError) {
      console.warn('使用中チェックエラー:', usageError);
    }

    const isInUse = usageCheck && usageCheck.length > 0;

    if (isInUse) {
      return NextResponse.json({
        success: false,
        error: 'このマスタデータは検査記録で使用中のため削除できません',
        in_use: true,
        usage_count: usageCheck.length,
        sample_records: usageCheck.map(record => record.record_title).slice(0, 3)
      }, { status: 409 }); // Conflict
    }

    // 削除実行（論理削除）
    const { error: deleteError } = await supabase
      .from('acceptance_standards')
      .update({
        is_active: false,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', id);

    if (deleteError) {
      throw deleteError;
    }

        console.log('マスタデータ削除完了:', existingData.product_grade, 'v' + existingData.version);

    return NextResponse.json({
      success: true,
      deleted_data: {
        id: existingData.id,
        product_grade: existingData.product_grade,
        version: existingData.version
      },
      message: `マスタデータ「${existingData.product_grade}」を削除しました`
    }, { 
      status: 200,
      headers: {
        'Content-Type': 'application/json'
      }
    });

  } catch (error: any) {
    console.error('マスタデータ削除エラー:', error);
    return NextResponse.json(
      { 
        error: 'マスタデータの削除に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// マスタデータの更新
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;
    const updateData = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'マスタデータIDが必要です' },
        { status: 400 }
      );
    }

    // Supabaseクライアントの作成（認証付き）
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    // 更新実行
    const { data, error } = await supabase
      .from('acceptance_standards')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      data,
      message: `マスタデータ「${(data as any).product_grade}」を更新しました`
    });

  } catch (error: any) {
    console.error('マスタデータ更新エラー:', error);
    return NextResponse.json(
      { 
        error: 'マスタデータの更新に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}
