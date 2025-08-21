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
      
      // 必須フィールドの安全性チェック
      const safeData = {
        ...parsedData,
        grade: parsedData.grade || extractGradeFromText(extractedText) || '',
        container_numbers: parsedData.container_numbers || extractContainerNumbersFromText(extractedText) || [],
        quantity: parsedData.quantity || extractQuantityFromText(extractedText),
        product_name: parsedData.product_name || extractProductNameFromText(extractedText) || '',
        material: parsedData.material || extractMaterialFromText(extractedText) || '',
        confidence_score: calculateStructuringConfidence(parsedData, fileType),
        extraction_timestamp: new Date().toISOString(),
      };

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
検査成績表として、以下の項目を抽出してください：

特に重要な抽出ポイント：
- グレード: NM-810FC, SUS304, SS400などの製品規格（文書タイトルに含まれることが多い）
- 容器番号: 252296, 252297のような6桁数字の連番（全ての番号を配列で抽出）
- 数量: 最大容器番号 - 最小容器番号 + 1 で計算（例: 252296-252305なら252305-252296+1=10個）

{
  "grade": "グレード（規格）- NM-810FC, SS400など",
  "container_numbers": ["容器番号の配列 - 252296, 252297など"],
  "quantity": "数量（本数）- 容器番号の個数または明記された数量",
  "dimension_drawing_no": "寸法測定箇所指定図番号 - LQZ-A06NC2010E-00形式",
  "assembly_part_drawing_no": "組立・部品図番号 - LQZ-A06NC2010B-00形式",
  "specifications": [
    {
      "item": "測定項目名（A, B, Cなど）",
      "specification": "規格値",
      "method": "測定法（ノギス、マイクロメーターなど）",
      "frequency": "検査頻度",
      "measured_value": "実測値",
      "tolerance": "公差"
    }
  ],
  "nondestructive_inspection": "非破壊検査結果（異常なし、良好など）",
  "appearance": "外観検査結果（異常なし、良好など）",
  "color_tone": "色調検査結果（異常なし、良好など）",
  "product_name": "品名",
  "material": "材質",
  "issue_date": "発行日（2025/07/17形式）"
}

注意：nullではなく、必ず値を抽出してください。不明な場合は空文字""を使用してください。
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
  "material_grade": "材質・規格（例: A5056TE-H112）",
  "product_name": "製品名（例: アルミニウム合金）",
  "issue_date": "発行年月日",
  "customer": "需要家名",
  "supplier": "注文主名",
  "order_no": "御注文番号",
  "work_no": "作業番号", 
  "dimensions": {
    "diameter": "直径（mm）",
    "thickness": "厚み（mm）",
    "length": "長さ（mm）"
  },
  "quantity": "数量",
  "mass": "質量（kg）",
  "chemical_composition": {
    "Si": "シリコン含有率",
    "Fe": "鉄含有率", 
    "Cu": "銅含有率",
    "Mn": "マンガン含有率",
    "Mg": "マグネシウム含有率",
    "Cr": "クロム含有率",
    "Zn": "亜鉛含有率",
    "Al": "アルミニウム含有率"
  },
  "tensile_properties": {
    "tensile_strength": "引張強さ（N/mm²）",
    "yield_strength": "耐力（N/mm²）", 
    "elongation": "伸び（%）"
  },
  "inspection_results": {
    "dimension": "寸法検査結果",
    "appearance": "外観検査結果"
  }
}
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

  // 必須フィールドの存在確認
  if (fileType === 'inspection_report') {
    if (data.grade) confidence += 0.15;
    if (data.container_numbers && data.container_numbers.length > 0) confidence += 0.15;
    if (data.quantity && data.quantity > 0) confidence += 0.1;
    if (data.product_name) confidence += 0.1;
    if (data.material) confidence += 0.1;
    if (data.specifications && data.specifications.length > 0) confidence += 0.15;
    if (data.nondestructive_inspection) confidence += 0.05;
    if (data.appearance) confidence += 0.05;
    if (data.color_tone) confidence += 0.05;
  } else if (fileType === 'mill_sheet_list') {
    if (data.mill_sheet_grade) confidence += 0.3;
    if (data.mill_sheet_containers && data.mill_sheet_containers.length > 0) confidence += 0.4;
  } else if (fileType === 'material_inspection_report') {
    if (data.material_grade) confidence += 0.2;
    if (data.product_name) confidence += 0.1;
    if (data.issue_date) confidence += 0.1;
    if (data.customer) confidence += 0.1;
    if (data.order_no) confidence += 0.1;
    if (data.dimensions) confidence += 0.15;
    if (data.chemical_composition) confidence += 0.15;
    if (data.tensile_properties) confidence += 0.1;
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
  
  console.log('抽出結果:');
  console.log('  - グレード:', extractedGrade);
  console.log('  - 容器番号:', extractedContainers);
  console.log('  - 数量:', extractedQuantity);
  console.log('  - 製品名:', extractedProductName);
  console.log('  - 材質:', extractedMaterial);
  
  const baseData = {
    confidence_score: 0.1, // 低い信頼度
    extraction_timestamp: new Date().toISOString(),
    // 全ファイル種別で基本情報を抽出
    grade: extractedGrade,
    container_numbers: extractedContainers,
    quantity: extractedQuantity,
    product_name: extractedProductName,
    material: extractedMaterial,
  };

  // ファイル種別固有の処理
  if (fileType === 'mill_sheet_list') {
    return {
      ...baseData,
      mill_sheet_grade: baseData.grade,
      mill_sheet_containers: baseData.container_numbers.map(num => ({
        certificate_no: num,
        part_type: 'SHELL'
      }))
    };
  } else if (fileType === 'material_inspection_report') {
    return {
      ...baseData,
      material_grade: baseData.grade,
    };
  }

  return baseData;
}

/**
 * 簡易的なグレード抽出（改善版）
 */
function extractGradeFromText(text: string): string | undefined {
  const gradePatterns = [
    // 従来のパターン
    /グレード[：:\s]*([A-Z0-9\-]+)/i,
    /規格[：:\s]*([A-Z0-9\-]+)/i,
    /Grade[：:\s]*([A-Z0-9\-]+)/i,
    // NM-810FC形式のパターン
    /(NM-\d+[A-Z]*)/i,
    // SUS, SS, A系のパターン
    /(SUS\d+[A-Z\-]*)/i,
    /(SS\d+[A-Z\-]*)/i,
    /(A\d+[A-Z\-]*)/i,
    // 検査成績書タイトルから抽出
    /([A-Z]{2,}-\d+[A-Z]*)\s*検査成績/i,
    // 最初の行にある製品グレード
    /^([A-Z]{2,}-\d+[A-Z]*)/m,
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
