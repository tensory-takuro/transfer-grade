import { GoogleGenerativeAI } from '@google/generative-ai';

// Geminiクライアントの初期化
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Vision-Pro モデルを使用（OCRに最適化）
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.1, // 精度重視
    topP: 0.8,
    topK: 40,
  }
});

// 高速処理用のモデル（簡略化）
const fastModel = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash-exp",
  generationConfig: {
    temperature: 0.0, // 最高精度
    topP: 0.7,
    topK: 20,
    maxOutputTokens: 2048, // 出力を制限して高速化
  }
});

export interface OCRResult {
  extractedText: string;
  confidence: number;
  processing_time: number;
  error?: string;
}

export interface StructuredData {
  // 共通項目
  confidence_score: number;
  extraction_timestamp: string;
  extracted_text?: string;
  
  // 検査成績表から抽出される項目
  product_grade?: string;
  file_name?: string;
  container_serial_no_text?: string;
  declared_quantity?: number;
  dimension_drawing_no?: string;
  assembly_drawing_no?: string;
  measurements?: Array<{
    container_no: string;
    A?: number;
    B?: number;
    C?: number;
    D?: number;
    E?: number;
    F?: number;
    G?: number;
    H?: number;
    I?: number;
    J?: number;
  }>;
  ndt_inspection_result?: string;
  appearance_inspection_result?: string;
  color_tone_inspection_result?: string;
  
  // ミルシート一覧から抽出される項目
  container_no?: string;
  shell_no?: string;
  shell_flange_a_no?: string;
  shell_flange_b_no?: string;
  cover_ring_no?: string;
  
  // 材料検査成績表から抽出される項目
  product_spec?: string;
  part_name?: string;
  manufacturing_no?: string;
  chemical_composition?: {
    Si?: number;
    Fe?: number;
    Cu?: number;
    Mn?: number;
    Mg?: number;
    Cr?: number;
    Zn?: number;
    Al?: number;
  };
  mechanical_properties?: {
    tensile_strength?: number;
    yield_strength?: number;
    elongation?: number;
  };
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
 * 高速OCR処理（1回のAPI呼び出しで完結）
 */
export async function extractStructuredDataDirectly(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report'
): Promise<StructuredData> {
  const startTime = Date.now();
  
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    // ファイル形式の確認
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }

    // 画像サイズの最適化（高速化のため）
    const optimizedBuffer = await optimizeImageForOCR(fileBuffer, mimeType);
    
    // Gemini Vision APIに送信するためのデータ準備
    const imagePart = {
      inlineData: {
        data: optimizedBuffer.toString('base64'),
        mimeType: mimeType,
      },
    };

    // 高速処理用の簡潔なプロンプト
    const fastPrompt = getFastExtractionPrompt(fileType);

    console.log('高速OCR処理開始:', fileName);
    
    // 1回のAPI呼び出しで構造化データを直接取得
    const result = await fastModel.generateContent([fastPrompt, imagePart]);
    const response = await result.response;
    const structuredResponse = response.text();
    
    const processingTime = Date.now() - startTime;
    console.log('高速OCR処理完了:', processingTime, 'ms');

