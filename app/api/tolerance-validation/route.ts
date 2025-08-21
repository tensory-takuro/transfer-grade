/**
 * 寸法公差判定API
 * 検査成績表の実測値と受入規格標準書の公差を比較して合否判定を行う
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { 
  validateMultipleDimensionTolerances, 
  createToleranceValidationSummary,
  extractMeasurementsFromOCRData,
  formatToleranceValidationResult
} from '@/lib/validation/dimension-tolerance-validator';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface ToleranceValidationRequest {
  product_grade: string;  // 製品グレード
  measurements: Array<{   // 実測値データ
    dimension: string;    // A, B, C等
    measured_value: number;
    unit: string;
  }>;
  ocr_data?: any;        // OCRデータから自動抽出する場合
}

export async function POST(request: NextRequest) {
  try {
    const { product_grade, measurements, ocr_data }: ToleranceValidationRequest = await request.json();

    if (!product_grade) {
      return NextResponse.json(
        { error: '製品グレードが必要です' },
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

    // 受入規格標準書の取得
    const { data: acceptanceStandard, error: standardError } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', product_grade)
      .eq('is_active', true)
      .single();

    if (standardError || !acceptanceStandard) {
      return NextResponse.json(
        { error: `製品グレード「${product_grade}」の受入規格標準書が見つかりません` },
        { status: 404 }
      );
    }

    // 測定値データの準備
    let measurementData = measurements || [];
    
    // OCRデータから測定値を自動抽出する場合
    if (ocr_data && measurementData.length === 0) {
      measurementData = extractMeasurementsFromOCRData(ocr_data);
      console.log('OCRデータから抽出された測定値:', measurementData.length, '件');
    }

    if (measurementData.length === 0) {
      return NextResponse.json(
        { error: '測定値データが提供されていません' },
        { status: 400 }
      );
    }

    // 公差判定実行
    console.log(`公差判定開始: ${product_grade}, 測定値: ${measurementData.length}件`);
    
    const validationResults = validateMultipleDimensionTolerances(
      measurementData,
      acceptanceStandard
    );

    // サマリー作成
    const summary = createToleranceValidationSummary(validationResults);

    // ログ出力
    console.log('公差判定結果:');
    validationResults.forEach(result => {
      console.log(formatToleranceValidationResult(result));
    });

    console.log('判定サマリー:', {
      total: summary.total_dimensions,
      pass: summary.pass_count,
      fail: summary.fail_count,
      warning: summary.warning_count,
      overall: summary.overall_status,
      pass_rate: summary.pass_rate
    });

    return NextResponse.json({
      success: true,
      product_grade,
      acceptance_standard: {
        id: acceptanceStandard.id,
        product_grade: acceptanceStandard.product_grade,
        version: acceptanceStandard.version
      },
      validation_results: validationResults,
      summary,
      measurement_count: measurementData.length,
      message: `${summary.total_dimensions}件の寸法を判定しました。合格: ${summary.pass_count}件、不合格: ${summary.fail_count}件、要注意: ${summary.warning_count}件`
    });

  } catch (error: any) {
    console.error('公差判定エラー:', error);
    return NextResponse.json(
      { 
        error: '公差判定処理に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// 特定の寸法のみの判定
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const product_grade = url.searchParams.get('product_grade');
    const dimension = url.searchParams.get('dimension');
    const measured_value = url.searchParams.get('measured_value');

    if (!product_grade || !dimension || !measured_value) {
      return NextResponse.json(
        { error: 'product_grade, dimension, measured_valueが必要です' },
        { status: 400 }
      );
    }

    // 受入規格標準書の取得
    const { data: acceptanceStandard, error: standardError } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', product_grade)
      .eq('is_active', true)
      .single();

    if (standardError || !acceptanceStandard) {
      return NextResponse.json(
        { error: `製品グレード「${product_grade}」の受入規格標準書が見つかりません` },
        { status: 404 }
      );
    }

    // 単一寸法の判定
    const measurementData = [{
      dimension,
      measured_value: parseFloat(measured_value),
      unit: 'mm'
    }];

    const validationResults = validateMultipleDimensionTolerances(
      measurementData,
      acceptanceStandard
    );

    if (validationResults.length === 0) {
      return NextResponse.json(
        { error: `${dimension}寸法のマスタデータが見つかりません` },
        { status: 404 }
      );
    }

    const result = validationResults[0];
    console.log('単一寸法判定:', formatToleranceValidationResult(result));

    return NextResponse.json({
      success: true,
      product_grade,
      dimension,
      measured_value: parseFloat(measured_value),
      result,
      message: `${dimension}寸法: ${result.message}`
    });

  } catch (error: any) {
    console.error('単一寸法判定エラー:', error);
    return NextResponse.json(
      { 
        error: '寸法判定処理に失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}
