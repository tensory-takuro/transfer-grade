/**
 * 容器番号の詳細検証機能
 */

export interface ContainerNumber {
  value: string;
  source: 'inspection_report' | 'mill_sheet' | 'material_report';
  extractedBy: 'ocr' | 'manual';
  confidence?: number;
}

export interface ContainerValidationRule {
  pattern: RegExp;
  description: string;
  category: 'format' | 'prefix' | 'checksum' | 'sequence';
  severity: 'error' | 'warning' | 'info';
}

export interface ContainerValidationResult {
  container: string;
  isValid: boolean;
  status: 'pass' | 'fail' | 'warning' | 'info';
  issues: Array<{
    rule: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
  }>;
  suggestions: string[];
  normalizedValue: string;
  metadata: {
    hasValidFormat: boolean;
    hasValidPrefix: boolean;
    hasValidChecksum: boolean;
    isInSequence: boolean;
  };
}

export interface ContainerSetValidationResult {
  containers: ContainerValidationResult[];
  setIssues: Array<{
    type: 'duplicate' | 'gap' | 'inconsistent_format' | 'missing_range';
    message: string;
    affectedContainers: string[];
  }>;
  rangeAnalysis: {
    startContainer: string;
    endContainer: string;
    expectedCount: number;
    actualCount: number;
    missingContainers: string[];
    duplicateContainers: string[];
  };
  overallStatus: 'pass' | 'fail' | 'warning';
}

/**
 * 標準的な容器番号検証ルール
 */
const DEFAULT_VALIDATION_RULES: ContainerValidationRule[] = [
  {
    pattern: /^[A-Z]{2,4}\d{6,12}$/,
    description: '容器番号は2-4文字のアルファベット + 6-12桁の数字の形式である必要があります',
    category: 'format',
    severity: 'error',
  },
  {
    pattern: /^[A-Z]{2,4}/,
    description: '容器番号は大文字のアルファベットで開始する必要があります',
    category: 'prefix',
    severity: 'error',
  },
  {
    pattern: /^\w{8,16}$/,
    description: '容器番号は8-16文字の範囲である必要があります',
    category: 'format',
    severity: 'warning',
  },
  {
    pattern: /^(?!.*(.)\1{3,})/,
    description: '容器番号に同じ文字が4回以上連続することは推奨されません',
    category: 'format',
    severity: 'warning',
  },
];

/**
 * 単一容器番号の検証
 */
export function validateContainerNumber(
  container: ContainerNumber,
  rules: ContainerValidationRule[] = DEFAULT_VALIDATION_RULES,
  existingContainers?: string[]
): ContainerValidationResult {
  const issues: Array<{
    rule: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
  }> = [];
  
  const suggestions: string[] = [];
  let normalizedValue = container.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  
  // 基本的な前処理
  if (container.value !== normalizedValue) {
    suggestions.push(`正規化された値: ${normalizedValue}`);
  }
  
  // ルールベース検証
  let hasValidFormat = true;
  let hasValidPrefix = true;
  let hasValidChecksum = true; // チェックサム検証は別途実装
  
  for (const rule of rules) {
    const matches = rule.pattern.test(normalizedValue);
    
    if (!matches) {
      issues.push({
        rule: rule.description,
        severity: rule.severity,
        message: rule.description,
      });
      
      if (rule.category === 'format' && rule.severity === 'error') {
        hasValidFormat = false;
      }
      if (rule.category === 'prefix' && rule.severity === 'error') {
        hasValidPrefix = false;
      }
    }
  }
  
  // 重複チェック
  if (existingContainers && existingContainers.includes(normalizedValue)) {
    issues.push({
      rule: 'duplicate_check',
      severity: 'error',
      message: '重複する容器番号が検出されました',
    });
  }
  
  // 信頼度が低い場合の警告
  if (container.confidence && container.confidence < 0.8) {
    issues.push({
      rule: 'confidence_check',
      severity: 'warning',
      message: `OCR信頼度が低い値です (${(container.confidence * 100).toFixed(1)}%)`,
    });
    suggestions.push('手動での確認を推奨します');
  }
  
  // フォーマット修正の提案
  if (!hasValidFormat) {
    const formatSuggestion = suggestContainerFormat(container.value);
    if (formatSuggestion) {
      suggestions.push(`推奨フォーマット: ${formatSuggestion}`);
    }
  }
  
  // 総合判定
  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  
  let status: 'pass' | 'fail' | 'warning' | 'info';
  if (errorCount > 0) {
    status = 'fail';
  } else if (warningCount > 0) {
    status = 'warning';
  } else {
    status = 'pass';
  }
  
  return {
    container: container.value,
    isValid: errorCount === 0,
    status,
    issues,
    suggestions,
    normalizedValue,
    metadata: {
      hasValidFormat,
      hasValidPrefix,
      hasValidChecksum,
      isInSequence: true, // セット検証で判定
    },
  };
}

