"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { 
  Brain, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Info, 
  Loader2, 
  ChevronDown,
  ChevronRight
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

interface LLMValidatorProps {
  uploadedFiles: any[];
  onValidationComplete: (results: any[]) => void;
}

export function LLMValidator({ uploadedFiles, onValidationComplete }: LLMValidatorProps) {
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<any[]>([]);
  const [progress, setProgress] = useState(0);
  const [openResults, setOpenResults] = useState<{ [key: string]: boolean }>({});

  // 単一ファイルのLLM検証
  const validateSingleFile = async (file: any) => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch('/api/llm/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          file_id: file.id,
          extracted_data: file.structured_data || {},
          file_type: file.file_type,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'LLM検証に失敗しました');
      }

      return await response.json();
    } catch (error) {
      console.error('Single file LLM validation error:', error);
      throw error;
    }
  };

  // バッチLLM検証
  const validateBatchFiles = async () => {
    setValidating(true);
    setProgress(0);

    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const filesWithOCRData = uploadedFiles.filter(
        file => file.structured_data && Object.keys(file.structured_data).length > 0
      );

      if (filesWithOCRData.length === 0) {
        toast.warning('OCR処理が完了したファイルがありません');
        return;
      }

      const batchData = filesWithOCRData.map(file => ({
        fileId: file.id,
        extractedData: file.structured_data,
        fileType: file.file_type,
      }));

      const response = await fetch('/api/llm/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          batch_mode: true,
          batch_data: batchData,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'バッチLLM検証に失敗しました');
      }

      const result = await response.json();
      
      // 結果を処理
      const validationResultsArray = result.batch_results.map((batchResult: any) => ({
        ...batchResult,
        filename: uploadedFiles.find(f => f.id === batchResult.fileId)?.filename || 'Unknown',
      }));

      setValidationResults(validationResultsArray);
      onValidationComplete(validationResultsArray);
      
      toast.success(`バッチLLM検証が完了しました（成功: ${result.success_count}, エラー: ${result.error_count}）`);

    } catch (error: any) {
      console.error('Batch LLM validation error:', error);
      toast.error(`LLM検証中にエラーが発生しました: ${error.message}`);
    } finally {
      setValidating(false);
      setProgress(100);
    }
  };

  // 検証項目の詳細表示
  const renderValidationDetail = (key: string, detail: ValidationDetail) => {
    const getStatusIcon = (status: string) => {
      switch (status) {
        case 'pass': return <CheckCircle className="h-4 w-4 text-green-600" />;
        case 'fail': return <XCircle className="h-4 w-4 text-red-600" />;
        case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
        case 'info': return <Info className="h-4 w-4 text-blue-600" />;
        default: return <Info className="h-4 w-4 text-gray-600" />;
      }
    };

    const getStatusBadge = (status: string) => {
      switch (status) {
        case 'pass': return <Badge className="bg-green-100 text-green-800">合格</Badge>;
        case 'fail': return <Badge className="bg-red-100 text-red-800">不合格</Badge>;
        case 'warning': return <Badge className="bg-yellow-100 text-yellow-800">注意</Badge>;
        case 'info': return <Badge variant="secondary">情報</Badge>;
        default: return <Badge variant="outline">不明</Badge>;
      }
    };

    const getItemName = (key: string) => {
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

    return (
      <div key={key} className="flex items-center justify-between p-2 border rounded">
        <div className="flex items-center gap-2">
          {getStatusIcon(detail.status)}
          <span className="text-sm font-medium">{getItemName(key)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            スコア: {(detail.score * 100).toFixed(0)}%
          </span>
          {getStatusBadge(detail.status)}
        </div>
      </div>
    );
  };

  const filesWithOCRData = uploadedFiles.filter(
    file => file.structured_data && Object.keys(file.structured_data).length > 0
  );

  return (
    <Card className="info-dense">
      <CardHeader className="info-dense">
        <CardTitle className="text-lg-dense flex items-center gap-2">
          <Brain className="h-5 w-5" />
          LLM検証処理
        </CardTitle>
        <CardDescription className="text-xs-dense">
          OCR抽出データをAIで論理的に検証し、合否判定を行います。
        </CardDescription>
      </CardHeader>
      <CardContent className="info-dense space-y-3">
        
        {/* 実行ボタンとステータス */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm">検証対象: {filesWithOCRData.length} ファイル</p>
              <p className="text-xs text-muted-foreground">
                OCR処理済みファイルのみ検証可能
              </p>
            </div>
            <Button
              onClick={validateBatchFiles}
              disabled={validating || filesWithOCRData.length === 0}
              className="min-w-[120px]"
            >
              {validating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  検証中...
                </>
              ) : (
                <>
                  <Brain className="mr-2 h-4 w-4" />
                  LLM検証開始
                </>
              )}
            </Button>
          </div>
          
          {validating && (
            <Progress value={progress} className="w-full" />
          )}
        </div>

        {/* 検証結果表示 */}
        {validationResults.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">検証結果</h4>
            {validationResults.map((result, index) => (
              <Collapsible
                key={result.fileId || index}
                open={openResults[result.fileId]}
                onOpenChange={(open) => 
                  setOpenResults(prev => ({ ...prev, [result.fileId]: open }))
                }
              >
                <CollapsibleTrigger asChild>
                  <div className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-muted/50">
                    <div className="flex items-center gap-2">
                      {openResults[result.fileId] ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <span className="text-sm font-medium">{result.filename}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {result.success && result.validationResult && (
                        <>
                          <span className="text-xs text-muted-foreground">
                            {(result.validationResult.overallScore * 100).toFixed(0)}%
                          </span>
                          <Badge
                            variant={
                              result.validationResult.passFailJudgment === 'pass' ? 'default' :
                              result.validationResult.passFailJudgment === 'fail' ? 'destructive' :
                              'secondary'
                            }
                          >
                            {(() => {
                              const judgmentMap: Record<string, string> = {
                                pass: '合格',
                                fail: '不合格',
                                conditional_pass: '条件付合格',
                                requires_review: '要確認',
                              };
                              return judgmentMap[result.validationResult.passFailJudgment] || '不明';
                            })()}
                          </Badge>
                        </>
                      )}
                      {!result.success && (
                        <Badge variant="destructive">エラー</Badge>
                      )}
                    </div>
                  </div>
                </CollapsibleTrigger>
                
                <CollapsibleContent className="px-2 pb-2">
                  {result.success && result.validationResult ? (
                    <div className="space-y-3 mt-2">
                      {/* 検証詳細 */}
                      <div className="space-y-1">
                        <h5 className="text-xs font-medium text-muted-foreground">検証項目</h5>
                        {Object.entries(result.validationResult.validationDetails).map(([key, detail]) =>
                          renderValidationDetail(key, detail as ValidationDetail)
                        )}
                      </div>

                      {/* 推奨事項 */}
                      {result.validationResult.recommendations.length > 0 && (
                        <div>
                          <h5 className="text-xs font-medium text-muted-foreground mb-1">推奨事項</h5>
                          <ul className="text-xs space-y-1">
                            {result.validationResult.recommendations.map((rec: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-1">
                                <span className="text-blue-600">•</span>
                                <span>{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 重要な問題 */}
                      {result.validationResult.criticalIssues.length > 0 && (
                        <div>
                          <h5 className="text-xs font-medium text-red-600 mb-1">重要な問題</h5>
                          <ul className="text-xs space-y-1">
                            {result.validationResult.criticalIssues.map((issue: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-1">
                                <span className="text-red-600">•</span>
                                <span className="text-red-600">{issue}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2 p-2 bg-red-50 rounded">
                      <p className="text-xs text-red-600">
                        エラー: {result.error || '検証に失敗しました'}
                      </p>
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
