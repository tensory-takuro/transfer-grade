/**
 * OCR照合・転記完了後の自動判定API
 * 照合完了後に「未検査」→「正常」「異常」の自動判定を実行
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { 
  validateMultipleDimensionTolerances, 
  createToleranceValidationSummary,
  extractMeasurementsFromOCRData
} from '@/lib/validation/dimension-tolerance-validator';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface AutoJudgmentRequest {
  record_id: string;              // 検査記録ID
  force_execution?: boolean;      // 強制実行フラグ
}

interface ComparisonResult {
  item: string;
  ocr_value: string;
  master_value: string;
  is_match: boolean;
  confidence: number;
}

export async function POST(request: NextRequest) {
  try {
    const { record_id, force_execution = false }: AutoJudgmentRequest = await request.json();

    if (!record_id) {
      return NextResponse.json(
        { error: '検査記録IDが必要です' },
        { status: 400 }
      );
    }

    // 認証チェック
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    // 検査記録の取得
    const { data: record, error: recordError } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', record_id)
      .single();

    if (recordError || !record) {
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    // OCR処理完了チェック
    if (record.ocr_status !== 'completed' && !force_execution) {
      return NextResponse.json(
        { error: 'OCR処理が完了していません' },
        { status: 400 }
      );
    }

    console.log('自動判定開始:', record_id, record.product_grade);

    // 受入規格標準書の取得
    const { data: acceptanceStandard, error: standardError } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', record.product_grade)
      .eq('is_active', true)
      .single();

    if (standardError || !acceptanceStandard) {
      console.warn(`製品グレード「${record.product_grade}」の受入規格標準書が見つかりません`);
      return NextResponse.json(
        { error: '対応する受入規格標準書が見つかりません' },
        { status: 404 }
      );
    }

    // 照合結果の計算
    const comparisonResults = await performDataComparison(record, acceptanceStandard);
    
    // 寸法公差判定の実行
    let dimensionJudgment = 'uninspected';
    let toleranceResults = null;
    
    if (record.ocr_summary?.measurements) {
      try {
        const measurements = extractMeasurementsFromOCRData(record.ocr_summary);
        const validationResults = validateMultipleDimensionTolerances(
          measurements,
          acceptanceStandard
        );
        const summary = createToleranceValidationSummary(validationResults);
        
        toleranceResults = { validationResults, summary };
        
        // 寸法判定結果の決定
        if (summary.fail_count > 0) {
          dimensionJudgment = 'abnormal';
        } else if (summary.warning_count > 0) {
          dimensionJudgment = 'normal'; // 要注意でも正常扱い
        } else {
          dimensionJudgment = 'normal';
        }
        
        console.log('寸法公差判定結果:', {
          total: summary.total_dimensions,
          pass: summary.pass_count,
          fail: summary.fail_count,
          judgment: dimensionJudgment
        });
        
      } catch (toleranceError) {
        console.warn('寸法公差判定エラー:', toleranceError);
        dimensionJudgment = 'uninspected';
      }
    }

    // 非破壊・外観・色調検査の判定（OCRデータから）
    const ndtJudgment = determineInspectionJudgment(record.ocr_summary?.ndt_inspection_result);
    const appearanceJudgment = determineInspectionJudgment(record.ocr_summary?.appearance_inspection_result);
    const colorToneJudgment = determineInspectionJudgment(record.ocr_summary?.color_tone_inspection_result);

    // 検査記録の更新
    const updateData = {
      // 寸法検査結果（公差判定結果を反映）
      dimension_result_abnormal: dimensionJudgment === 'abnormal' ? true : 
                                dimensionJudgment === 'normal' ? false : null,
      
      // 非破壊・外観・色調検査結果
      ndt_result_abnormal: ndtJudgment === 'abnormal' ? true :
                          ndtJudgment === 'normal' ? false : null,
      appearance_result_abnormal: appearanceJudgment === 'abnormal' ? true :
                                 appearanceJudgment === 'normal' ? false : null,
      color_tone_result_abnormal: colorToneJudgment === 'abnormal' ? true :
                                 colorToneJudgment === 'normal' ? false : null,
      
      // 照合・転記完了状態の更新
      ocr_processed_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const { error: updateError } = await supabase
      .from('acceptance_inspection_records')
      .update(updateData)
      .eq('id', record_id);

    if (updateError) {
      throw updateError;
    }

    console.log('自動判定完了:', {
      dimension: dimensionJudgment,
      ndt: ndtJudgment,
      appearance: appearanceJudgment,
      color_tone: colorToneJudgment
    });

    return NextResponse.json({
      success: true,
      record_id,
      judgments: {
        dimension: dimensionJudgment,
        ndt: ndtJudgment,
        appearance: appearanceJudgment,
        color_tone: colorToneJudgment
      },
      comparison_results: comparisonResults,
      tolerance_results: toleranceResults,
      message: '自動判定が完了しました'
    });

  } catch (error: any) {
    console.error('自動判定エラー:', error);
    return NextResponse.json(
      { 
        error: '自動判定処理に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// データ照合処理
async function performDataComparison(record: any, acceptanceStandard: any): Promise<ComparisonResult[]> {
  const results: ComparisonResult[] = [];
  
  // 照合項目の定義
  const comparisonItems = [
    { 
      key: 'product_grade', 
      label: 'グレード',
      ocr_value: record.product_grade,
      master_value: acceptanceStandard.product_grade
    },
    { 
      key: 'dimension_drawing_no', 
      label: '寸法図面番号',
      ocr_value: record.dimension_drawing_no,
      master_value: acceptanceStandard.standard_dimension_drawing
    },
    { 
      key: 'assembly_drawing_no', 
      label: '組立図面番号',
      ocr_value: record.assembly_drawing_no,
      master_value: acceptanceStandard.standard_assembly_drawing
    },
    { 
      key: 'shell_material', 
      label: 'シェル材質',
      ocr_value: record.shell_material_spec,
      master_value: acceptanceStandard.shell_standard_material
    },
    { 
      key: 'shell_flange_a_material', 
      label: 'フランジA材質',
      ocr_value: record.shell_flange_a_material_spec,
      master_value: acceptanceStandard.shell_flange_standard_material
    },
    { 
      key: 'shell_flange_b_material', 
      label: 'フランジB材質',
      ocr_value: record.shell_flange_b_material_spec,
      master_value: acceptanceStandard.shell_flange_standard_material
    },
    { 
      key: 'cover_ring_material', 
      label: 'カバーリング材質',
      ocr_value: record.cover_ring_material_spec,
      master_value: acceptanceStandard.cover_ring_standard_material
    }
  ];
  
  for (const item of comparisonItems) {
    const isMatch = compareValues(item.ocr_value, item.master_value);
    const confidence = calculateComparisonConfidence(item.ocr_value, item.master_value);
    
    results.push({
      item: item.label,
      ocr_value: item.ocr_value || '',
      master_value: item.master_value || '',
      is_match: isMatch,
      confidence
    });
  }
  
  return results;
}

// 値の比較
function compareValues(ocrValue: string | null, masterValue: string | null): boolean {
  if (!ocrValue || !masterValue) return false;
  
  const normalizedOcr = ocrValue.trim().toLowerCase();
  const normalizedMaster = masterValue.trim().toLowerCase();
  
  // 完全一致
  if (normalizedOcr === normalizedMaster) return true;
  
  // 部分一致（材質コードなど）
  if (normalizedOcr.includes(normalizedMaster) || normalizedMaster.includes(normalizedOcr)) {
    return true;
  }
  
  return false;
}

// 比較信頼度の計算
function calculateComparisonConfidence(ocrValue: string | null, masterValue: string | null): number {
  if (!ocrValue || !masterValue) return 0;
  
  const normalizedOcr = ocrValue.trim().toLowerCase();
  const normalizedMaster = masterValue.trim().toLowerCase();
  
  if (normalizedOcr === normalizedMaster) return 1.0;
  
  // 部分一致の場合の信頼度計算
  const similarity = calculateStringSimilarity(normalizedOcr, normalizedMaster);
  return Math.max(0.1, similarity);
}

// 文字列類似度計算（簡易版）
function calculateStringSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  if (longer.length === 0) return 1.0;
  
  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

// レーベンシュタイン距離計算
function levenshteinDistance(str1: string, str2: string): number {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}

// 検査結果の判定
function determineInspectionJudgment(result: string | null): 'uninspected' | 'normal' | 'abnormal' {
  if (!result) return 'uninspected';
  
  const cleanResult = result.trim().toLowerCase();
  
  // 正常を示すキーワード
  const normalKeywords = ['良好', '正常', '異常なし', '適合', 'ok', '無'];
  // 異常を示すキーワード
  const abnormalKeywords = ['異常', '不良', '不適合', 'ng', '有'];
  
  // 「異常（無・有）」形式の特別処理
  if (cleanResult.includes('異常') && cleanResult.includes('無')) {
    return 'normal';
  }
  if (cleanResult.includes('異常') && cleanResult.includes('有')) {
    return 'abnormal';
  }
  
  // 通常のキーワード判定
  if (normalKeywords.some(keyword => cleanResult.includes(keyword))) {
    return 'normal';
  }
  
  if (abnormalKeywords.some(keyword => cleanResult.includes(keyword))) {
    return 'abnormal';
  }
  
  return 'uninspected';
}
