/**
 * 受入規格標準書のOCR処理と構造化データ抽出
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ 
  model: 'gemini-1.5-flash',
  generationConfig: {
    temperature: 0.1,
    topK: 40,
  }
});

// 規格標準書の抽出データ型
export interface StandardSpecificationData {
  // 基本情報
  product_grade: string;                    // 製品グレード（例: NM-810FC）
  standard_dimension_drawing?: string;      // 寸法図面番号
  standard_assembly_drawing?: string;       // 組立図面番号
  
  // 寸法公差情報（A～J）
  dimensions: {
    [key: string]: {
      measurement_method: string;           // 測定法（ノギス、メジャー、マイクロ等）
      nominal_value: number;                // 公称値
      unit: string;                         // 単位
      upper_tolerance: number;              // 上限公差
      lower_tolerance: number;              // 下限公差
      frequency?: string;                   // 検査頻度
      range?: {
        min: number;
        max: number;
      };
    };
  };
  
  // 部品材質情報
  parts_materials?: {
    shell?: {
      part_name: string;
      standard_material: string;
    };
    shell_flange?: {
      part_name: string;
      standard_material: string;
    };
    cover_ring?: {
      part_name: string;
      standard_material: string;
    };
  };
  
  // メタデータ
  extraction_confidence: number;
  extraction_timestamp: string;
}

/**
 * 規格標準書画像からデータを抽出
 */
export async function extractStandardSpecificationData(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<StandardSpecificationData> {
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

    // 規格標準書専用の高精度OCRプロンプト
    const ocrPrompt = `
あなたは工業規格標準書の専門OCRシステムです。この受入規格標準書から、寸法公差情報を正確に抽出してください。

## 抽出対象項目：

### 1. 基本情報
- 製品グレード（例: NM-810FC）
- 図面番号（寸法図面、組立図面）

### 2. 寸法公差情報（A～J寸法）
各測定箇所について以下を抽出：
- 測定法（ノギス、メジャー、マイクロ等）
- 公称値・寸法値（数値）
- 公差（例: +0.5/-0.35, 0/-0.25）
- 検査頻度（1/5、全数等）
- 寸法範囲（例: 12.75～13.00）

### 3. 部品材質情報
- シェル、フランジ、カバーリング等の材質規格

## 重要な指示：
1. **公差の正確な抽出**: "+0.5/-0.35" のような表記を正確に分離
2. **測定法の識別**: ノギス、メジャー、マイクロメータ等を正確に認識
3. **数値の精密抽出**: 小数点以下の桁数を正確に保持
4. **表形式データの構造保持**: 測定箇所（A～J）と各項目の対応関係を維持

以下のJSON形式で出力してください：

{
  "product_grade": "製品グレード",
  "standard_dimension_drawing": "寸法図面番号",
  "standard_assembly_drawing": "組立図面番号",
  "dimensions": {
    "A": {
      "measurement_method": "測定法",
      "nominal_value": 数値,
      "unit": "単位",
      "upper_tolerance": 上限公差数値,
      "lower_tolerance": 下限公差数値,
      "frequency": "検査頻度",
      "range": {"min": 最小値, "max": 最大値}
    },
    "B": { ... },
    ... (C～Jまで同様)
  },
  "parts_materials": {
    "shell": {
      "part_name": "部品名",
      "standard_material": "材質規格"
    }
  }
}

JSON以外は出力しないでください。
`;

    // OCR実行
    console.log('規格標準書OCR処理開始:', fileName);
    const result = await model.generateContent([ocrPrompt, imagePart]);
    const response = await result.response;
    const extractedResponse = response.text();

    console.log('OCR処理完了。構造化データ生成中...');

    // JSONパース
    const jsonMatch = extractedResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('構造化データのJSON解析に失敗');
    }

    const parsedData = JSON.parse(jsonMatch[0]);
    const processingTime = Date.now() - startTime;

    console.log(`規格標準書抽出完了: ${processingTime}ms`);
    console.log('抽出されたグレード:', parsedData.product_grade);
    console.log('抽出された寸法数:', Object.keys(parsedData.dimensions || {}).length);

    // 信頼度計算
    const confidence = calculateExtractionConfidence(parsedData);

    return {
      ...parsedData,
      extraction_confidence: confidence,
      extraction_timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error('規格標準書OCR処理エラー:', error);
    throw error;
  }
}

/**
 * 抽出データの信頼度計算
 */
function calculateExtractionConfidence(data: any): number {
  let score = 0;
  let maxScore = 0;

  // 製品グレードの有無（重要）
  maxScore += 30;
  if (data.product_grade && data.product_grade.trim()) {
    score += 30;
  }

  // 寸法データの有無と完全性
  maxScore += 50;
  if (data.dimensions) {
    const dimensionCount = Object.keys(data.dimensions).length;
    score += Math.min(dimensionCount * 5, 50); // 最大10寸法想定
  }

  // 公差データの完全性
  maxScore += 20;
  if (data.dimensions) {
    let validToleranceCount = 0;
    const totalDimensions = Object.keys(data.dimensions).length;
    
    for (const dim of Object.values(data.dimensions) as any[]) {
      if (dim.upper_tolerance !== undefined && dim.lower_tolerance !== undefined) {
        validToleranceCount++;
      }
    }
    
    if (totalDimensions > 0) {
      score += (validToleranceCount / totalDimensions) * 20;
    }
  }

  return Math.min(score / maxScore, 1.0);
}

/**
 * 抽出データをacceptance_standards形式に変換
 */
export function convertToAcceptanceStandardFormat(data: StandardSpecificationData): any {
  const result: any = {
    product_grade: data.product_grade,
    standard_dimension_drawing: data.standard_dimension_drawing,
    standard_assembly_drawing: data.standard_assembly_drawing,
    is_active: true,
    version: 1,
  };

  // 寸法データをA～J形式に変換
  const dimensionKeys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  
  for (const [key, dimData] of Object.entries(data.dimensions)) {
    const lowerKey = key.toLowerCase();
    if (dimensionKeys.includes(lowerKey)) {
      const dim = dimData as any;
      
      // 測定法
      result[`dimension_${lowerKey}_method`] = dim.measurement_method;
      
      // 公差情報
      if (dim.upper_tolerance !== undefined && dim.lower_tolerance !== undefined) {
        result[`dimension_${lowerKey}_tolerance`] = {
          plus: dim.upper_tolerance,
          minus: dim.lower_tolerance
        };
      }
      
      // 検査頻度
      if (dim.frequency) {
        result[`dimension_${lowerKey}_frequency`] = dim.frequency;
      }
      
      // 寸法範囲
      if (dim.range) {
        result[`dimension_${lowerKey}_range`] = {
          min: dim.range.min,
          max: dim.range.max
        };
      }
    }
  }

  // 部品材質情報
  if (data.parts_materials) {
    if (data.parts_materials.shell) {
      result.shell_part_name = data.parts_materials.shell.part_name;
      result.shell_standard_material = data.parts_materials.shell.standard_material;
    }
    if (data.parts_materials.shell_flange) {
      result.shell_flange_part_name = data.parts_materials.shell_flange.part_name;
      result.shell_flange_standard_material = data.parts_materials.shell_flange.standard_material;
    }
    if (data.parts_materials.cover_ring) {
      result.cover_ring_part_name = data.parts_materials.cover_ring.part_name;
      result.cover_ring_standard_material = data.parts_materials.cover_ring.standard_material;
    }
  }

  return result;
}