/**
 * 容器番号セットの検証
 */
export function validateContainerSet(
  containers: ContainerNumber[],
  rules?: ContainerValidationRule[]
): ContainerSetValidationResult {
  // 個別容器の検証
  const existingValues = containers.map(c => c.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''));
  const containerResults = containers.map(container => 
    validateContainerNumber(container, rules, existingValues)
  );
  
  const setIssues: Array<{
    type: 'duplicate' | 'gap' | 'inconsistent_format' | 'missing_range';
    message: string;
    affectedContainers: string[];
  }> = [];
  
  // 重複検出
  const duplicates = findDuplicates(existingValues);
  if (duplicates.length > 0) {
    setIssues.push({
      type: 'duplicate',
      message: `重複する容器番号: ${duplicates.join(', ')}`,
      affectedContainers: duplicates,
    });
  }
  
  // フォーマット整合性チェック
  const formatPatterns = existingValues.map(extractFormatPattern);
  const uniquePatterns = [...new Set(formatPatterns)];
  if (uniquePatterns.length > 1) {
    setIssues.push({
      type: 'inconsistent_format',
      message: `異なるフォーマットの容器番号が混在しています: ${uniquePatterns.join(', ')}`,
      affectedContainers: existingValues,
    });
  }
  
  // シーケンス分析
  const rangeAnalysis = analyzeContainerRange(existingValues);
  
  // 欠番検出
  if (rangeAnalysis.missingContainers.length > 0) {
    setIssues.push({
      type: 'gap',
      message: `容器番号に欠番があります: ${rangeAnalysis.missingContainers.slice(0, 5).join(', ')}${rangeAnalysis.missingContainers.length > 5 ? ` 他${rangeAnalysis.missingContainers.length - 5}件` : ''}`,
      affectedContainers: rangeAnalysis.missingContainers,
    });
  }
  
  // 総合ステータス判定
  const hasErrors = containerResults.some(r => r.status === 'fail') || setIssues.some(i => i.type === 'duplicate');
  const hasWarnings = containerResults.some(r => r.status === 'warning') || setIssues.length > 0;
  
  let overallStatus: 'pass' | 'fail' | 'warning';
  if (hasErrors) {
    overallStatus = 'fail';
  } else if (hasWarnings) {
    overallStatus = 'warning';
  } else {
    overallStatus = 'pass';
  }
  
  return {
    containers: containerResults,
    setIssues,
    rangeAnalysis,
    overallStatus,
  };
}

/**
 * 容器番号のフォーマット提案
 */
function suggestContainerFormat(input: string): string | null {
  // 英数字のみを抽出
  const cleaned = input.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  
  if (cleaned.length < 6) {
    return null; // 短すぎる場合は提案しない
  }
  
  // 一般的なパターンに合わせて分割
  const alphaMatch = cleaned.match(/^([A-Z]+)/);
  const numericMatch = cleaned.match(/([0-9]+)$/);
  
  if (alphaMatch && numericMatch) {
    const alpha = alphaMatch[1];
    const numeric = numericMatch[1];
    
    // アルファベット部分を2-4文字に調整
    const adjustedAlpha = alpha.length > 4 ? alpha.substring(0, 4) : alpha.padEnd(2, 'X');
    // 数字部分を6桁以上に調整
    const adjustedNumeric = numeric.padStart(6, '0');
    
    return `${adjustedAlpha}${adjustedNumeric}`;
  }
  
  return null;
}

/**
 * 重複値の検出
 */
function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  
  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
    }
    seen.add(value);
  }
  
  return Array.from(duplicates);
}

/**
 * フォーマットパターンの抽出
 */
