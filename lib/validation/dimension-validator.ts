/**
 * 寸法測定結果の高度な検証ロジック
 */

export interface DimensionSpec {
  nominal: number; // 公称値
  upperTolerance: number; // 上限公差
  lowerTolerance: number; // 下限公差
  unit: string; // 単位 (mm, μm, etc.)
}

export interface MeasuredValue {
  value: number;
  unit: string;
  method: string; // 測定方法
  uncertainty?: number; // 測定不確かさ
}

export interface DimensionValidationResult {
  isValid: boolean;
  status: 'pass' | 'fail' | 'warning' | 'requires_review';
  deviation: number; // 公称値からの偏差
  deviationPercent: number; // 偏差率
  toleranceUtilization: number; // 公差利用率 (0-1)
  cpk?: number; // 工程能力指数（複数測定値がある場合）
  message: string;
  details: string;
}

/**
 * 寸法測定値の検証
 */
export function validateDimension(
  measured: MeasuredValue,
  spec: DimensionSpec,
  additionalMeasurements?: MeasuredValue[]
): DimensionValidationResult {
  
  // 単位の統一
  const normalizedMeasured = normalizeUnit(measured, spec.unit);
  
  // 公差範囲の計算
  const upperLimit = spec.nominal + spec.upperTolerance;
  const lowerLimit = spec.nominal + spec.lowerTolerance;
  
  // 偏差計算
  const deviation = normalizedMeasured.value - spec.nominal;
  const deviationPercent = (deviation / spec.nominal) * 100;
  
  // 公差利用率の計算
  const toleranceRange = upperLimit - lowerLimit;
  let toleranceUtilization: number;
  
  if (deviation >= 0) {
    toleranceUtilization = deviation / spec.upperTolerance;
  } else {
    toleranceUtilization = Math.abs(deviation) / Math.abs(spec.lowerTolerance);
  }
  
  // 基本的な合否判定
  const isWithinTolerance = normalizedMeasured.value >= lowerLimit && normalizedMeasured.value <= upperLimit;
  
  // 複数測定値がある場合の工程能力指数計算
  let cpk: number | undefined;
  if (additionalMeasurements && additionalMeasurements.length > 2) {
    cpk = calculateCpk([normalizedMeasured, ...additionalMeasurements], spec);
  }
  
  // 詳細判定
  let status: 'pass' | 'fail' | 'warning' | 'requires_review';
  let message: string;
  let details: string;
  
  if (!isWithinTolerance) {
    status = 'fail';
    message = '寸法が公差範囲外です';
    details = `測定値 ${normalizedMeasured.value}${spec.unit} は許容範囲 ${lowerLimit}${spec.unit} ～ ${upperLimit}${spec.unit} を外れています。偏差: ${deviation.toFixed(3)}${spec.unit}`;
  } else if (toleranceUtilization > 0.8) {
    status = 'warning';
    message = '公差限界に近い値です';
    details = `公差利用率が${(toleranceUtilization * 100).toFixed(1)}%と高く、製造ばらつきに注意が必要です。`;
  } else if (cpk && cpk < 1.33) {
    status = 'warning';
    message = '工程能力が不足している可能性があります';
    details = `Cpk値: ${cpk.toFixed(2)} < 1.33。工程改善の検討を推奨します。`;
  } else {
    status = 'pass';
    message = '寸法は規格内です';
    details = `測定値 ${normalizedMeasured.value}${spec.unit}、偏差 ${deviation.toFixed(3)}${spec.unit}、公差利用率 ${(toleranceUtilization * 100).toFixed(1)}%`;
  }
  
  return {
    isValid: isWithinTolerance,
    status,
    deviation,
    deviationPercent,
    toleranceUtilization,
    cpk,
    message,
    details,
  };
}

/**
 * 複数寸法の一括検証
 */
export function validateDimensions(
  measurements: Array<{ measured: MeasuredValue; spec: DimensionSpec; item: string }>
): Array<{ item: string; result: DimensionValidationResult }> {
  return measurements.map(({ measured, spec, item }) => ({
    item,
    result: validateDimension(measured, spec),
  }));
}

/**
 * 単位の正規化
 */
function normalizeUnit(measured: MeasuredValue, targetUnit: string): MeasuredValue {
  const conversionFactors: Record<string, Record<string, number>> = {
    'mm': { 'mm': 1, 'μm': 0.001, 'cm': 10, 'm': 1000 },
    'μm': { 'mm': 1000, 'μm': 1, 'cm': 10000, 'm': 1000000 },
    'cm': { 'mm': 0.1, 'μm': 0.0001, 'cm': 1, 'm': 100 },
    'm': { 'mm': 0.001, 'μm': 0.000001, 'cm': 0.01, 'm': 1 },
  };
  
  const factor = conversionFactors[measured.unit]?.[targetUnit];
  if (!factor) {
    // 変換できない場合は元の値をそのまま返す
    return measured;
  }
  
  return {
    ...measured,
    value: measured.value * factor,
    unit: targetUnit,
  };
}

