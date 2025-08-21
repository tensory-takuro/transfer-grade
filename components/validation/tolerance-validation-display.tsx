"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Ruler,
  TrendingUp,
  Target,
  Loader2,
  BarChart3
} from 'lucide-react';

interface DimensionToleranceResult {
  dimension: string;
  measured_value: number;
  nominal_value: number;
  upper_limit: number;
  lower_limit: number;
  deviation: number;
  tolerance_utilization: number;
  is_within_tolerance: boolean;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details: string;
}

interface ToleranceValidationSummary {
  total_dimensions: number;
  pass_count: number;
  fail_count: number;
  warning_count: number;
  overall_status: 'pass' | 'fail' | 'warning';
  failed_dimensions: string[];
  warning_dimensions: string[];
  pass_rate: number;
}

interface ToleranceValidationDisplayProps {
  productGrade: string;
  measurements: Array<{
    dimension: string;
    measured_value: number;
    unit: string;
  }>;
  ocrData?: any;
  onValidationComplete?: (results: any) => void;
}

export function ToleranceValidationDisplay({ 
  productGrade, 
  measurements, 
  ocrData, 
  onValidationComplete 
}: ToleranceValidationDisplayProps) {
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<DimensionToleranceResult[]>([]);
  const [summary, setSummary] = useState<ToleranceValidationSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 公差判定実行
  const handleValidation = async () => {
    try {
      setValidating(true);
      setError(null);
      
      const response = await fetch('/api/tolerance-validation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_grade: productGrade,
          measurements,
          ocr_data: ocrData
        }),
      });

      const result = await response.json();
      
      if (result.success) {
        setValidationResults(result.validation_results);
        setSummary(result.summary);
        onValidationComplete?.(result);
        toast.success(result.message);
      } else {
        throw new Error(result.error || '公差判定に失敗しました');
      }

    } catch (error: any) {
      console.error('Validation error:', error);
      setError(error.message);
      toast.error(`公差判定エラー: ${error.message}`);
    } finally {
      setValidating(false);
    }
  };

  // ステータス別のアイコンとスタイル
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'pass':
        return {
          icon: <CheckCircle className="h-4 w-4" />,
          badge: <Badge className="bg-green-100 text-green-800">合格</Badge>,
          color: 'text-green-600'
        };
      case 'fail':
        return {
          icon: <XCircle className="h-4 w-4" />,
          badge: <Badge className="bg-red-100 text-red-800">不合格</Badge>,
          color: 'text-red-600'
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="h-4 w-4" />,
          badge: <Badge className="bg-yellow-100 text-yellow-800">要注意</Badge>,
          color: 'text-yellow-600'
        };
      default:
        return {
          icon: <Target className="h-4 w-4" />,
          badge: <Badge variant="secondary">不明</Badge>,
          color: 'text-gray-600'
        };
    }
  };

  // 全体ステータスの表示
  const getOverallStatusDisplay = (status: string) => {
    switch (status) {
      case 'pass':
        return {
          icon: <CheckCircle className="h-6 w-6 text-green-600" />,
          title: '全寸法合格',
          description: 'すべての寸法が公差範囲内です',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-200'
        };
      case 'fail':
        return {
          icon: <XCircle className="h-6 w-6 text-red-600" />,
          title: '不合格あり',
          description: '公差範囲外の寸法があります',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-200'
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="h-6 w-6 text-yellow-600" />,
          title: '要注意',
          description: '公差限界に近い寸法があります',
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-200'
        };
      default:
        return {
          icon: <Target className="h-6 w-6 text-gray-600" />,
          title: '判定待ち',
          description: '公差判定を実行してください',
          bgColor: 'bg-gray-50',
          borderColor: 'border-gray-200'
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* 判定実行ボタン */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ruler className="h-5 w-5" />
            寸法公差判定
          </CardTitle>
          <CardDescription>
            製品グレード「{productGrade}」の受入規格標準書と照合します
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              対象寸法: {measurements.length}件
            </div>
            <Button 
              onClick={handleValidation}
              disabled={validating || measurements.length === 0}
            >
              {validating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  判定中...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4 mr-2" />
                  公差判定実行
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* エラー表示 */}
      {error && (
        <Alert className="border-red-200 bg-red-50">
          <XCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            {error}
          </AlertDescription>
        </Alert>
      )}

      {/* 判定結果サマリー */}
      {summary && (
        <Card className={`${getOverallStatusDisplay(summary.overall_status).bgColor} ${getOverallStatusDisplay(summary.overall_status).borderColor} border-2`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {getOverallStatusDisplay(summary.overall_status).icon}
              {getOverallStatusDisplay(summary.overall_status).title}
            </CardTitle>
            <CardDescription>
              {getOverallStatusDisplay(summary.overall_status).description}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{summary.pass_count}</div>
                <div className="text-sm text-muted-foreground">合格</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{summary.fail_count}</div>
                <div className="text-sm text-muted-foreground">不合格</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">{summary.warning_count}</div>
                <div className="text-sm text-muted-foreground">要注意</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{summary.pass_rate}%</div>
                <div className="text-sm text-muted-foreground">合格率</div>
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>合格率</span>
                <span>{summary.pass_rate}%</span>
              </div>
              <Progress value={summary.pass_rate} className="h-2" />
            </div>

            {/* 不合格・要注意寸法の表示 */}
            {summary.failed_dimensions.length > 0 && (
              <div className="mt-4 p-3 bg-red-100 rounded-lg">
                <div className="font-medium text-red-800 mb-1">不合格寸法</div>
                <div className="text-sm text-red-700">
                  {summary.failed_dimensions.join(', ')}
                </div>
              </div>
            )}
            
            {summary.warning_dimensions.length > 0 && (
              <div className="mt-2 p-3 bg-yellow-100 rounded-lg">
                <div className="font-medium text-yellow-800 mb-1">要注意寸法</div>
                <div className="text-sm text-yellow-700">
                  {summary.warning_dimensions.join(', ')}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 詳細判定結果 */}
      {validationResults.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              寸法別判定結果
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {validationResults.map((result, index) => {
                const statusDisplay = getStatusDisplay(result.status);
                return (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-lg">{result.dimension}寸法</span>
                        {statusDisplay.badge}
                      </div>
                      <div className={`flex items-center gap-1 ${statusDisplay.color}`}>
                        {statusDisplay.icon}
                        <span className="font-medium">{result.message}</span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground">実測値</div>
                        <div className="font-medium">{result.measured_value}mm</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">公差範囲</div>
                        <div className="font-medium">
                          {result.lower_limit.toFixed(3)} ～ {result.upper_limit.toFixed(3)}mm
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">偏差</div>
                        <div className={`font-medium ${result.deviation >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                          {result.deviation >= 0 ? '+' : ''}{result.deviation.toFixed(3)}mm
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">公差利用率</div>
                        <div className="font-medium">
                          {(result.tolerance_utilization * 100).toFixed(1)}%
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-2 text-sm text-muted-foreground">
                      {result.details}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
