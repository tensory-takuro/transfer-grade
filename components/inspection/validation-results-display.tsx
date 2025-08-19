"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
// import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Info, 
  BarChart3,
  TrendingUp,
  TrendingDown,
  AlertCircle
} from 'lucide-react';

interface ValidationDetail {
  status: 'pass' | 'fail' | 'warning' | 'info';
  score: number; // 0-1
  message: string;
  details?: string;
}

interface ValidationResult {
  isValid: boolean;
  overallScore: number; // 0-1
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

interface ValidationResultsDisplayProps {
  validationResults: ValidationResult[];
  recordId: string;
  canApprove?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
}

export function ValidationResultsDisplay({ 
  validationResults, 
  recordId,
  canApprove = false,
  onApprove,
  onReject
}: ValidationResultsDisplayProps) {
  const [expandedResults, setExpandedResults] = useState<{ [key: string]: boolean }>({});

  // スコア統計の計算
  const calculateScoreStats = () => {
    if (validationResults.length === 0) return { average: 0, max: 0, min: 0 };
    
    const scores = validationResults.map(r => r.overallScore);
    return {
      average: scores.reduce((a, b) => a + b, 0) / scores.length,
      max: Math.max(...scores),
      min: Math.min(...scores),
    };
  };

  // 全体的な合否判定の計算
  const calculateOverallJudgment = () => {
    if (validationResults.length === 0) return 'requires_review';
    
    const judgments = validationResults.map(r => r.passFailJudgment);
    
    if (judgments.includes('fail')) return 'fail';
    if (judgments.includes('requires_review')) return 'requires_review';
    if (judgments.includes('conditional_pass')) return 'conditional_pass';
    return 'pass';
  };

  // ステータスアイコンの取得
  const getStatusIcon = (status: string, size = 'h-4 w-4') => {
    switch (status) {
      case 'pass': return <CheckCircle className={`${size} text-green-600`} />;
      case 'fail': return <XCircle className={`${size} text-red-600`} />;
      case 'warning': 
      case 'conditional_pass': return <AlertTriangle className={`${size} text-yellow-600`} />;
      case 'requires_review': return <AlertCircle className={`${size} text-blue-600`} />;
      default: return <Info className={`${size} text-gray-600`} />;
    }
  };

  // ステータスバッジの取得
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pass': return <Badge className="bg-green-100 text-green-800">合格</Badge>;
      case 'fail': return <Badge className="bg-red-100 text-red-800">不合格</Badge>;
      case 'conditional_pass': return <Badge className="bg-yellow-100 text-yellow-800">条件付合格</Badge>;
      case 'requires_review': return <Badge className="bg-blue-100 text-blue-800">要確認</Badge>;
      default: return <Badge variant="outline">不明</Badge>;
    }
  };

  // 検証項目名の取得
  const getValidationItemName = (key: string) => {
    const names: { [key: string]: string } = {
      dimensionalInspection: '寸法測定検証',
      nonDestructiveInspection: '非破壊検査検証',
      appearanceInspection: '外観検査検証',
      colorToneInspection: '色調検査検証',
      containerNumberValidation: '容器番号検証',
      specificationCompliance: '規格準拠性検証',
    };
    return names[key] || key;
  };

  const scoreStats = calculateScoreStats();
  const overallJudgment = calculateOverallJudgment();

  if (validationResults.length === 0) {
    return (
      <Card className="info-dense">
        <CardContent className="info-dense p-6 text-center">
          <p className="text-muted-foreground">検証結果がありません</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 全体サマリー */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            検証結果サマリー
          </CardTitle>
          <CardDescription className="text-xs-dense">
            全{validationResults.length}件のファイルの検証結果
          </CardDescription>
        </CardHeader>
        <CardContent className="info-dense space-y-4">
          
          {/* 全体判定 */}
          <div className="flex items-center justify-between p-3 bg-muted/30 rounded">
            <div className="flex items-center gap-2">
              {getStatusIcon(overallJudgment, 'h-6 w-6')}
              <span className="text-lg font-semibold">全体判定</span>
            </div>
            <div className="text-right">
              {getStatusBadge(overallJudgment)}
              <div className="text-sm text-muted-foreground mt-1">
                平均スコア: {(scoreStats.average * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          {/* スコア統計 */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <TrendingUp className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium">最高</span>
              </div>
              <div className="text-lg font-bold text-green-600">
                {(scoreStats.max * 100).toFixed(1)}%
              </div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-medium">平均</span>
              </div>
              <div className="text-lg font-bold text-blue-600">
                {(scoreStats.average * 100).toFixed(1)}%
              </div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <TrendingDown className="h-4 w-4 text-orange-600" />
                <span className="text-sm font-medium">最低</span>
              </div>
              <div className="text-lg font-bold text-orange-600">
                {(scoreStats.min * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          {/* 進捗バー */}
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span>全体信頼度</span>
              <span>{(scoreStats.average * 100).toFixed(1)}%</span>
            </div>
            <Progress value={scoreStats.average * 100} className="h-2" />
          </div>

          {/* 承認ワークフロー */}
          {canApprove && (overallJudgment === 'pass' || overallJudgment === 'conditional_pass') && (
            <div className="flex gap-2 pt-2">
              <Button 
                onClick={onApprove}
                className="flex-1"
                variant={overallJudgment === 'pass' ? 'default' : 'secondary'}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                承認
              </Button>
              <Button 
                onClick={onReject}
                variant="outline"
                className="flex-1"
              >
                <XCircle className="mr-2 h-4 w-4" />
                差し戻し
              </Button>
            </div>
          )}

          {/* 要確認の場合の警告 */}
          {(overallJudgment === 'fail' || overallJudgment === 'requires_review') && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {overallJudgment === 'fail' 
                  ? '検証で不合格項目が検出されました。詳細を確認して対応が必要です。'
                  : '人による確認が必要な項目があります。詳細を確認してください。'
                }
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* 詳細検証結果 */}
      <div className="space-y-3">
        <h4 className="text-md font-medium">詳細検証結果</h4>
        {validationResults.map((result, index) => (
          <Card key={index} className="info-dense">
            <CardHeader 
              className="info-dense cursor-pointer"
              onClick={() => setExpandedResults(prev => ({ 
                ...prev, 
                [index]: !prev[index] 
              }))}
            >
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm-dense">
                  ファイル {index + 1}
                </CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {(result.overallScore * 100).toFixed(0)}%
                  </span>
                  {getStatusBadge(result.passFailJudgment)}
                </div>
              </div>
            </CardHeader>
            
            {expandedResults[index] && (
              <CardContent className="info-dense space-y-3">
                
                {/* 検証項目詳細 */}
                <div className="space-y-2">
                  <h5 className="text-xs font-medium text-muted-foreground">検証項目</h5>
                  {Object.entries(result.validationDetails).map(([key, detail]) => (
                    <div key={key} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(detail.status)}
                        <span className="text-sm">{getValidationItemName(key)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {(detail.score * 100).toFixed(0)}%
                        </span>
                        {getStatusBadge(detail.status)}
                      </div>
                    </div>
                  ))}
                </div>

                <hr className="border-t border-border my-2" />

                {/* 推奨事項 */}
                {result.recommendations.length > 0 && (
                  <div>
                    <h5 className="text-xs font-medium text-blue-600 mb-2">推奨事項</h5>
                    <ul className="text-xs space-y-1">
                      {result.recommendations.map((rec, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Info className="h-3 w-3 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 重要な問題 */}
                {result.criticalIssues.length > 0 && (
                  <div>
                    <h5 className="text-xs font-medium text-red-600 mb-2">重要な問題</h5>
                    <ul className="text-xs space-y-1">
                      {result.criticalIssues.map((issue, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="h-3 w-3 text-red-600 mt-0.5 flex-shrink-0" />
                          <span className="text-red-600">{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
