import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

interface MaterialMatchingRequest {
  material_spec?: string;
  material_grade?: string;
  manufacturing_no?: string;
}

// 材質照合API
export async function POST(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const body: MaterialMatchingRequest = await request.json();
    const { material_spec, material_grade, manufacturing_no } = body;

    // 材質照合ロジック
    let matchResult = false;
    let matchDetails = '';
    let standardMaterial = null;

    // 1. 受入規格標準書から該当する材質を検索
    if (material_grade) {
      const { data: standards, error: standardsError } = await supabase
        .from('acceptance_standards')
        .select('*')
        .or(`shell_standard_material.ilike.%${material_grade}%,shell_flange_standard_material.ilike.%${material_grade}%,cover_ring_standard_material.ilike.%${material_grade}%`)
        .eq('is_active', true);

      if (standardsError) {
        console.error('受入規格標準書検索エラー:', standardsError);
      } else if (standards && standards.length > 0) {
        standardMaterial = standards[0];
        
        // 材質グレードの照合
        const shellMatch = standardMaterial.shell_standard_material?.includes(material_grade);
        const flangeMatch = standardMaterial.shell_flange_standard_material?.includes(material_grade);
        const coverMatch = standardMaterial.cover_ring_standard_material?.includes(material_grade);
        
        if (shellMatch || flangeMatch || coverMatch) {
          matchResult = true;
          matchDetails = `標準材質と一致しました（${shellMatch ? 'シェル' : flangeMatch ? 'フランジ' : 'カバーリング'}）`;
        } else {
          matchDetails = '標準材質との一致が見つかりませんでした';
        }
      } else {
        matchDetails = '該当する受入規格標準書が見つかりませんでした';
      }
    }

    // 2. マスタデータから材質情報を検索
    if (!matchResult && (material_spec || material_grade)) {
      const searchTerm = material_spec || material_grade;
      const { data: masterData, error: masterError } = await supabase
        .from('master_data')
        .select('*')
        .eq('category', 'materials')
        .or(`key.ilike.%${searchTerm}%,value.ilike.%${searchTerm}%`);

      if (masterError) {
        console.error('マスタデータ検索エラー:', masterError);
      } else if (masterData && masterData.length > 0) {
        matchResult = true;
        matchDetails = `マスタデータに登録されている材質と一致しました（${masterData[0].key}）`;
      } else if (!standardMaterial) {
        matchDetails = 'マスタデータに該当する材質が見つかりませんでした';
      }
    }

    // 3. 結果をデータベースに記録（材料検査成績表テーブルを更新）
    if (manufacturing_no) {
      const { error: updateError } = await supabase
        .from('material_inspection_reports')
        .update({
          product_spec: material_spec,
          updated_at: new Date().toISOString(),
        })
        .eq('manufacturing_no', manufacturing_no);

      if (updateError) {
        console.error('材料検査成績表更新エラー:', updateError);
      }
    }

    // 監査ログの記録
    await supabase
      .from('audit_logs')
      .insert({
        user_id: user.id,
        action: 'material_matching',
        table_name: 'material_inspection_reports',
        new_values: {
          material_spec,
          material_grade,
          manufacturing_no,
          match_result: matchResult,
          match_details: matchDetails,
        },
      });

    return NextResponse.json({
      match_result: matchResult,
      details: matchDetails,
      standard_material: standardMaterial,
      searched_terms: {
        material_spec,
        material_grade,
        manufacturing_no,
      },
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('材質照合API エラー:', error);
    return NextResponse.json(
      {
        error: '材質照合中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
