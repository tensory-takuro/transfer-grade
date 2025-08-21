import { GoogleGenerativeAI } from '@google/generative-ai';

// 検査成績表専用のOCRクライアント
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.1, // 精度重視
    topP: 0.8,
    topK: 40,
  }
});

// 検査成績表専用の抽出データ型
export interface InspectionReportData {
  // 基本情報
  grade: string;                    // 製品グレード（例: SUS304, SS400）
  product_name?: string;            // 製品名
  
  // 容器番号情報
  container_numbers: string[];      // 展開された個別容器番号
  container_range?: {
    start: string;                  // 範囲開始番号
    end: string;                    // 範囲終了番号
  };
  container_extraction_method: 'single' | 'range' | 'list';
  
  // 本数情報
  quantity: number;                 // 本数
  quantity_calculation_method: 'explicit' | 'count' | 'range';
  explicit_quantity?: number;       // 明示的な本数
  calculated_quantity: number;      // 計算された本数
  
  // 検査結果情報
  nondestructive_inspection?: string; // 非破壊検査結果
  appearance?: string;              // 外観検査結果
  color_tone?: string;              // 色調検査結果
  dimension_drawing_no?: string;    // 寸法測定箇所指定図番号
  assembly_part_drawing_no?: string; // 組立・部品図番号
  
  // 信頼度情報
  grade_confidence: number;         // グレード抽出信頼度
  container_confidence: number;     // 容器番号抽出信頼度
  quantity_confidence: number;      // 本数抽出信頼度
  overall_confidence: number;       // 全体信頼度
  
  // メタデータ
  extraction_timestamp: string;
  raw_extracted_text: string;
}

/**
 * 検査成績表から基本情報を抽出する（Feature 1.1専用）
 */
export async function extractInspectionReportData(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<InspectionReportData> {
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

    // 検査成績表専用の高精度OCRプロンプト
    const ocrPrompt = `
あなたは工業検査文書の専門OCRシステムです。この検査成績表から、以下の情報を正確に抽出してください。

## 抽出対象項目：

### 1. 製品グレード（最重要）
- 材質規格（例: SUS304, SS400, A5056TE-H112）
- プレート種別
- 規格番号

### 2. 容器番号（重要）
- 単一番号（例: 60012）
- 範囲指定（例: 252096-252110）
- 複数列挙（例: 252096, 252097, 252098）

### 3. 本数情報（重要）
- 明示的な本数（例: "15本", "50個"）
- 容器番号の個数から算出

## 抽出要件：
- 日本語・英数字を正確に認識
- 表形式データの構造を保持
- 手書き部分も可能な限り判読
- 不明瞭な場合は [不明瞭] と表記

抽出したテキストをそのまま返してください。説明は不要です。
`;

    // OCR実行
    const result = await model.generateContent([ocrPrompt, imagePart]);
    const response = await result.response;
    const extractedText = response.text();

    const processingTime = Date.now() - startTime;

    // 構造化データ生成
    const structuredData = await generateInspectionReportStructuredData(
      extractedText,
      fileName
    );

    return {
      ...structuredData,
      raw_extracted_text: extractedText,
      extraction_timestamp: new Date().toISOString(),
    };

  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error('Inspection Report OCR error:', error);
    
    // エラー時のフォールバックデータ
    return {
      grade: '',
      container_numbers: [],
      container_extraction_method: 'single' as const,
      quantity: 0,
      quantity_calculation_method: 'explicit' as const,
      calculated_quantity: 0,
      grade_confidence: 0,
      container_confidence: 0,
      quantity_confidence: 0,
      overall_confidence: 0,
      extraction_timestamp: new Date().toISOString(),
      raw_extracted_text: '',
    };
  }
}

/**
 * 抽出テキストから構造化データを生成
 */
