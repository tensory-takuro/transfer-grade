/**
 * 寸法公差判定ロジック（Cpk除外版）
 * 検査成績表の実測値が受入規格標準書の公差範囲内に収まっているかを判定
 */

export interface ToleranceSpec {
  plus: number;    // 上限公差
  minus: number;   // 下限公差
}

export interface DimensionRange {
  min: number;     // 最小許容値
  max: number;     // 最大許容値
}

export interface MeasuredValue {
  value: number;   // 実測値
  unit: string;    // 単位 (mm等)
}

export interface DimensionToleranceResult {
  dimension: string;              // 寸法名 (A, B, C等)
  measured_value: number;         // 実測値
  nominal_value: number;          // 公称値（範囲の中央値）
  upper_limit: number;            // 上限値
  lower_limit: number;            // 下限値
  deviation: number;              // 偏差（実測値 - 公称値）
  tolerance_utilization: number;  // 公差利用率 (0-1)
  is_within_tolerance: boolean;   // 公差内判定
  status: 'pass' | 'fail' | 'warning';
  message: string;                // 判定メッセージ
  details: string;                // 詳細説明
}

export interface DimensionSpec {
  tolerance: ToleranceSpec;       // 公差情報
  range: DimensionRange;          // 寸法範囲
  method: string;                 // 測定法
  frequency: string;              // 検査頻度
}

/**
 * 単一寸法の公差判定
 */
export function validateDimensionTolerance(
  dimension: string,
  measuredValue: MeasuredValue,
  spec: DimensionSpec
): DimensionToleranceResult {
  
  // 公称値の計算（範囲の中央値）
  const nominalValue = (spec.range.min + spec.range.max) / 2;
  
  // 公差範囲の計算
  const upperLimit = nominalValue + spec.tolerance.plus;
  const lowerLimit = nominalValue + spec.tolerance.minus;
  
  // 偏差計算
  const deviation = measuredValue.value - nominalValue;
  
  // 公差利用率の計算
  let toleranceUtilization: number;
  if (deviation >= 0) {
    // プラス側の公差利用率
    toleranceUtilization = spec.tolerance.plus !== 0 ? 
      deviation / spec.tolerance.plus : 0;
  } else {
    // マイナス側の公差利用率
    toleranceUtilization = spec.tolerance.minus !== 0 ? 
      Math.abs(deviation) / Math.abs(spec.tolerance.minus) : 0;
  }
  
  // 基本的な合否判定
  const isWithinTolerance = measuredValue.value >= lowerLimit && measuredValue.value <= upperLimit;
  
  // 詳細判定とメッセージ生成
  let status: 'pass' | 'fail' | 'warning';
  let message: string;
  let details: string;
  
  if (!isWithinTolerance) {
    status = 'fail';
    message = '公差範囲外';
    details = `実測値 ${measuredValue.value}${measuredValue.unit} は許容範囲 ${lowerLimit.toFixed(3)}${measuredValue.unit} ～ ${upperLimit.toFixed(3)}${measuredValue.unit} を外れています。偏差: ${deviation.toFixed(3)}${measuredValue.unit}`;
  } else if (toleranceUtilization > 0.8) {
    status = 'warning';
    message = '公差限界に近い';
    details = `公差利用率が${(toleranceUtilization * 100).toFixed(1)}%と高く、製造ばらつきに注意が必要です。偏差: ${deviation.toFixed(3)}${measuredValue.unit}`;
  } else {
    status = 'pass';
    message = '規格内';
    details = `実測値 ${measuredValue.value}${measuredValue.unit}、偏差 ${deviation.toFixed(3)}${measuredValue.unit}、公差利用率 ${(toleranceUtilization * 100).toFixed(1)}%`;
  }
  
  return {
    dimension,
    measured_value: measuredValue.value,
    nominal_value: nominalValue,
    upper_limit: upperLimit,
    lower_limit: lowerLimit,
    deviation,
    tolerance_utilization: toleranceUtilization,
    is_within_tolerance: isWithinTolerance,
    status,
    message,
    details,
  };
}

/**
 * 複数寸法の一括公差判定
 */
