/**
 * Feature 1.1: 検査成績表と受入検査記録表間のデータ一致確認ロジック
 */

import { InspectionReportData } from '@/lib/ai/inspection-report-ocr';

// 受入検査記録表のデータ型
export interface ReceiptInspectionRecord {
  id?: string;
  record_no?: string;
  product_name?: string;
  standard_grade?: string;      // 標準グレード
  inspected_grade?: string;     // 検査グレード
  container_no_start?: string;  // 容器番号開始
  container_no_end?: string;    // 容器番号終了
  quantity_inspected?: number;  // 検査数量
}

// データ一致確認結果
export interface DataMatchingResult {
  // グレード一致確認
  grade_validation: {
    is_match: boolean;
    inspection_report_grade: string;
    receipt_record_grade: string;
    normalized_grades: {
      inspection: string;
      receipt: string;
    };
    confidence: number;
    issues: string[];
  };
  
  // 容器番号一致確認
  container_validation: {
    is_match: boolean;
    inspection_containers: string[];
    receipt_range: {
      start?: string;
      end?: string;
    };
    overlap_count: number;
    missing_containers: string[];
    extra_containers: string[];
    confidence: number;
    issues: string[];
  };
  
  // 本数一致確認
  quantity_validation: {
    is_match: boolean;
    inspection_quantity: number;
    receipt_quantity: number;
    difference: number;
    confidence: number;
    issues: string[];
  };
  
  // 全体評価
  overall_assessment: {
    is_valid: boolean;
    confidence: number;
    critical_issues: string[];
    warnings: string[];
    recommendations: string[];
  };
}

/**
 * 検査成績表と受入検査記録表のデータ一致確認
 */
export function validateDataMatching(
  inspectionData: InspectionReportData,
  receiptRecord: ReceiptInspectionRecord
): DataMatchingResult {
  
  // グレード一致確認
  const gradeValidation = validateGradeMatching(
    inspectionData.grade,
    receiptRecord.standard_grade || receiptRecord.inspected_grade || ''
  );
  
  // 容器番号一致確認
  const containerValidation = validateContainerMatching(
    inspectionData.container_numbers,
    receiptRecord.container_no_start || '',
    receiptRecord.container_no_end || ''
  );
  
  // 本数一致確認
  const quantityValidation = validateQuantityMatching(
    inspectionData.quantity,
    receiptRecord.quantity_inspected || 0
  );
  
  // 全体評価
  const overallAssessment = generateOverallAssessment(
    gradeValidation,
    containerValidation,
    quantityValidation
  );
  
  return {
    grade_validation: gradeValidation,
    container_validation: containerValidation,
    quantity_validation: quantityValidation,
    overall_assessment: overallAssessment,
  };
}

/**
 * グレード一致確認
 */
function validateGradeMatching(
  inspectionGrade: string,
  receiptGrade: string
): DataMatchingResult['grade_validation'] {
  
  // グレードの正規化
  const normalizedInspection = normalizeGrade(inspectionGrade);
  const normalizedReceipt = normalizeGrade(receiptGrade);
  
  // 一致判定
  const isMatch = normalizedInspection === normalizedReceipt;
  
  // 信頼度計算
  let confidence = 0.5;
  if (isMatch && normalizedInspection.length > 0) confidence = 0.95;
  else if (normalizedInspection.length > 0 && normalizedReceipt.length > 0) confidence = 0.7;
  else if (normalizedInspection.length > 0 || normalizedReceipt.length > 0) confidence = 0.3;
  
  // 問題点の特定
  const issues: string[] = [];
  if (!isMatch) {
    if (!normalizedInspection) issues.push('検査成績表のグレードが抽出できませんでした');
    if (!normalizedReceipt) issues.push('受入検査記録表のグレードが設定されていません');
    if (normalizedInspection && normalizedReceipt) {
      issues.push(`グレードが一致しません: ${normalizedInspection} ≠ ${normalizedReceipt}`);
    }
  }
  
  return {
    is_match: isMatch,
    inspection_report_grade: inspectionGrade,
    receipt_record_grade: receiptGrade,
    normalized_grades: {
      inspection: normalizedInspection,
      receipt: normalizedReceipt,
    },
    confidence,
    issues,
  };
}

/**
 * 容器番号一致確認
 */