async function generateInspectionReportStructuredData(
  extractedText: string,
  fileName: string
): Promise<Omit<InspectionReportData, 'raw_extracted_text' | 'extraction_timestamp'>> {
  
  const structuringPrompt = `
以下の検査成績表のOCRテキストから、正確な構造化データを抽出してください。

## 抽出対象テキスト：
${extractedText}

## 抽出項目と形式：

{
  "grade": "製品グレード・材質規格（例: SUS304, SS400, A5056TE-H112）",
  "product_name": "製品名",
  "container_numbers": ["個別の容器番号配列"],
  "container_range": {
    "start": "範囲開始番号",
    "end": "範囲終了番号"
  },
  "container_extraction_method": "single|range|list",
  "explicit_quantity": "明示的な本数（数値のみ）",
  "calculated_quantity": "計算された本数（容器番号の個数）",
  "quantity_calculation_method": "explicit|count|range",
  "nondestructive_inspection": "非破壊検査結果（異常、無、正常、良好等）",
  "appearance": "外観検査結果（異常、無、正常、良好等）",
  "color_tone": "色調検査結果（異常、無、正常、良好等）",
  "dimension_drawing_no": "寸法測定箇所指定図番号",
  "assembly_part_drawing_no": "組立・部品図番号"
}

## 重要な指示：
1. **グレード**: 材質・規格情報を最優先で抽出
2. **容器番号**: 単一、範囲、リストのいずれかを判定
3. **本数**: 明示的記載があれば優先、なければ容器番号から計算
4. **検査結果**: 非破壊・外観・色調検査の結果を正確に抽出
   - 「異常」「無」「正常」「良好」等のキーワードを抽出
   - 「異常（無・有）」の場合は「無」を抽出
   - 明確でない場合は元テキストをそのまま記録
5. **図面番号**: 寸法図面と組立図面の番号を分けて抽出
6. **null処理**: 不明な項目は null を設定
7. **数値**: 数値項目は number 型で出力

有効なJSON形式で出力してください。
`;

  try {
    const result = await model.generateContent(structuringPrompt);
    const response = await result.response;
    const structuredResponse = response.text();

    // JSONパース
    const jsonMatch = structuredResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('構造化データのJSON解析に失敗');
    }

    const parsedData = JSON.parse(jsonMatch[0]);

    // 容器番号の処理
    const processedContainers = processContainerNumbers(
      parsedData.container_numbers || [],
      parsedData.container_range,
      parsedData.container_extraction_method || 'single'
    );

    // 本数の処理
    const processedQuantity = processQuantityData(
      parsedData.explicit_quantity,
      processedContainers.numbers.length,
      parsedData.quantity_calculation_method || 'explicit'
    );

    // 信頼度計算
    const confidenceScores = calculateConfidenceScores(parsedData, extractedText);

    return {
      grade: parsedData.grade || '',
      product_name: parsedData.product_name,
      container_numbers: processedContainers.numbers,
      container_range: processedContainers.range,
      container_extraction_method: processedContainers.method,
      quantity: processedQuantity.final_quantity,
      quantity_calculation_method: processedQuantity.method,
      explicit_quantity: parsedData.explicit_quantity,
      calculated_quantity: processedContainers.numbers.length,
      nondestructive_inspection: parsedData.nondestructive_inspection,
      appearance: parsedData.appearance,
      color_tone: parsedData.color_tone,
      dimension_drawing_no: parsedData.dimension_drawing_no,
      assembly_part_drawing_no: parsedData.assembly_part_drawing_no,
      grade_confidence: confidenceScores.grade,
      container_confidence: confidenceScores.container,
      quantity_confidence: confidenceScores.quantity,
      overall_confidence: confidenceScores.overall,
    };

  } catch (error) {
    console.error('構造化データ生成エラー:', error);
    
    // フォールバック: 簡易抽出
    return generateFallbackData(extractedText);
  }
}

/**
 * 容器番号の処理
 */
function processContainerNumbers(
  rawNumbers: string[],
  range: any,
  method: string
): { numbers: string[]; range?: any; method: 'single' | 'range' | 'list' } {
  
  if (range && range.start && range.end) {
    // 範囲指定の場合、個別番号に展開
    const expandedNumbers = expandRange(range.start, range.end);
    return {
      numbers: expandedNumbers,
      range: range,
      method: 'range'
    };
  }
  
  if (rawNumbers && rawNumbers.length > 0) {
    // 重複除去とソート
    const uniqueNumbers = [...new Set(rawNumbers)].sort();
    return {
      numbers: uniqueNumbers,
      method: uniqueNumbers.length === 1 ? 'single' : 'list'
    };
  }
  
  return { numbers: [], method: 'single' };
}