    // JSONパース
    const jsonMatch = structuredResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('構造化データのJSON解析に失敗');
    }

    const parsedData = JSON.parse(jsonMatch[0]);
    
    // ファイル種別に応じた安全性チェックと最終データ生成
    const safeData: StructuredData = {
      ...parsedData,
      confidence_score: Math.min(0.9, Math.max(0.3, parsedData.confidence_score || 0.7)),
      extraction_timestamp: new Date().toISOString(),
      extracted_text: structuredResponse, // 元のレスポンスも保持
    };

    // ファイル種別に応じたデフォルト値設定
    if (fileType === 'inspection_report') {
      safeData.product_grade = safeData.product_grade || parsedData.grade || '';
      safeData.measurements = safeData.measurements || [];
    } else if (fileType === 'mill_sheet_list') {
      safeData.container_no = safeData.container_no || '';
      safeData.shell_no = safeData.shell_no || '';
    } else if (fileType === 'material_inspection_report') {
      safeData.product_spec = safeData.product_spec || '';
      safeData.manufacturing_no = safeData.manufacturing_no || '';
    }

    console.log('高速OCR抽出成功:', Object.keys(safeData));
    console.log('寸法データ件数:', safeData.measurements?.length || 0);
    
    return safeData;

  } catch (error) {
    console.error('高速OCR処理エラー:', error);
    
    // フォールバック: 従来の2段階処理
    console.log('フォールバック: 従来処理に切り替え');
    const ocrResult = await extractTextFromFile(fileBuffer, mimeType, fileName);
    if (ocrResult.error) {
      throw new Error(ocrResult.error);
    }
    
    return await generateStructuredData(ocrResult.extractedText, fileType, fileName);
  }
}

/**
 * 高速処理用の簡潔なプロンプト生成
 */
function getFastExtractionPrompt(fileType: string): string {
  if (fileType === 'inspection_report') {
    return `
この検査成績表から以下のJSONデータを抽出してください：

{
  "grade": "製品グレード",
  "container_numbers": ["容器番号配列"],
  "quantity": 数量,
  "dimension_drawing_no": "寸法図面番号",
  "assembly_part_drawing_no": "組立図面番号",
  "measurements": [
    {
      "container_no": "容器番号",
      "A": 測定値A,
      "B": 測定値B,
      "C": 測定値C,
      "D": 測定値D,
      "E": 測定値E,
      "F": 測定値F,
      "G": 測定値G,
      "H": 測定値H,
      "I": 測定値I,
      "J": 測定値J
    }
  ],
  "nondestructive_inspection": "非破壊検査結果",
  "appearance": "外観検査結果",
  "color_tone": "色調検査結果",
  "product_name": "製品名"
}

重要：
- 測定値がない箇所はnull
- 容器番号は全て抽出
- JSONのみ出力
`;
  }
  
  // 他のファイルタイプの簡潔プロンプトも追加可能
  return `この文書から構造化データをJSON形式で抽出してください。`;
}

/**
 * 抽出されたテキストから構造化データを生成する
 */