/**
 * 工程能力指数（Cpk）の計算
 */
function calculateCpk(measurements: MeasuredValue[], spec: DimensionSpec): number {
  const values = measurements.map(m => m.value);
  const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
  
  // 標準偏差の計算
  const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / (values.length - 1);
  const standardDeviation = Math.sqrt(variance);
  
  // 上限・下限の工程能力指数
  const upperLimit = spec.nominal + spec.upperTolerance;
  const lowerLimit = spec.nominal + spec.lowerTolerance;
  
  const cpkUpper = (upperLimit - mean) / (3 * standardDeviation);
  const cpkLower = (mean - lowerLimit) / (3 * standardDeviation);
  
  // Cpkは小さい方の値
  return Math.min(cpkUpper, cpkLower);
}

/**
 * 寸法データのパース（OCR結果から）
 */
export function parseDimensionData(ocrText: string): Array<{
  item: string;
  measured: MeasuredValue;
  spec?: DimensionSpec;
}> {
  const results: Array<{
    item: string;
    measured: MeasuredValue;
    spec?: DimensionSpec;
  }> = [];
  
  // 一般的な寸法データのパターン
  const dimensionPatterns = [
    // "外径: 50.2mm (50±0.1)"
    /(\w+(?:径|厚|幅|長|高))\s*[:：]\s*([0-9.]+)\s*([a-zA-Zμ]+)\s*(?:\(\s*([0-9.]+)\s*[±]\s*([0-9.]+)\s*\))?/g,
    // "直径 φ50.2±0.1"
    /(\w+(?:径|厚|幅|長|高))\s*[φΦ]?\s*([0-9.]+)\s*[±]\s*([0-9.]+)\s*([a-zA-Zμ]+)?/g,
  ];
  
  for (const pattern of dimensionPatterns) {
    let match;
    while ((match = pattern.exec(ocrText)) !== null) {
      const [, item, valueStr, unit, nominalStr, toleranceStr] = match;
      
      const measured: MeasuredValue = {
        value: parseFloat(valueStr),
        unit: unit || 'mm',
        method: 'unknown', // OCRからは測定方法は取得困難
      };
      
      let spec: DimensionSpec | undefined;
      if (nominalStr && toleranceStr) {
        spec = {
          nominal: parseFloat(nominalStr),
          upperTolerance: parseFloat(toleranceStr),
          lowerTolerance: -parseFloat(toleranceStr), // 対称公差と仮定
          unit: unit || 'mm',
        };
      }
      
      results.push({ item, measured, spec });
    }
  }
  
  return results;
}

/**
 * 寸法検証のサマリー作成
 */
export function createDimensionSummary(
  validationResults: Array<{ item: string; result: DimensionValidationResult }>
): {
  totalItems: number;
  passCount: number;
  failCount: number;
  warningCount: number;
  overallStatus: 'pass' | 'fail' | 'warning';
  criticalIssues: string[];
  recommendations: string[];
} {
  const totalItems = validationResults.length;
  const passCount = validationResults.filter(r => r.result.status === 'pass').length;
  const failCount = validationResults.filter(r => r.result.status === 'fail').length;
  const warningCount = validationResults.filter(r => r.result.status === 'warning').length;
  
  const criticalIssues: string[] = [];
  const recommendations: string[] = [];
  
  // 不合格項目の抽出
  validationResults
    .filter(r => r.result.status === 'fail')
    .forEach(r => {
      criticalIssues.push(`${r.item}: ${r.result.message}`);
    });
  
  // 推奨事項の作成
  const highToleranceItems = validationResults.filter(r => r.result.toleranceUtilization > 0.7);
  if (highToleranceItems.length > 0) {
    recommendations.push(`${highToleranceItems.length}項目で公差利用率が70%を超えています。製造工程の見直しを検討してください。`);
  }
  
  const lowCpkItems = validationResults.filter(r => r.result.cpk && r.result.cpk < 1.33);
  if (lowCpkItems.length > 0) {
    recommendations.push(`${lowCpkItems.length}項目で工程能力指数が1.33未満です。品質安定性の向上が必要です。`);
  }
  
  // 総合判定
  let overallStatus: 'pass' | 'fail' | 'warning';
  if (failCount > 0) {
    overallStatus = 'fail';
  } else if (warningCount > 0) {
    overallStatus = 'warning';
  } else {
    overallStatus = 'pass';
  }
  
  return {
    totalItems,
    passCount,
    failCount,
    warningCount,
    overallStatus,
    criticalIssues,
    recommendations,
  };
}
