import { NextResponse } from 'next/server';

export async function POST() {
  try {
    // ダミーテキストでOCR機能をテスト
    const dummyText = `
検査成績表

グレード: SUS304
容器番号: ABC123456, ABC123457, ABC123458
数量: 50本

寸法測定結果:
項目 | 規格 | 測定法 | 検査頻度 | 実測値 | 公差
外径 | 25.0 | ノギス | 全数 | 25.1 | ±0.2
内径 | 20.0 | ノギス | 全数 | 19.9 | ±0.2
長さ | 100.0 | メジャー | 抜取 | 100.5 | ±0.5

非破壊検査: 異常なし
外観: 良好
色調: 正常

製品名: ステンレスパイプ
材質: SUS304
発行日: 2025-01-16
`;

    // Gemini API テスト
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error: 'GEMINI_API_KEY が設定されていません',
          setup_instructions: [
            '1. Google AI Studio (https://aistudio.google.com/) でAPIキーを取得',
            '2. プロジェクトルートに .env.local ファイルを作成',
            '3. GEMINI_API_KEY=your_api_key_here を追加',
            '4. 開発サーバーを再起動'
          ]
        },
        { status: 400 }
      );
    }

    try {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

      const structuringPrompt = `
以下のテキストから構造化データを抽出し、JSON形式で返してください：

${dummyText}

以下の形式で返してください：
{
  "grade": "グレード（規格）",
  "container_numbers": ["容器番号の配列"],
  "quantity": "数量（本数）",
  "specifications": [
    {
      "item": "測定項目名",
      "specification": "規格",
      "method": "測定法", 
      "frequency": "検査頻度",
      "measured_value": "実測値",
      "tolerance": "公差"
    }
  ],
  "nondestructive_inspection": "非破壊検査結果",
  "appearance": "外観検査結果",
  "color_tone": "色調検査結果",
  "product_name": "品名",
  "material": "材質",
  "issue_date": "発行日"
}
`;

      const startTime = Date.now();
      const result = await model.generateContent(structuringPrompt);
      const response = await result.response;
      const structuredResponse = response.text();
      const processingTime = Date.now() - startTime;

      // JSONパース試行
      let parsedData;
      try {
        // レスポンスから JSON 部分を抽出
        const jsonMatch = structuredResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('JSONが見つかりません');
        }
      } catch (parseError) {
        return NextResponse.json({
          success: false,
          error: 'JSON解析エラー',
          raw_response: structuredResponse,
          parse_error: parseError instanceof Error ? parseError.message : 'Unknown parse error',
          processing_time: processingTime,
        }, { status: 200 });
      }

      return NextResponse.json({
        success: true,
        dummy_text: dummyText,
        extracted_data: parsedData,
        processing_time: processingTime,
        raw_response: structuredResponse,
        api_status: 'connected',
        confidence_score: 0.95, // ダミーデータなので高い信頼度
      }, { status: 200 });

    } catch (geminiError) {
      console.error('Gemini API error:', geminiError);
      
      return NextResponse.json({
        success: false,
        error: 'Gemini API エラー',
        details: geminiError instanceof Error ? geminiError.message : 'Unknown error',
        suggestions: [
          'APIキーが正しいか確認してください',
          'Gemini API の利用制限に達していないか確認してください',
          'ネットワーク接続を確認してください'
        ]
      }, { status: 500 });
    }

  } catch (error) {
    console.error('OCR dummy test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'OCR ダミーテストに失敗しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
