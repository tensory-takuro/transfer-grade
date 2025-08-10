import { GoogleGenerativeAI } from '@google/generative-ai';

// Geminiクライアントの初期化
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Vision-Pro モデルを使用（OCRに最適化）
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

export interface OCRResult {
  extractedText: string;
  confidence: number;
  processing_time: number;
  error?: string;
}

export interface StructuredData {
  // 検査成績表から抽出される項目
  grade?: string;
  container_numbers?: string[];
  quantity?: number;
  dimension_drawing_no?: string;
  assembly_part_drawing_no?: string;
  specifications?: Array<{
    item: string;
    specification: string;
    method: string;
    frequency: string;
    measured_value: string;
    tolerance: string;
  }>;
  nondestructive_inspection?: string;
  appearance?: string;
  color_tone?: string;
  product_name?: string;
  material?: string;
  issue_date?: string;
  
  // ミルシート一覧から抽出される項目
  mill_sheet_grade?: string;
  mill_sheet_containers?: Array<{
    certificate_no: string;
    part_type: string; // SHELL, SHELL FRANGE-A, etc.
  }>;
  
  // 材料検査成績表から抽出される項目
  material_grade?: string;
  
  confidence_score: number;
  extraction_timestamp: string;
}

/**
 * PDF/画像ファイルからテキストを抽出する
 */
export async function extractTextFromFile(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<OCRResult> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: fileBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // OCR用のプロンプト（日本語対応）
    const prompt = `
このファイルから、すべてのテキストを正確に抽出してください。
特に以下の点に注意してください：

1. 日本語・英語・数字すべてを正確に読み取る
2. 表形式のデータは構造を保持する
3. 小さい文字や薄い文字も見逃さない
4. 手書き文字も可能な限り読み取る
5. 文字が不明瞭な場合は [不明瞭] と表記する

抽出したテキストをそのまま返してください。追加の説明は不要です。
`;

    // Gemini API呼び出し
    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const extractedText = response.text();

    const processingTime = Date.now() - startTime;

    // 信頼度の計算（簡易的）
    const confidence = calculateConfidence(extractedText, fileName);

    return {
      extractedText,
      confidence,
      processing_time: processingTime,
    };

  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error('OCR extraction error:', error);
    
    return {
      extractedText: '',
      confidence: 0,
      processing_time: processingTime,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * 抽出されたテキストから構造化データを生成する
 */
export async function generateStructuredData(
  extractedText: string,
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  fileName: string
): Promise<StructuredData> {
  try {
    // ファイル種別に応じた構造化プロンプト
    const structuringPrompt = getStructuringPrompt(fileType, extractedText);
    
    const result = await model.generateContent(structuringPrompt);
    const response = await result.response;
    const structuredResponse = response.text();

    // JSONパース試行
    try {
      const parsedData = JSON.parse(structuredResponse);
      return {
        ...parsedData,
        confidence_score: calculateStructuringConfidence(parsedData, fileType),
        extraction_timestamp: new Date().toISOString(),
      };
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      // フォールバック: 基本的な構造化データを返す
      return createFallbackStructuredData(extractedText, fileType);
    }

  } catch (error) {
    console.error('Structuring error:', error);
    return createFallbackStructuredData(extractedText, fileType);
  }
}

/**
 * ファイル種別に応じた構造化プロンプトを生成
 */
function getStructuringPrompt(
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  extractedText: string
): string {
  const basePrompt = `
以下のテキストから構造化データを抽出し、JSON形式で返してください。
存在しない項目は null にしてください。

抽出対象テキスト:
${extractedText}

`;

  switch (fileType) {
    case 'inspection_report':
      return basePrompt + `
検査成績表として、以下の項目を抽出してください：

{
  "grade": "グレード（規格）",
  "container_numbers": ["容器番号の配列"],
  "quantity": "数量（本数）",
  "dimension_drawing_no": "寸法測定箇所指定図番号",
  "assembly_part_drawing_no": "組立・部品図番号",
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

    case 'mill_sheet_list':
      return basePrompt + `
ミルシート一覧として、以下の項目を抽出してください：

{
  "mill_sheet_grade": "グレード",
  "mill_sheet_containers": [
    {
      "certificate_no": "容器No (Certificate No.)",
      "part_type": "部品種別 (SHELL, SHELL FRANGE-A, SHELL FRANGE-B, DOVER RNG等)"
    }
  ]
}
`;

    case 'material_inspection_report':
      return basePrompt + `
材料検査成績表として、以下の項目を抽出してください：

{
  "material_grade": "材質"
}
`;

    default:
      return basePrompt + `{ "error": "Unknown file type" }`;
  }
}

/**
 * 信頼度計算（簡易版）
 */
function calculateConfidence(extractedText: string, fileName: string): number {
  if (!extractedText || extractedText.trim().length === 0) {
    return 0;
  }

  let confidence = 0.7; // ベース信頼度

  // 日本語文字の存在確認
  if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(extractedText)) {
    confidence += 0.1;
  }

  // 数値データの存在確認
  if (/\d+/.test(extractedText)) {
    confidence += 0.1;
  }

  // 表形式データの確認
  if (/\s+\|\s+/.test(extractedText) || extractedText.includes('\t')) {
    confidence += 0.05;
  }

  // 不明瞭マーカーの減点
  const unclearMarkers = (extractedText.match(/\[不明瞭\]/g) || []).length;
  confidence -= unclearMarkers * 0.05;

  return Math.max(0, Math.min(1, confidence));
}

/**
 * 構造化データの信頼度計算
 */
function calculateStructuringConfidence(
  data: any,
  fileType: string
): number {
  let confidence = 0.5; // ベース信頼度

  // 必須フィールドの存在確認
  if (fileType === 'inspection_report') {
    if (data.grade) confidence += 0.2;
    if (data.container_numbers && data.container_numbers.length > 0) confidence += 0.2;
    if (data.specifications && data.specifications.length > 0) confidence += 0.1;
  } else if (fileType === 'mill_sheet_list') {
    if (data.mill_sheet_grade) confidence += 0.25;
    if (data.mill_sheet_containers && data.mill_sheet_containers.length > 0) confidence += 0.25;
  } else if (fileType === 'material_inspection_report') {
    if (data.material_grade) confidence += 0.5;
  }

  return Math.max(0, Math.min(1, confidence));
}

/**
 * フォールバック用の構造化データ作成
 */
function createFallbackStructuredData(
  extractedText: string,
  fileType: string
): StructuredData {
  return {
    confidence_score: 0.1, // 低い信頼度
    extraction_timestamp: new Date().toISOString(),
    // 基本的な情報のみ
    ...(fileType === 'inspection_report' && {
      grade: extractGradeFromText(extractedText),
      container_numbers: extractContainerNumbersFromText(extractedText),
    }),
  };
}

/**
 * 簡易的なグレード抽出
 */
function extractGradeFromText(text: string): string | undefined {
  const gradePatterns = [
    /グレード[：:\s]*([A-Z0-9\-]+)/i,
    /規格[：:\s]*([A-Z0-9\-]+)/i,
    /Grade[：:\s]*([A-Z0-9\-]+)/i,
  ];

  for (const pattern of gradePatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * 簡易的な容器番号抽出
 */
function extractContainerNumbersFromText(text: string): string[] {
  const containerPattern = /([A-Z0-9]{6,12})/g;
  const matches = text.match(containerPattern);
  return matches ? [...new Set(matches)] : [];
}
