import { NextResponse } from 'next/server';
import { validateInspectionData } from '@/lib/ai/gemini-llm';

export async function POST() {
  try {
    // ダミーのOCR抽出データでLLM検証をテスト
    const dummyExtractedData = {
      grade: "SUS304",
      container_numbers: ["ABC123456", "ABC123457", "ABC123458"],
      quantity: "50本",
      specifications: [
        {
          item: "外径",
          specification: "25.0",
          method: "ノギス",
          frequency: "全数",
          measured_value: "25.1",
          tolerance: "±0.2"
        },
        {
          item: "内径", 
          specification: "20.0",
          method: "ノギス",
          frequency: "全数",
          measured_value: "19.9",
          tolerance: "±0.2"
        },
        {
          item: "長さ",
          specification: "100.0",
          method: "メジャー",
          frequency: "抜取",
          measured_value: "100.5",
          tolerance: "±0.5"
        }
      ],
      nondestructive_inspection: "異常なし",
      appearance: "良好",
      color_tone: "正常",
      product_name: "ステンレスパイプ",
      material: "SUS304",
      issue_date: "2025-01-16"
    };

    // LLM API テスト
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error: 'GEMINI_API_KEY が設定されていません',
          setup_instructions: [
            '1. Google AI Studio (https://aistudio.google.com/) でAPIキーを取得',
            '2. プロジェクトルートに .env.local ファイルを作成',
            '3. GEMINI_API_KEY=your_api_key_here を追加',
            '4. 開発サーバーを再起動'
          ],
          dummy_data: dummyExtractedData
        },
        { status: 400 }
      );
    }

    try {
      const startTime = Date.now();
      const validationResult = await validateInspectionData(
        dummyExtractedData,
        'inspection_report'
      );
      const processingTime = Date.now() - startTime;

      return NextResponse.json({
        success: true,
        dummy_extracted_data: dummyExtractedData,
        validation_result: validationResult,
        processing_time: processingTime,
        api_status: 'connected',
        test_summary: {
          overall_judgment: validationResult.passFailJudgment,
          overall_score: validationResult.overallScore,
          critical_issues_count: validationResult.criticalIssues.length,
          recommendations_count: validationResult.recommendations.length,
          validation_items_passed: Object.values(validationResult.validationDetails).filter(
            (detail: any) => detail.status === 'pass'
          ).length,
          validation_items_total: Object.keys(validationResult.validationDetails).length,
        }
      }, { status: 200 });

    } catch (llmError) {
      console.error('LLM API error:', llmError);
      
      return NextResponse.json({
        success: false,
        error: 'LLM API エラー',
        details: llmError instanceof Error ? llmError.message : 'Unknown error',
        dummy_data: dummyExtractedData,
        suggestions: [
          'APIキーが正しいか確認してください',
          'Gemini API の利用制限に達していないか確認してください',
          'ネットワーク接続を確認してください',
          'モデル名 "gemini-2.0-flash-exp" が利用可能か確認してください'
        ]
      }, { status: 500 });
    }

  } catch (error) {
    console.error('LLM dummy test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'LLM ダミーテストに失敗しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
