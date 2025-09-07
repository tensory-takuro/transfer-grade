import React from 'react';
import { NextRequest, NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { InspectionReportPDF } from '@/components/pdf/inspection-report-pdf';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { supabase } from '@/lib/supabase/client';

// シンプルなPDFコンポーネント（フォールバック用）
const createSimplePDF = (data: any) => {
  const styles = StyleSheet.create({
    page: {
      flexDirection: 'column',
      backgroundColor: '#FFFFFF',
      padding: 30,
      fontSize: 12,
    },
    title: {
      fontSize: 18,
      marginBottom: 20,
      textAlign: 'center',
    },
    section: {
      marginBottom: 15,
    },
  });

  return React.createElement(Document, {},
    React.createElement(Page, { size: "A4", style: styles.page },
      React.createElement(Text, { style: styles.title }, "受入検査記録表"),
      
      React.createElement(View, { style: styles.section },
        React.createElement(Text, {}, `記録番号: ${data.recordNo}`),
        React.createElement(Text, {}, `生成日: ${data.generatedDate}`),
        React.createElement(Text, {}, `判定結果: ${data.judgmentResult}`)
      ),

      React.createElement(View, { style: styles.section },
        React.createElement(Text, {}, "基本情報:"),
        React.createElement(Text, {}, `製品グレード: ${data.basicInfo.standardGrade}`),
        React.createElement(Text, {}, `容器番号: ${data.basicInfo.containerSerialNo}`),
        React.createElement(Text, {}, `数量: ${data.basicInfo.quantity}`),
        React.createElement(Text, {}, `検査員: ${data.basicInfo.inspectorName}`),
        React.createElement(Text, {}, `検査日: ${data.basicInfo.inspectionDate}`)
      ),

      React.createElement(View, { style: styles.section },
        React.createElement(Text, {}, "検査結果:"),
        React.createElement(Text, {}, `寸法検査: ${data.inspectionResults.dimension.status}`),
        React.createElement(Text, {}, `非破壊検査: ${data.inspectionResults.ndt.status}`),
        React.createElement(Text, {}, `外観検査: ${data.inspectionResults.appearance.status}`),
        React.createElement(Text, {}, `色調検査: ${data.inspectionResults.colorTone.status}`)
      )
    )
  );
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    console.log('=== PDF生成API開始 ===');
    console.log('レコードID:', resolvedParams.id);

    const recordId = resolvedParams.id;

    // 認証チェック（デバッグ用に一時的に無効化）
    const authHeader = request.headers.get('authorization');
    console.log('認証ヘッダー確認:', { hasAuthHeader: !!authHeader, authHeader: authHeader?.substring(0, 50) + '...' });
    
    if (!authHeader) {
      console.log('認証トークンなし - デバッグ用に続行');
      // デバッグ用: 認証チェックを一時的にスキップ
      // return NextResponse.json(
      //   { error: '認証トークンが必要です' },
      //   { status: 401 }
      // );
    }

    // デバッグ用: モックデータを使用
    console.log('デバッグ: モックデータを使用してPDF生成をテスト');
    
    const record = {
      id: recordId,
      record_title: 'NM-810FC 受入検査記録 #テスト',
      product_grade: 'NM-810FC',
      container_serial_no: '252296',
      quantity: 10,
      inspection_date: '2025-01-26',
      inspector_name: 'テスト検査員',
      dimension_result_abnormal: false,
      ndt_result_abnormal: false,
      appearance_result_abnormal: false,
      color_tone_result_abnormal: false,
      dimension_drawing_no: 'D-001',
      assembly_drawing_no: 'A-001',
      ai_judgment_result: {
        status: 'pass',
        message: '全ての検査項目が正常です（テスト）',
        timestamp: new Date().toISOString(),
        hasAbnormal: false,
        canExportPDF: true,
        missingFields: [],
        abnormalFields: []
      }
    };
    
    console.log('モックレコード準備完了:', { recordId: record.id, title: record.record_title });

    // AI判定結果がない場合はデフォルト値を設定（デモ対応）
    let aiJudgmentResult = record.ai_judgment_result;
    if (!aiJudgmentResult) {
      console.log('AI判定結果がないため、デモ用のデフォルト値を設定');
      aiJudgmentResult = {
        status: 'incomplete',
        message: 'AI判定未実行（デモ出力）',
        timestamp: new Date().toISOString(),
        hasAbnormal: false,
        canExportPDF: true,
        missingFields: [],
        abnormalFields: []
      };
    }

    // デモ用: PDF出力を常に許可
    console.log('PDF出力処理開始 - デモモード対応');

    // PDFデータを準備
    const pdfData = {
      // 基本情報
      recordNo: record.record_title || record.id,
      generatedDate: new Date().toLocaleDateString('ja-JP'),
      judgmentResult: aiJudgmentResult.status,
      
      // 基本情報セクション（新スキーマに対応）
      basicInfo: {
        receiptDate: record.inspection_date || '', // 検査日を受入日として使用
        productName: record.product_grade || '', // 製品グレードを製品名として使用
        standardGrade: record.product_grade || '',
        inspectedGrade: record.product_grade || '',
        quantity: record.quantity || 0,
        inspectorName: record.inspector_name || '',
        inspectionDate: record.inspection_date || '',
        containerSerialNo: record.container_serial_no || '',
        dimensionDrawingNo: record.dimension_drawing_no || '',
        assemblyDrawingNo: record.assembly_drawing_no || ''
      },
      
      // 検査結果セクション
      inspectionResults: {
        dimension: {
          status: record.dimension_result_abnormal === null ? 'uninspected' : 
                  record.dimension_result_abnormal ? 'abnormal' : 'normal',
          abnormal: record.dimension_result_abnormal
        },
        ndt: {
          status: record.ndt_result_abnormal === null ? 'uninspected' : 
                  record.ndt_result_abnormal ? 'abnormal' : 'normal',
          abnormal: record.ndt_result_abnormal
        },
        appearance: {
          status: record.appearance_result_abnormal === null ? 'uninspected' : 
                  record.appearance_result_abnormal ? 'abnormal' : 'normal',
          abnormal: record.appearance_result_abnormal
        },
        colorTone: {
          status: record.color_tone_result_abnormal === null ? 'uninspected' : 
                  record.color_tone_result_abnormal ? 'abnormal' : 'normal',
          abnormal: record.color_tone_result_abnormal
        }
      },
      
      // 部品情報（ミルシート関連）
      partsInfo: {
        shell: {
          manufacturingNo: (record as any).shell_manufacturing_no || '',
          materialSpec: (record as any).shell_material_spec || '',
          consistency: (record as any).shell_material_consistency
        },
        shellFlangeA: {
          manufacturingNo: (record as any).shell_flange_a_manufacturing_no || '',
          materialSpec: (record as any).shell_flange_a_material_spec || '',
          consistency: (record as any).shell_flange_a_material_consistency
        },
        shellFlangeB: {
          manufacturingNo: (record as any).shell_flange_b_manufacturing_no || '',
          materialSpec: (record as any).shell_flange_b_material_spec || '',
          consistency: (record as any).shell_flange_b_material_consistency
        },
        coverRing: {
          manufacturingNo: (record as any).cover_ring_manufacturing_no || '',
          materialSpec: (record as any).cover_ring_material_spec || '',
          consistency: (record as any).cover_ring_material_consistency
        }
      },
      
      // AI判定結果
      aiJudgment: aiJudgmentResult,
      
      // 承認情報
      approval: {
        status: (record as any).approval_status || 'pending',
        approvedBy: (record as any).approved_by || '',
        approvedAt: (record as any).approved_at || '',
        rejectionReason: (record as any).rejection_reason || ''
      },
      
      // 添付ファイル情報
      attachedFiles: {
        inspectionReport: (record as any).inspection_report?.filename || '',
        millSheet: (record as any).mill_sheet?.filename || '',
        materialReport: (record as any).material_report?.filename || ''
      }
    };

    // PDF生成
    console.log('PDF生成開始:', {
      recordId,
      recordTitle: record.record_title,
      hasAiJudgment: !!aiJudgmentResult,
      dataKeys: Object.keys(pdfData)
    });
    
    let pdfBuffer;
    
    // デバッグ用: 最も基本的なPDF生成
    console.log('デバッグ: 最も基本的なPDF生成を試行...');
    try {
      const basicPDF = React.createElement(Document, {},
        React.createElement(Page, { size: "A4", style: { padding: 30 } },
          React.createElement(Text, { style: { fontSize: 16, marginBottom: 10 } }, "検査記録PDF"),
          React.createElement(Text, {}, `レコードID: ${record.id}`),
          React.createElement(Text, {}, `製品グレード: ${record.product_grade}`),
          React.createElement(Text, {}, `容器番号: ${record.container_serial_no}`),
          React.createElement(Text, {}, `生成日時: ${new Date().toLocaleString('ja-JP')}`)
        )
      );
      
      pdfBuffer = await renderToBuffer(basicPDF);
      console.log('基本PDF生成成功:', pdfBuffer.length, 'bytes');
    } catch (basicError) {
      console.error('基本PDF生成エラー:', basicError);
      console.error('基本PDFエラー詳細:', {
        name: basicError instanceof Error ? basicError.name : 'Unknown',
        message: basicError instanceof Error ? basicError.message : 'Unknown error',
        stack: basicError instanceof Error ? basicError.stack : 'No stack trace'
      });
      throw new Error(`PDF生成に失敗しました: ${basicError instanceof Error ? basicError.message : 'Unknown'}`);
    }

    // ファイル名生成
    const filename = `inspection_record_${record.record_title || record.id}_${new Date().toISOString().split('T')[0]}.pdf`;

    // 監査ログ記録（デバッグ用に一時的に無効化）
    console.log('監査ログ記録をスキップ（デバッグモード）:', { filename, status: aiJudgmentResult.status });

    return new Response(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });

  } catch (error) {
    console.error('=== PDF生成API エラー ===');
    console.error('エラーオブジェクト:', error);
    console.error('エラー詳細:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
      type: typeof error,
      constructor: error?.constructor?.name
    });
    
    return NextResponse.json(
      { 
        error: 'PDF生成に失敗しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        errorType: error instanceof Error ? error.name : typeof error
      },
      { status: 500 }
    );
  }
}