function extractFormatPattern(container: string): string {
  return container.replace(/[A-Z]/g, 'A').replace(/[0-9]/g, '9');
}

/**
 * 容器番号レンジの分析
 */
function analyzeContainerRange(containers: string[]): {
  startContainer: string;
  endContainer: string;
  expectedCount: number;
  actualCount: number;
  missingContainers: string[];
  duplicateContainers: string[];
} {
  if (containers.length === 0) {
    return {
      startContainer: '',
      endContainer: '',
      expectedCount: 0,
      actualCount: 0,
      missingContainers: [],
      duplicateContainers: [],
    };
  }
  
  // 数値部分でソート
  const sortedContainers = [...containers].sort((a, b) => {
    const aNum = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0;
    const bNum = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0;
    return aNum - bNum;
  });
  
  const startContainer = sortedContainers[0];
  const endContainer = sortedContainers[sortedContainers.length - 1];
  
  // 数値部分の範囲計算
  const startNum = parseInt(startContainer.replace(/[^0-9]/g, ''), 10) || 0;
  const endNum = parseInt(endContainer.replace(/[^0-9]/g, ''), 10) || 0;
  const expectedCount = endNum - startNum + 1;
  
  // 欠番の検出
  const missingContainers: string[] = [];
  const prefix = startContainer.replace(/[0-9]/g, '');
  
  for (let i = startNum; i <= endNum; i++) {
    const expectedContainer = prefix + i.toString().padStart(
      startContainer.replace(/[^0-9]/g, '').length,
      '0'
    );
    
    if (!containers.includes(expectedContainer)) {
      missingContainers.push(expectedContainer);
    }
  }
  
  // 重複の検出
  const duplicateContainers = findDuplicates(containers);
  
  return {
    startContainer,
    endContainer,
    expectedCount,
    actualCount: containers.length,
    missingContainers,
    duplicateContainers,
  };
}

/**
 * OCRテキストから容器番号を抽出
 */
export function extractContainerNumbers(
  ocrText: string,
  source: 'inspection_report' | 'mill_sheet' | 'material_report' = 'inspection_report'
): ContainerNumber[] {
  const patterns = [
    // 一般的な容器番号パターン
    /\b([A-Z]{2,4}[0-9]{6,12})\b/g,
    // ハイフン区切り
    /\b([A-Z]{2,4}-[0-9]{6,12})\b/g,
    // スペース区切り
    /\b([A-Z]{2,4}\s+[0-9]{6,12})\b/g,
    // 日本語文脈での抽出
    /容器\s*(?:No\.?|番号|#)\s*[:：]?\s*([A-Z0-9\-\s]{6,16})/gi,
    /Certificate\s*(?:No\.?|Number)\s*[:：]?\s*([A-Z0-9\-\s]{6,16})/gi,
  ];
  
  const extractedContainers: ContainerNumber[] = [];
  const seen = new Set<string>();
  
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(ocrText)) !== null) {
      const rawValue = match[1].trim();
      const normalizedValue = rawValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
      
      // 最小長チェック
      if (normalizedValue.length < 6 || seen.has(normalizedValue)) {
        continue;
      }
      
      seen.add(normalizedValue);
      extractedContainers.push({
        value: normalizedValue,
        source,
        extractedBy: 'ocr',
        confidence: calculateExtractionConfidence(rawValue, ocrText),
      });
    }
  }
  
  return extractedContainers;
}

/**
 * 抽出信頼度の計算
 */
function calculateExtractionConfidence(extractedValue: string, context: string): number {
  let confidence = 0.5; // ベース信頼度
  
  // 形式の妥当性
  if (/^[A-Z]{2,4}[0-9]{6,12}$/.test(extractedValue.replace(/[^A-Z0-9]/g, ''))) {
    confidence += 0.3;
  }
  
  // 文脈での確認
  const contextKeywords = ['容器', '番号', 'Certificate', 'No', 'Container'];
  const hasContext = contextKeywords.some(keyword => 
    context.toLowerCase().includes(keyword.toLowerCase())
  );
  
  if (hasContext) {
    confidence += 0.2;
  }
  
  // 文字の明瞭性（簡易判定）
  if (!/[il1o0]/.test(extractedValue.toLowerCase())) {
    confidence += 0.1; // 紛らわしい文字がない
  }
  
  return Math.min(1.0, confidence);
}
