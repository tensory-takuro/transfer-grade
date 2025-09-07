/**
 * マスタデータ削除API（簡易版）
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { AcceptanceStandard } from '@/lib/types/database-tables';

export async function POST(request: NextRequest) {
  try {
    const { master_id } = await request.json();

    if (!master_id) {
      return NextResponse.json(
        { error: 'マスタデータIDが必要です' },
        { status: 400 }
      );
    }

    console.log('削除API開始:', master_id);

    // Supabaseクライアントの作成
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    // 削除前にマスタデータの存在確認
    const { data: existingData, error: checkError } = await supabase
      .from('acceptance_standards')
      .select('id, product_grade, version')
      .eq('id', master_id)
      .single();

    if (checkError || !existingData) {
      console.error('マスタデータ確認エラー:', checkError);
      return NextResponse.json(
        { error: 'マスタデータが見つかりません' },
        { status: 404 }
      );
    }

    console.log('削除対象確認:', existingData.product_grade);

    // 使用中チェック
    const { data: usageCheck, error: usageError } = await supabase
      .from('acceptance_inspection_records')
      .select('id, record_title')
      .eq('product_grade', existingData.product_grade)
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
      }, { status: 409 });
    }

    // 削除実行（論理削除）
    console.log('論理削除実行中...');
    const { error: deleteError } = await supabase
      .from('acceptance_standards')
      .update({
        is_active: false,
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', master_id);

    if (deleteError) {
      console.error('削除実行エラー:', deleteError);
      throw deleteError;
    }

    console.log('マスタデータ削除完了:', (existingData as any).product_grade);

    return NextResponse.json({
      success: true,
      deleted_data: {
        id: existingData.id,
        product_grade: existingData.product_grade,
        version: existingData.version
      },
      message: `マスタデータ「${existingData.product_grade}」を削除しました`
    });

  } catch (error: any) {
    console.error('マスタデータ削除API エラー:', error);
    return NextResponse.json(
      { 
        error: 'マスタデータの削除に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}