/**
 * 範囲指定から個別番号への展開
 */
function expandRange(start: string, end: string): string[] {
  const startNum = parseInt(start);
  const endNum = parseInt(end);
  
  if (isNaN(startNum) || isNaN(endNum) || startNum > endNum) {
    return [start, end]; // 数値変換失敗時は元の値を返す
  }
  
  const expanded = [];
  for (let i = startNum; i <= endNum; i++) {
    expanded.push(i.toString());
  }
  
  return expanded;
}

/**
 * 本数データの処理
 */
function processQuantityData(
  explicitQuantity: number | undefined,
  containerCount: number,
  method: string
): { final_quantity: number; method: 'explicit' | 'count' | 'range' } {
  
  if (explicitQuantity && explicitQuantity > 0) {
    return {
      final_quantity: explicitQuantity,
      method: 'explicit'
    };
  }
  
  if (containerCount > 0) {
    return {
      final_quantity: containerCount,
      method: 'count'
    };
  }
  
  return {
    final_quantity: 0,
    method: 'explicit'
  };
}

/**
 * 信頼度スコアの計算
 */
function calculateConfidenceScores(data: any, extractedText: string) {
  // グレード信頼度
  const gradeConfidence = data.grade ? 
    (extractedText.includes('SUS') || extractedText.includes('SS') || extractedText.includes('A50') ? 0.9 : 0.7) : 0.1;
  
  // 容器番号信頼度
  const containerConfidence = data.container_numbers && data.container_numbers.length > 0 ? 0.8 : 0.1;
  
  // 本数信頼度
  const quantityConfidence = data.explicit_quantity ? 0.9 : 
    (data.container_numbers && data.container_numbers.length > 0 ? 0.7 : 0.1);
  
  // 全体信頼度
  const overall = (gradeConfidence + containerConfidence + quantityConfidence) / 3;
  
  return {
    grade: gradeConfidence,
    container: containerConfidence,
    quantity: quantityConfidence,
    overall: Math.min(overall, 1.0)
  };
}

/**
 * フォールバック用の簡易データ生成
 */
function generateFallbackData(extractedText: string): Omit<InspectionReportData, 'raw_extracted_text' | 'extraction_timestamp'> {
  // 簡易的なパターンマッチング
  const gradeMatch = extractedText.match(/(SUS\d+|SS\d+|A\d+[A-Z\-]*)/i);
  const quantityMatch = extractedText.match(/(\d+)本|(\d+)個/);
  
  // 検査結果の簡易抽出
  const ndtMatch = extractedText.match(/非破壊.*?(異常|無|正常|良好)/i);
  const appearanceMatch = extractedText.match(/外観.*?(異常|無|正常|良好)/i);
  const colorToneMatch = extractedText.match(/色調.*?(異常|無|正常|良好)/i);
  
  return {
    grade: gradeMatch ? gradeMatch[1] : '',
    container_numbers: [],
    container_extraction_method: 'single',
    quantity: quantityMatch ? parseInt(quantityMatch[1] || quantityMatch[2]) : 0,
    quantity_calculation_method: 'explicit',
    calculated_quantity: 0,
    nondestructive_inspection: ndtMatch ? ndtMatch[1] : undefined,
    appearance: appearanceMatch ? appearanceMatch[1] : undefined,
    color_tone: colorToneMatch ? colorToneMatch[1] : undefined,
    dimension_drawing_no: undefined,
    assembly_part_drawing_no: undefined,
    grade_confidence: gradeMatch ? 0.6 : 0.1,
    container_confidence: 0.1,
    quantity_confidence: quantityMatch ? 0.6 : 0.1,
    overall_confidence: 0.3,
  };
}
