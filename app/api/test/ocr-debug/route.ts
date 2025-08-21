import { NextRequest, NextResponse } from 'next/server';
import { generateStructuredData } from '@/lib/ai/gemini-client';

// OCR構造化データ生成のデバッグ用エンドポイント
export async function POST(request: NextRequest) {
  try {
    const { extractedText, fileType, fileName } = await request.json();

    if (!extractedText) {
      return NextResponse.json(
        { error: 'extractedText is required' },
        { status: 400 }
      );
    }

    console.log('=== OCRデバッグテスト開始 ===');
    console.log('入力テキスト:', extractedText.substring(0, 200) + '...');
    console.log('ファイル種別:', fileType);
    console.log('ファイル名:', fileName);

    // 構造化データ生成をテスト
    const structuredData = await generateStructuredData(
      extractedText,
      fileType || 'inspection_report',
      fileName || 'test.pdf'
    );

    console.log('=== 構造化データ生成結果 ===');
    console.log('結果:', JSON.stringify(structuredData, null, 2));

    return NextResponse.json({
      success: true,
      input: {
        extractedText: extractedText.substring(0, 500) + '...',
        fileType: fileType || 'inspection_report',
        fileName: fileName || 'test.pdf'
      },
      result: structuredData,
      debug: {
        hasGrade: !!structuredData.grade,
        hasContainerNumbers: !!(structuredData.container_numbers && structuredData.container_numbers.length > 0),
        hasQuantity: !!structuredData.quantity,
        confidenceScore: structuredData.confidence_score,
        fieldCount: Object.keys(structuredData).length
      }
    });

  } catch (error) {
    console.error('OCRデバッグテストエラー:', error);
    return NextResponse.json(
      {
        error: 'OCRデバッグテスト中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : 'No stack trace'
      },
      { status: 500 }
    );
  }
}

// サンプルテキストでのテスト用
export async function GET() {
  const sampleText = `
検査成績表

品名: ステンレス鋼板
規格: SUS304
容器番号: 252096-252110
本数: 15本

寸法測定結果
項目 | 規格 | 実測値
A | 1250±5 | 1250.5
B | 850±3 | 850.2
C | 12±0.5 | 12.0

非破壊検査: 異常なし
外観検査: 良好
色調検査: 異常なし

発行日: 2024/01/15
`;

  try {
    const structuredData = await generateStructuredData(
      sampleText,
      'inspection_report',
      'sample.pdf'
    );

    return NextResponse.json({
      success: true,
      sampleText,
      result: structuredData,
      debug: {
        hasGrade: !!structuredData.grade,
        hasContainerNumbers: !!(structuredData.container_numbers && structuredData.container_numbers.length > 0),
        hasQuantity: !!structuredData.quantity,
        confidenceScore: structuredData.confidence_score
      }
    });

  } catch (error) {
    return NextResponse.json(
      {
        error: 'サンプルテスト中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
