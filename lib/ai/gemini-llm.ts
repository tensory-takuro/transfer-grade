import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';

let geminiLLMClient: GenerativeModel | null = null;

export function getGeminiLLMClient(): GenerativeModel {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not set in environment variables.');
  }
  if (!geminiLLMClient) {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // Gemini 2.0 Flash Experimental model for LLM tasks
    geminiLLMClient = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  }
  return geminiLLMClient;
}

// 検査記録データの検証結果インターface
export interface ValidationResult {
  isValid: boolean;
  overallScore: number; // 0-1の信頼度スコア
  validationDetails: {
    dimensionalInspection: ValidationDetail;
    nonDestructiveInspection: ValidationDetail;
    appearanceInspection: ValidationDetail;
    colorToneInspection: ValidationDetail;
    containerNumberValidation: ValidationDetail;
    specificationCompliance: ValidationDetail;
  };
  recommendations: string[];
  criticalIssues: string[];
  passFailJudgment: 'pass' | 'fail' | 'conditional_pass' | 'requires_review';
}

export interface ValidationDetail {
  status: 'pass' | 'fail' | 'warning' | 'info';
  score: number; // 0-1
  message: string;
  details?: string;
}

/**
 * OCRから抽出されたデータをLLMで検証・判定する
 */
export async function validateInspectionData(
  extractedData: Record<string, any>,
  fileType: string,
  masterDataRules?: Record<string, any>
): Promise<ValidationResult> {
  const client = getGeminiLLMClient();

  const validationPrompt = `
あなたは受入れ検査の専門家です。以下のOCRで抽出された検査データを分析し、品質基準に基づいて総合的な検証を行ってください。

## 抽出されたデータ
${JSON.stringify(extractedData, null, 2)}

## ファイル種別
${fileType}

## 検証項目

### 1. 寸法測定結果の検証
- 実測値が規格範囲内（公差考慮）にあるか
- 測定方法が適切か
- 検査頻度が適切か

### 2. 非破壊検査結果の検証
- 結果が「異常なし」「良好」等の正常値か
- 異常がある場合の詳細記述の妥当性

### 3. 外観検査結果の検証
- 外観状態の記述が適切か
- 不具合がある場合の詳細記述

### 4. 色調検査結果の検証
- 色調が正常範囲内か
- 異常がある場合の記述の妥当性

### 5. 容器番号の検証
- 容器番号の形式が正しいか
- 重複がないか

### 6. 規格準拠性の検証
- 材質・グレードが仕様書と一致するか
- 数量が正しく記載されているか

## 回答形式
以下のJSON形式で回答してください：

{
  "isValid": boolean,
  "overallScore": number (0-1),
  "validationDetails": {
    "dimensionalInspection": {
      "status": "pass|fail|warning|info",
      "score": number (0-1),
      "message": "検証結果の要約",
      "details": "詳細説明（任意）"
    },
    "nonDestructiveInspection": {
      "status": "pass|fail|warning|info", 
      "score": number (0-1),
      "message": "検証結果の要約",
      "details": "詳細説明（任意）"
    },
    "appearanceInspection": {
      "status": "pass|fail|warning|info",
      "score": number (0-1), 
      "message": "検証結果の要約",
      "details": "詳細説明（任意）"
    },
    "colorToneInspection": {
      "status": "pass|fail|warning|info",
      "score": number (0-1),
      "message": "検証結果の要約", 
      "details": "詳細説明（任意）"
    },
    "containerNumberValidation": {
      "status": "pass|fail|warning|info",
      "score": number (0-1),
      "message": "検証結果の要約",
      "details": "詳細説明（任意）"
    },
    "specificationCompliance": {
      "status": "pass|fail|warning|info",
      "score": number (0-1), 
      "message": "検証結果の要約",
      "details": "詳細説明（任意）"
    }
  },
  "recommendations": ["改善提案1", "改善提案2"],
  "criticalIssues": ["重要な問題1", "重要な問題2"],
  "passFailJudgment": "pass|fail|conditional_pass|requires_review"
}

## 判定基準
- **pass**: すべての項目が基準を満たしている
- **fail**: 重要な不適合項目がある
- **conditional_pass**: 軽微な問題があるが許容範囲
- **requires_review**: 人間による詳細確認が必要

JSON以外は出力しないでください。
`;

  try {
    const result = await client.generateContent(validationPrompt);
    const response = await result.response;
    const responseText = response.text();

    // JSONレスポンスの解析
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('LLM response does not contain valid JSON');
    }

    const validationResult: ValidationResult = JSON.parse(jsonMatch[0]);
    
    // データの妥当性確認
    if (!validationResult.validationDetails || !validationResult.passFailJudgment) {
      throw new Error('LLM response missing required validation fields');
    }

    return validationResult;

  } catch (error) {
    console.error('Error validating inspection data with LLM:', error);
    
    // フォールバック: 基本的な検証結果を返す
    return {
      isValid: false,
      overallScore: 0.0,
      validationDetails: {
        dimensionalInspection: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
        nonDestructiveInspection: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
        appearanceInspection: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
        colorToneInspection: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
        containerNumberValidation: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
        specificationCompliance: { status: 'info' as const, score: 0.0, message: 'LLM検証エラーのため未検証' },
      },
      recommendations: [],
      criticalIssues: ['LLM検証処理でエラーが発生しました'],
      passFailJudgment: 'requires_review' as const,
    };
  }
}

/**
 * 複数の検査記録データを一括で検証
 */
export async function validateBatchInspectionData(
  dataArray: Array<{ extractedData: Record<string, any>; fileType: string; fileId: string }>
): Promise<Array<{ fileId: string; validationResult: ValidationResult }>> {
  const results = [];
  
  for (const item of dataArray) {
    try {
      const validationResult = await validateInspectionData(item.extractedData, item.fileType);
      results.push({
        fileId: item.fileId,
        validationResult,
      });
    } catch (error) {
      console.error(`Validation error for file ${item.fileId}:`, error);
      // エラーが発生した場合もフォールバック結果を含める
      results.push({
        fileId: item.fileId,
        validationResult: {
          isValid: false,
          overallScore: 0.0,
          validationDetails: {
            dimensionalInspection: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
            nonDestructiveInspection: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
            appearanceInspection: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
            colorToneInspection: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
            containerNumberValidation: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
            specificationCompliance: { status: 'info' as const, score: 0.0, message: 'バッチ検証エラー' },
          },
          recommendations: [],
          criticalIssues: ['バッチ検証処理でエラーが発生しました'],
          passFailJudgment: 'requires_review' as const,
        },
      });
    }
  }
  
  return results;
}