export function validateMultipleDimensionTolerances(
  measurements: Array<{
    dimension: string;
    measured_value: number;
    unit: string;
  }>,
  acceptanceStandard: any // acceptance_standardsテーブルのレコード
): Array<DimensionToleranceResult> {
  
  const results: Array<DimensionToleranceResult> = [];
  const dimensionKeys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  
  for (const measurement of measurements) {
    const dimensionKey = measurement.dimension.toLowerCase();
    
    if (!dimensionKeys.includes(dimensionKey)) {
      continue; // 対象外の寸法はスキップ
    }
    
    // マスタデータから該当寸法の仕様を取得
    const tolerance = acceptanceStandard[`dimension_${dimensionKey}_tolerance`];
    const range = acceptanceStandard[`dimension_${dimensionKey}_range`];
    const method = acceptanceStandard[`dimension_${dimensionKey}_method`];
    const frequency = acceptanceStandard[`dimension_${dimensionKey}_frequency`];
    
    // 必要なデータが揃っているかチェック
    if (!tolerance || !range) {
      console.warn(`${measurement.dimension}寸法のマスタデータが不完全です`);
      continue;
    }
    
    const spec: DimensionSpec = {
      tolerance,
      range,
      method: method || '不明',
      frequency: frequency || '不明'
    };
    
    const measuredValue: MeasuredValue = {
      value: measurement.measured_value,
      unit: measurement.unit
    };
    
    const result = validateDimensionTolerance(
      measurement.dimension.toUpperCase(),
      measuredValue,
      spec
    );
    
    results.push(result);
  }
  
  return results;
}

/**
 * 判定結果のサマリー作成
 */
export function createToleranceValidationSummary(
  results: Array<DimensionToleranceResult>
): {
  total_dimensions: number;
  pass_count: number;
  fail_count: number;
  warning_count: number;
  overall_status: 'pass' | 'fail' | 'warning';
  failed_dimensions: string[];
  warning_dimensions: string[];
  pass_rate: number;
} {
  
  const totalDimensions = results.length;
  const passCount = results.filter(r => r.status === 'pass').length;
  const failCount = results.filter(r => r.status === 'fail').length;
  const warningCount = results.filter(r => r.status === 'warning').length;
  
  const failedDimensions = results
    .filter(r => r.status === 'fail')
    .map(r => r.dimension);
    
  const warningDimensions = results
    .filter(r => r.status === 'warning')
    .map(r => r.dimension);
  
  // 全体判定
  let overallStatus: 'pass' | 'fail' | 'warning';
  if (failCount > 0) {
    overallStatus = 'fail';
  } else if (warningCount > 0) {
    overallStatus = 'warning';
  } else {
    overallStatus = 'pass';
  }
  
  const passRate = totalDimensions > 0 ? (passCount / totalDimensions) * 100 : 0;
  
  return {
    total_dimensions: totalDimensions,
    pass_count: passCount,
    fail_count: failCount,
    warning_count: warningCount,
    overall_status: overallStatus,
    failed_dimensions: failedDimensions,
    warning_dimensions: warningDimensions,
    pass_rate: Math.round(passRate * 10) / 10, // 小数点第1位まで
  };
}

/**
 * 検査成績表のOCRデータから測定値を抽出
 */
export function extractMeasurementsFromOCRData(ocrData: any): Array<{
  dimension: string;
  measured_value: number;
  unit: string;
}> {
  
  const measurements: Array<{
    dimension: string;
    measured_value: number;
    unit: string;
  }> = [];
  
  // OCRデータの構造に応じて測定値を抽出
  if (ocrData.measurements && Array.isArray(ocrData.measurements)) {
    // measurements配列から抽出
    for (const measurement of ocrData.measurements) {
      const dimensionKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      
      for (const key of dimensionKeys) {
        if (measurement[key] !== undefined && measurement[key] !== null) {
          const value = parseFloat(measurement[key]);
          if (!isNaN(value)) {
            measurements.push({
              dimension: key,
              measured_value: value,
              unit: 'mm' // デフォルト単位
            });
          }
        }
      }
    }
  }
  
  return measurements;
}

/**
 * 公差判定結果を文字列で表現（ログ用）
 */
export function formatToleranceValidationResult(result: DimensionToleranceResult): string {
  const statusEmoji = {
    'pass': '✅',
    'warning': '⚠️',
    'fail': '❌'
  };
  
  return `${statusEmoji[result.status]} ${result.dimension}寸法: ${result.measured_value}mm (${result.message}) - ${result.details}`;
}