export async function generateStructuredData(
  extractedText: string,
  fileType: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
  fileName: string
): Promise<StructuredData> {
  console.log('=== 構造化データ生成開始 ===');
  console.log('ファイル名:', fileName);
  console.log('ファイル種別:', fileType);
  console.log('抽出テキスト長:', extractedText?.length || 0);
  console.log('抽出テキストサンプル:', extractedText?.substring(0, 200) + '...');
  
  try {
    // ファイル種別に応じた構造化プロンプト
    const structuringPrompt = getStructuringPrompt(fileType, extractedText);
    console.log('使用するプロンプト長:', structuringPrompt.length);
    
    console.log('Gemini API呼び出し開始...');
    const result = await model.generateContent(structuringPrompt);
    const response = await result.response;
    const structuredResponse = response.text();
    
    console.log('Gemini APIレスポンス受信');
    console.log('レスポンス長:', structuredResponse?.length || 0);
    console.log('レスポンスサンプル:', structuredResponse?.substring(0, 500) + '...');

    // JSONパース試行（改善版）
    try {
      console.log('JSON抽出・パース開始...');
      // レスポンスからJSON部分を抽出
      const jsonMatch = structuredResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error('JSONが見つかりません');
        throw new Error('No JSON found in response');
      }

      console.log('抽出されたJSON:', jsonMatch[0].substring(0, 300) + '...');
      const parsedData = JSON.parse(jsonMatch[0]);
      console.log('JSON解析成功:', Object.keys(parsedData));
      
      // ファイル種別に応じた安全性チェック
      let safeData: StructuredData = {
        ...parsedData,
        confidence_score: calculateStructuringConfidence(parsedData, fileType),
        extraction_timestamp: new Date().toISOString(),
        extracted_text: extractedText,
      };

      // ファイル種別に応じたフォールバック処理
      if (fileType === 'inspection_report') {
        safeData.product_grade = safeData.product_grade || parsedData.grade || extractGradeFromText(extractedText) || '';
        safeData.container_serial_no_text = safeData.container_serial_no_text || (parsedData.container_numbers || extractContainerNumbersFromText(extractedText) || []).join(', ');
        safeData.declared_quantity = safeData.declared_quantity || parsedData.quantity || extractQuantityFromText(extractedText);
        safeData.measurements = safeData.measurements || parsedData.measurements || [];
      } else if (fileType === 'mill_sheet_list') {
        const extractedContainers = extractContainerNumbersFromText(extractedText) || [];
        safeData.container_no = safeData.container_no || extractedContainers[0] || '';
        safeData.shell_no = safeData.shell_no || '';
        safeData.shell_flange_a_no = safeData.shell_flange_a_no || '';
        safeData.shell_flange_b_no = safeData.shell_flange_b_no || '';
        safeData.cover_ring_no = safeData.cover_ring_no || '';
      } else if (fileType === 'material_inspection_report') {
        safeData.product_spec = safeData.product_spec || extractGradeFromText(extractedText) || '';
        safeData.part_name = safeData.part_name || extractProductNameFromText(extractedText) || '';
        safeData.manufacturing_no = safeData.manufacturing_no || (extractContainerNumbersFromText(extractedText) || [])[0] || '';
      }

      console.log('構造化データ生成成功:', Object.keys(safeData));
      console.log('信頼度スコア:', safeData.confidence_score);
      return safeData;
    } catch (parseError) {
      console.error('=== JSON解析エラー ===');
      console.error('エラー:', parseError);
      console.error('元のレスポンス全体:', structuredResponse);
      console.log('フォールバック処理に移行...');
      // フォールバック: 基本的な構造化データを返す
      return createFallbackStructuredData(extractedText, fileType);
    }

  } catch (error) {
    console.error('=== 構造化データ生成エラー ===');
    console.error('エラー:', error);
    console.log('フォールバック処理実行...');
    const fallbackData = createFallbackStructuredData(extractedText, fileType);
    console.log('フォールバックデータ:', Object.keys(fallbackData));
    return fallbackData;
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
検査成績表として、以下の項目のみを抽出してください：

{
  "product_grade": "製品グレード（例: NM-810FC, SUS304）",
  "file_name": "ファイル名",
  "container_serial_no_text": "容器番号（OCR読み取りそのまま）",
  "declared_quantity": "申告数量（本数）",
  "dimension_drawing_no": "寸法測定箇所指定図番号",
  "assembly_drawing_no": "組立・部品図番号",
  "measurements": [
    {
      "container_no": "容器番号",
      "A": "寸法A測定値（数値またはnull）",
      "B": "寸法B測定値（数値またはnull）",
      "C": "寸法C測定値（数値またはnull）",
      "D": "寸法D測定値（数値またはnull）",
      "E": "寸法E測定値（数値またはnull）",
      "F": "寸法F測定値（数値またはnull）",
      "G": "寸法G測定値（数値またはnull）",
      "H": "寸法H測定値（数値またはnull）",
      "I": "寸法I測定値（数値またはnull）",
      "J": "寸法J測定値（数値またはnull）"
    }
  ],
  "ndt_inspection_result": "非破壊検査結果（テキスト）",
  "appearance_inspection_result": "外観検査結果（テキスト）",
  "color_tone_inspection_result": "色調検査結果（テキスト）"
}

**注意事項：**
- measurements配列は必ず含める（データがない場合は空配列[]）
- 測定値は数値型で出力、データがない場合はnull
- 検査結果は実際の記載内容をそのまま抽出
`;

    case 'mill_sheet_list':
      return basePrompt + `
ミルシート一覧表として、以下の項目のみを抽出してください：

{
  "container_no": "容器 No.",
  "shell_no": "SHELL の No.",
  "shell_flange_a_no": "SHELL FRANGE-A の No.",
  "shell_flange_b_no": "SHELL FRANGE-B の No.", 
  "cover_ring_no": "COVER RING の No."
}

**注意事項：**
- 各部品の証明書番号や管理番号を正確に抽出
- データが記載されていない場合はnullを設定
- 容器番号に対応する各部品の番号を抽出
`;

    case 'material_inspection_report':
      return basePrompt + `
材料検査成績表として、以下の項目のみを抽出してください：

{
  "product_spec": "Product の規格",
  "part_name": "部品名",
  "manufacturing_no": "製造番号",
  "chemical_composition": {
    "Si": "シリコン含有率（%）",
    "Fe": "鉄含有率（%）",
    "Cu": "銅含有率（%）",
    "Mn": "マンガン含有率（%）",
    "Mg": "マグネシウム含有率（%）",
    "Cr": "クロム含有率（%）",
    "Zn": "亜鉛含有率（%）",
    "Al": "アルミニウム含有率（%）"
  },
  "mechanical_properties": {
    "tensile_strength": "引張強さ（N/mm²）",
    "yield_strength": "耐力（N/mm²）",
    "elongation": "伸び（%）"
  }
}

**注意事項：**
- 化学成分は数値で抽出（例: 0.25, 1.2）
- 機械的性質も数値で抽出
- データが記載されていない場合はnullを設定
- 材質照合に必要な情報を重点的に抽出
`;

    default:
      return basePrompt + `{ "error": "Unknown file type" }`;
  }
}

/**
 * 信頼度計算（改善版）
 */
function calculateConfidence(extractedText: string, fileName: string): number {
  if (!extractedText || extractedText.trim().length === 0) {
    return 0.1; // 空でも最低限の信頼度を設定
  }

  let confidence = 0.5; // ベース信頼度を下げる

  // テキストの長さによる加点
  const textLength = extractedText.trim().length;
  if (textLength > 50) confidence += 0.2;
  if (textLength > 200) confidence += 0.1;

  // 日本語文字の存在確認
  if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(extractedText)) {
    confidence += 0.15;
  }

  // 英数字の存在確認
  if (/[a-zA-Z0-9]/.test(extractedText)) {
    confidence += 0.1;
  }

  // 数値データの存在確認（より厳密に）
  if (/\d+\.?\d*/.test(extractedText)) {
    confidence += 0.1;
  }

  // 表形式データの確認
  if (/\s+\|\s+/.test(extractedText) || extractedText.includes('\t')) {
    confidence += 0.05;
  }

  // 専門用語の存在確認
  const technicalTerms = ['SUS', '検査', '成績', 'グレード', '材質', '容器', '番号', '規格'];
  const foundTerms = technicalTerms.filter(term => extractedText.includes(term)).length;
  confidence += foundTerms * 0.02;

  // 不明瞭マーカーの減点を緩和
  const unclearMarkers = (extractedText.match(/\[不明瞭\]/g) || []).length;
  confidence -= unclearMarkers * 0.02;

  return Math.max(0.1, Math.min(1, confidence)); // 最低10%は保証
}

/**
 * 構造化データの信頼度計算（改善版）
 */
function calculateStructuringConfidence(
  data: any,
  fileType: string
): number {
  let confidence = 0.3; // ベース信頼度を下げる

  // データが存在するかの基本チェック
  if (!data || typeof data !== 'object') {
    return 0.1;
  }

  // 必須フィールドの存在確認（新しいフィールド名に対応）
  if (fileType === 'inspection_report') {
    if (data.product_grade) confidence += 0.15;
    if (data.container_serial_no_text) confidence += 0.15;
    if (data.declared_quantity && data.declared_quantity > 0) confidence += 0.1;
    if (data.measurements && data.measurements.length > 0) confidence += 0.2; // 寸法データは重要
    if (data.ndt_inspection_result) confidence += 0.1;
    if (data.appearance_inspection_result) confidence += 0.1;
    if (data.color_tone_inspection_result) confidence += 0.1;
    if (data.dimension_drawing_no) confidence += 0.1;
    if (data.assembly_drawing_no) confidence += 0.05;
  } else if (fileType === 'mill_sheet_list') {
    if (data.container_no) confidence += 0.2;
    if (data.shell_no) confidence += 0.2;
    if (data.shell_flange_a_no) confidence += 0.15;
    if (data.shell_flange_b_no) confidence += 0.15;
    if (data.cover_ring_no) confidence += 0.15;
  } else if (fileType === 'material_inspection_report') {
    if (data.product_spec) confidence += 0.2;
    if (data.part_name) confidence += 0.1;
    if (data.manufacturing_no) confidence += 0.15;
    if (data.chemical_composition) confidence += 0.2;
    if (data.mechanical_properties) confidence += 0.15;
  }

  // 抽出されたフィールドの総数による加点
  const extractedFields = Object.keys(data).filter(key => 
    data[key] !== null && 
    data[key] !== undefined && 
    data[key] !== '' &&
    key !== 'confidence_score' &&
    key !== 'extraction_timestamp'
  ).length;
  
  confidence += Math.min(0.1, extractedFields * 0.02);

  return Math.max(0.1, Math.min(1, confidence)); // 最低10%は保証
}

/**
 * フォールバック用の構造化データ作成
 */
function createFallbackStructuredData(
  extractedText: string,
  fileType: string
): StructuredData {
  console.log('=== フォールバック処理開始 ===');
  console.log('ファイル種別:', fileType);
  console.log('テキスト長:', extractedText?.length || 0);
  
  // 基本的なデータ抽出（ファイル種別に関係なく実行）
  const extractedGrade = extractGradeFromText(extractedText) || '';
  const extractedContainers = extractContainerNumbersFromText(extractedText) || [];
  const extractedQuantity = extractQuantityFromText(extractedText) || undefined;
  const extractedProductName = extractProductNameFromText(extractedText) || '';
  const extractedMaterial = extractMaterialFromText(extractedText) || '';
  const extractedMeasurements = extractMeasurementsFromText(extractedText) || [];
  
  console.log('抽出結果:');
  console.log('  - グレード:', extractedGrade);
  console.log('  - 容器番号:', extractedContainers);
  console.log('  - 数量:', extractedQuantity);
  console.log('  - 製品名:', extractedProductName);
  console.log('  - 材質:', extractedMaterial);
  console.log('  - 寸法データ:', extractedMeasurements.length, '件');
  
  // ファイル種別に応じた基本データ構築
  let baseData: StructuredData = {
    confidence_score: 0.1, // 低い信頼度
    extraction_timestamp: new Date().toISOString(),
    extracted_text: extractedText,
  };

  // ファイル種別に応じて適切なフィールドを設定
  if (fileType === 'inspection_report') {
    baseData = {
      ...baseData,
      product_grade: extractedGrade,
      container_serial_no_text: extractedContainers.join(', '),
      declared_quantity: extractedQuantity,
      measurements: extractedMeasurements,
    };
  } else if (fileType === 'mill_sheet_list') {
    baseData = {
      ...baseData,
      container_no: extractedContainers[0] || '',
      shell_no: extractedGrade, // とりあえずグレードをシェル番号として設定
    };
  } else if (fileType === 'material_inspection_report') {
    baseData = {
      ...baseData,
      product_spec: extractedGrade,
      part_name: extractedProductName,
      manufacturing_no: extractedContainers[0] || '',
    };
  }

  return baseData;
}

/**
 * 簡易的なグレード抽出（改善版）
 */
function extractGradeFromText(text: string): string | undefined {
  const gradePatterns = [
    // ラベル付きパターン（最優先）
    /グレード[：:\s]*([A-Z0-9\-]+)/i,
    /材質[：:\s]*([A-Z0-9\-]+)/i,
    /規格[：:\s]*([A-Z0-9\-]+)/i,
    /Grade[：:\s]*([A-Z0-9\-]+)/i,
    /Material[：:\s]*([A-Z0-9\-]+)/i,
    /品名[：:\s]*([A-Z0-9\-]+)/i,
    // 具体的なグレード形式（高精度）
    /(NM-\d+[A-Z]*)/i,                    // NM-810FC
    /(SUS\d+[A-Z\-]*)/i,                  // SUS304, SUS316L
    /(SS\d+[A-Z\-]*)/i,                   // SS400
    /(A\d+[A-Z]{2,}[A-Z0-9\-]*)/i,       // A5052TD-H32, A5056TE-H112
    /(A\d+[A-Z]+)/i,                      // A5052TD
    // 検査成績書タイトルから抽出
    /([A-Z]{2,}-\d+[A-Z]*)\s*検査成績/i,
    /([A-Z0-9\-]{4,})\s*検査成績表/i,
    // 文書の最初に記載されるパターン
    /^([A-Z]{2,}-\d+[A-Z]*)/m,
    /^\s*([A-Z0-9\-]{4,})\s*$/m,
    // より柔軟なパターン
    /([A-Z]+\d+[A-Z\-]+)/i,
  ];

  for (const pattern of gradePatterns) {
    const match = text.match(pattern);
    if (match) {
      console.log('グレード抽出成功:', match[1].trim(), 'パターン:', pattern.source);
      return match[1].trim();
    }
  }

  console.log('グレード抽出失敗 - テキストサンプル:', text.substring(0, 200));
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

/**
 * 簡易的な数量抽出（改善版）
 */
function extractQuantityFromText(text: string): number | undefined {
  const quantityPatterns = [
    /数量[：:\s]*(\d+)/i,
    /本数[：:\s]*(\d+)/i,
    /(\d+)本/i,
    /(\d+)個/i,
    /Quantity[：:\s]*(\d+)/i,
    // 容器番号の個数から推定（例: 252296-252305 = 10個）
    /(\d{6})-(\d{6})/,
  ];

  for (const pattern of quantityPatterns) {
    const match = text.match(pattern);
    if (match) {
      // 範囲指定の場合は個数を計算
      if (pattern.source.includes('(\\d{6})-(\\d{6})')) {
        const start = parseInt(match[1]);
        const end = parseInt(match[2]);
        const quantity = end - start + 1;
        console.log('数量抽出成功（範囲計算）:', quantity, `(${start}-${end})`);
        return quantity;
      } else {
        const quantity = parseInt(match[1], 10);
        console.log('数量抽出成功:', quantity, 'パターン:', pattern.source);
        return quantity;
      }
    }
  }

  // 容器番号の配列から推定（最大番号 - 最小番号 + 1）
  const containerNumbers = extractContainerNumbersFromText(text);
  if (containerNumbers.length > 0) {
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num))
      .sort((a, b) => a - b);
      
    if (numericContainers.length > 1) {
      const minNumber = numericContainers[0];
      const maxNumber = numericContainers[numericContainers.length - 1];
      const calculatedQuantity = maxNumber - minNumber + 1;
      console.log('数量抽出成功（範囲計算）:', calculatedQuantity, `(${minNumber}-${maxNumber})`);
      return calculatedQuantity;
    } else if (numericContainers.length === 1) {
      console.log('数量抽出成功（単一容器）:', 1);
      return 1;
    } else {
      console.log('数量抽出成功（配列数）:', containerNumbers.length);
      return containerNumbers.length;
    }
  }

  console.log('数量抽出失敗');
  return undefined;
}

/**
 * 簡易的な製品名抽出
 */
function extractProductNameFromText(text: string): string | undefined {
  const productPatterns = [
    /品名[：:\s]*([^\n\r]+)/i,
    /製品名[：:\s]*([^\n\r]+)/i,
    /Product[：:\s]*([^\n\r]+)/i,
  ];

  for (const pattern of productPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * 簡易的な材質抽出
 */
function extractMaterialFromText(text: string): string | undefined {
  const materialPatterns = [
    /材質[：:\s]*([^\n\r]+)/i,
    /Material[：:\s]*([^\n\r]+)/i,
    /(SUS\d+|SS\d+|A\d+[A-Z\-]*)/i,
  ];

  for (const pattern of materialPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return undefined;
}

/**
 * 寸法測定データをテキストから抽出
 */
function extractMeasurementsFromText(text: string): Array<{
  container_no: string;
  A?: number;
  B?: number;
  C?: number;
  D?: number;
  E?: number;
  F?: number;
  G?: number;
  H?: number;
  I?: number;
  J?: number;
}> {
  console.log('=== 寸法測定データ抽出開始 ===');
  const measurements: Array<{
    container_no: string;
    A?: number; B?: number; C?: number; D?: number; E?: number;
    F?: number; G?: number; H?: number; I?: number; J?: number;
  }> = [];
  
  try {
    // 表形式データのパターンを検索
    const lines = text.split('\n');
    let inMeasurementTable = false;
    let headerFound = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // 寸法測定表のヘッダーを検出
      if (line.includes('容器') && line.includes('A') && line.includes('B')) {
        headerFound = true;
        inMeasurementTable = true;
        console.log('寸法測定表ヘッダー検出:', line);
        continue;
      }
      
      // 測定データ行を処理
      if (inMeasurementTable && headerFound) {
        // 空行や非データ行で表終了を検出
        if (!line || line.length < 5) {
          inMeasurementTable = false;
          continue;
        }
        
        // 容器番号を含む行を検出
        const containerMatch = line.match(/(\d{6}|\d{5})/); // 5-6桁の数字
        if (containerMatch) {
          const containerNo = containerMatch[1];
          
          // 同じ行または次の行から A～J の測定値を抽出
          const measurementData: any = { container_no: containerNo };
          
          // 数値パターンを検索（小数点以下2桁まで）
          const numberPattern = /(\d+\.?\d*)/g;
          const numbers = line.match(numberPattern) || [];
          
          // 最初の数字は容器番号なのでスキップ
          const dimensionKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
          for (let j = 1; j < numbers.length && j <= dimensionKeys.length; j++) {
            const value = parseFloat(numbers[j]);
            if (!isNaN(value) && value > 0) {
              measurementData[dimensionKeys[j-1]] = value;
            }
          }
          
          // 有効な測定データがある場合のみ追加
          if (Object.keys(measurementData).length > 1) {
            measurements.push(measurementData);
            console.log('測定データ抽出:', containerNo, Object.keys(measurementData).length - 1, '項目');
          }
        }
      }
    }
    
    console.log('寸法測定データ抽出完了:', measurements.length, '容器');
    return measurements;
    
  } catch (error) {
    console.error('寸法測定データ抽出エラー:', error);
    return [];
  }
}

/**
 * 画像をOCR処理用に最適化（高速化）
 */
async function optimizeImageForOCR(fileBuffer: Buffer, mimeType: string): Promise<Buffer> {
  try {
    // PDFの場合はそのまま返す
    if (mimeType === 'application/pdf') {
      return fileBuffer;
    }

    // 画像の場合は最適化を検討
    // 現在は簡易実装：サイズが大きい場合のみ警告
    const fileSizeMB = fileBuffer.length / (1024 * 1024);
    
    if (fileSizeMB > 10) {
      console.warn(`大きな画像ファイル: ${fileSizeMB.toFixed(1)}MB - 処理時間が長くなる可能性があります`);
    }
    
    // 将来的にはSharpライブラリなどで画像リサイズを実装可能
    // 現在はそのまま返す
    return fileBuffer;
    
  } catch (error) {
    console.error('画像最適化エラー:', error);
    return fileBuffer; // エラー時は元のファイルを返す
  }
}