function validateContainerMatching(
  inspectionContainers: string[],
  receiptStart: string,
  receiptEnd: string
): DataMatchingResult['container_validation'] {
  
  // 受入検査記録表の容器番号範囲を展開
  const receiptContainers = receiptStart && receiptEnd ? 
    expandContainerRange(receiptStart, receiptEnd) : 
    (receiptStart ? [receiptStart] : []);
  
  // 重複と差分の計算
  const inspectionSet = new Set(inspectionContainers);
  const receiptSet = new Set(receiptContainers);
  
  const overlapCount = inspectionContainers.filter(num => receiptSet.has(num)).length;
  const missingContainers = receiptContainers.filter(num => !inspectionSet.has(num));
  const extraContainers = inspectionContainers.filter(num => !receiptSet.has(num));
  
  // 一致判定
  const isMatch = missingContainers.length === 0 && extraContainers.length === 0;
  
  // 信頼度計算
  let confidence = 0.5;
  if (isMatch && inspectionContainers.length > 0) confidence = 0.95;
  else if (overlapCount > 0) confidence = 0.7 * (overlapCount / Math.max(inspectionContainers.length, receiptContainers.length));
  
  // 問題点の特定
  const issues: string[] = [];
  if (missingContainers.length > 0) {
    issues.push(`受入記録にあるが検査成績表にない容器: ${missingContainers.join(', ')}`);
  }
  if (extraContainers.length > 0) {
    issues.push(`検査成績表にあるが受入記録にない容器: ${extraContainers.join(', ')}`);
  }
  
  return {
    is_match: isMatch,
    inspection_containers: inspectionContainers,
    receipt_range: { start: receiptStart, end: receiptEnd },
    overlap_count: overlapCount,
    missing_containers: missingContainers,
    extra_containers: extraContainers,
    confidence,
    issues,
  };
}

/**
 * 本数一致確認
 */
function validateQuantityMatching(
  inspectionQuantity: number,
  receiptQuantity: number
): DataMatchingResult['quantity_validation'] {
  
  const isMatch = inspectionQuantity === receiptQuantity;
  const difference = Math.abs(inspectionQuantity - receiptQuantity);
  
  // 信頼度計算
  let confidence = 0.5;
  if (isMatch && inspectionQuantity > 0) confidence = 0.95;
  else if (difference <= 2) confidence = 0.8; // 2個以内の差は許容範囲
  else if (difference <= 5) confidence = 0.6;
  
  // 問題点の特定
  const issues: string[] = [];
  if (!isMatch) {
    issues.push(`本数が一致しません: 検査成績表=${inspectionQuantity}, 受入記録=${receiptQuantity} (差分: ${difference})`);
  }
  
  return {
    is_match: isMatch,
    inspection_quantity: inspectionQuantity,
    receipt_quantity: receiptQuantity,
    difference,
    confidence,
    issues,
  };
}

/**
 * 全体評価の生成
 */
function generateOverallAssessment(
  gradeValidation: DataMatchingResult['grade_validation'],
  containerValidation: DataMatchingResult['container_validation'],
  quantityValidation: DataMatchingResult['quantity_validation']
): DataMatchingResult['overall_assessment'] {
  
  const allMatches = gradeValidation.is_match && 
                    containerValidation.is_match && 
                    quantityValidation.is_match;
  
  const averageConfidence = (
    gradeValidation.confidence + 
    containerValidation.confidence + 
    quantityValidation.confidence
  ) / 3;
  
  // 重要な問題の収集
  const criticalIssues: string[] = [];
  const warnings: string[] = [];
  
  if (!gradeValidation.is_match) {
    criticalIssues.push(...gradeValidation.issues);
  }
  
  if (!containerValidation.is_match) {
    if (containerValidation.overlap_count === 0) {
      criticalIssues.push(...containerValidation.issues);
    } else {
      warnings.push(...containerValidation.issues);
    }
  }
  
  if (!quantityValidation.is_match) {
    if (quantityValidation.difference > 5) {
      criticalIssues.push(...quantityValidation.issues);
    } else {
      warnings.push(...quantityValidation.issues);
    }
  }
  
  // 推奨事項
  const recommendations: string[] = [];
  if (criticalIssues.length > 0) {
    recommendations.push('データの不一致があります。手動で確認・修正してください。');
  }
  if (warnings.length > 0) {
    recommendations.push('軽微な差異があります。必要に応じて確認してください。');
  }
  if (allMatches) {
    recommendations.push('すべてのデータが一致しています。自動転記を実行できます。');
  }
  
  return {
    is_valid: criticalIssues.length === 0,
    confidence: averageConfidence,
    critical_issues: criticalIssues,
    warnings,
    recommendations,
  };
}

/**
 * グレードの正規化（表記揺れ対応）
 */
function normalizeGrade(grade: string): string {
  if (!grade) return '';
  
  return grade
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[－−]/g, '-') // 全角ダッシュを半角に
    .trim();
}

/**
 * 容器番号範囲の展開
 */
function expandContainerRange(start: string, end: string): string[] {
  // 数値部分を抽出
  const startMatch = start.match(/(\d+)$/);
  const endMatch = end.match(/(\d+)$/);
  
  if (!startMatch || !endMatch) {
    return [start, end];
  }
  
  const startNum = parseInt(startMatch[1]);
  const endNum = parseInt(endMatch[1]);
  const prefix = start.replace(/\d+$/, '');
  
  if (startNum > endNum) {
    return [start, end];
  }
  
  const expanded = [];
  for (let i = startNum; i <= endNum; i++) {
    expanded.push(prefix + i.toString());
  }
  
  return expanded;
}
