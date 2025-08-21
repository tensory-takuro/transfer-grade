"use client";

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  FileText, 
  ArrowRight, 
  CheckCircle, 
  AlertTriangle, 
  Loader2,
  Eye,
  Download
} from 'lucide-react';

interface UploadedFile {
  id: string;
  filename: string;
  file_type: string;
  storage_path: string;
}

interface InspectionReportData {
  grade: string;
  container_numbers: string[];
  quantity: number;
  container_extraction_method: 'single' | 'range' | 'list';
  quantity_calculation_method: 'explicit' | 'count' | 'range';
  grade_confidence: number;
  container_confidence: number;
  quantity_confidence: number;
  overall_confidence: number;
}

interface DataMatchingResult {
  grade_validation: {
    is_match: boolean;
    inspection_report_grade: string;
    receipt_record_grade: string;
    confidence: number;
    issues: string[];
  };
  container_validation: {
    is_match: boolean;
    overlap_count: number;
    missing_containers: string[];
    extra_containers: string[];
    confidence: number;
    issues: string[];
  };
  quantity_validation: {
    is_match: boolean;
    inspection_quantity: number;
    receipt_quantity: number;
    difference: number;
    confidence: number;
    issues: string[];
  };
  overall_assessment: {
    is_valid: boolean;
    confidence: number;
    critical_issues: string[];
    warnings: string[];
    recommendations: string[];
  };
}

interface ExtractionResult {
  file_id: string;
  filename: string;
  inspection_data: InspectionReportData;
  matching_result?: DataMatchingResult;
  processing_status: 'success' | 'partial' | 'failed';
  can_auto_transfer: boolean;
}

interface BasicInfoExtractorProps {
  inspectionReportFiles: UploadedFile[];
  onExtractionComplete?: (result: ExtractionResult) => void;
}

export function BasicInfoExtractor({ inspectionReportFiles, onExtractionComplete }: BasicInfoExtractorProps) {
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<ExtractionResult[]>([]);
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null);
  const [transferring, setTransferring] = useState<string | null>(null);

  // 基本情報抽出処理
  const extractBasicInfo = useCallback(async (file: UploadedFile) => {
    setProcessing(true);
    setSelectedFile(file);
    
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      toast.info(`${file.filename} の基本情報を抽出しています...`);

      const response = await fetch('/api/inspection-reports/extract-basic-info', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ 
          file_id: file.id,
          receipt_record_id: null // 新規作成
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '基本情報抽出に失敗しました');
      }

      const result: ExtractionResult = await response.json();
      
      setResults(prev => {
        const newResults = prev.filter(r => r.file_id !== file.id);
        return [...newResults, result];
      });

      onExtractionComplete?.(result);

      if (result.processing_status === 'success') {
        toast.success('基本情報の抽出が完了しました');
      } else if (result.processing_status === 'partial') {
        toast.warning('基本情報を部分的に抽出しました');
      } else {
        toast.error('基本情報の抽出に失敗しました');
      }

    } catch (error) {
      console.error('基本情報抽出エラー:', error);
      toast.error('基本情報抽出中にエラーが発生しました');
    } finally {
      setProcessing(false);
      setSelectedFile(null);
    }
  }, [onExtractionComplete]);

  // 自動転記処理
  const autoTransfer = useCallback(async (result: ExtractionResult) => {
    setTransferring(result.file_id);
    
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      toast.info('受入検査記録表に転記しています...');

      const response = await fetch('/api/inspection-reports/auto-transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          file_id: result.file_id,
          inspection_data: result.inspection_data,
          receipt_record_id: null, // 新規作成
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '自動転記に失敗しました');
      }

      const transferResult = await response.json();
      toast.success('受入検査記録表に転記しました');
      
      console.log('転記完了:', transferResult);

    } catch (error) {
      console.error('自動転記エラー:', error);
      toast.error('自動転記中にエラーが発生しました');
    } finally {
      setTransferring(null);
    }
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800 border border-green-200">成功</Badge>;
      case 'partial':
        return <Badge className="bg-yellow-100 text-yellow-800 border border-yellow-200">部分成功</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800 border border-red-200">失敗</Badge>;
      default:
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">未完了</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* 機能説明 */}
      <Card className="info-dense">
        <CardHeader className="p-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5" />
            基本情報抽出・連携
          </CardTitle>
          <CardDescription className="text-xs">
            検査成績表から基本情報（グレード、容器番号、本数）を抽出し、受入検査記録表に自動転記します
          </CardDescription>
        </CardHeader>
      </Card>

      {/* ファイル一覧と処理ボタン */}
      <div className="space-y-3">
        {inspectionReportFiles.map((file) => {
          const result = results.find(r => r.file_id === file.id);
          const isProcessing = processing && selectedFile?.id === file.id;
          const isTransferring = transferring === file.id;

          return (
            <Card key={file.id} className="info-dense">
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-blue-600" />
                    <div>
                      <p className="text-sm font-medium">{file.filename}</p>
                      <p className="text-xs text-muted-foreground">検査成績表</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {result && getStatusBadge(result.processing_status)}
                    
                    <Button
                      onClick={() => extractBasicInfo(file)}
                      disabled={isProcessing}
                      size="sm"
                      variant="outline"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          抽出中...
                        </>
                      ) : (
                        <>
                          <Eye className="mr-2 h-4 w-4" />
                          基本情報抽出
                        </>
                      )}
                    </Button>

                    {result && result.can_auto_transfer && (
                      <Button
                        onClick={() => autoTransfer(result)}
                        disabled={isTransferring}
                        size="sm"
                      >
                        {isTransferring ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            転記中...
                          </>
                        ) : (
                          <>
                            <ArrowRight className="mr-2 h-4 w-4" />
                            自動転記
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {/* 抽出結果の表示 */}
                {result && (
                  <div className="mt-3 pt-3 border-t space-y-2">
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="font-medium">グレード:</span>
                        <p className="mt-1">{result.inspection_data.grade || '未抽出'}</p>
                        <Progress value={result.inspection_data.grade_confidence * 100} className="h-1 mt-1" />
                      </div>
                      <div>
                        <span className="font-medium">容器番号:</span>
                        <p className="mt-1">
                          {result.inspection_data.container_numbers.length > 0 ? 
                            `${result.inspection_data.container_numbers[0]} - ${result.inspection_data.container_numbers[result.inspection_data.container_numbers.length - 1]} (${result.inspection_data.container_numbers.length}個)` : 
                            '未抽出'
                          }
                        </p>
                        <Progress value={result.inspection_data.container_confidence * 100} className="h-1 mt-1" />
                      </div>
                      <div>
                        <span className="font-medium">本数:</span>
                        <p className="mt-1">{result.inspection_data.quantity || 0}本</p>
                        <Progress value={result.inspection_data.quantity_confidence * 100} className="h-1 mt-1" />
                      </div>
                    </div>

                    {/* 一致確認結果 */}
                    {result.matching_result && (
                      <Alert className="mt-3">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-xs">
                          <div className="space-y-1">
                            {result.matching_result.overall_assessment.critical_issues.map((issue, index) => (
                              <p key={index} className="text-red-600">• {issue}</p>
                            ))}
                            {result.matching_result.overall_assessment.warnings.map((warning, index) => (
                              <p key={index} className="text-yellow-600">• {warning}</p>
                            ))}
                            {result.matching_result.overall_assessment.recommendations.map((rec, index) => (
                              <p key={index} className="text-blue-600">• {rec}</p>
                            ))}
                          </div>
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 注意事項 */}
      {inspectionReportFiles.length === 0 && (
        <Card className="info-dense">
          <CardContent className="p-4 text-center text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>検査成績表ファイルをアップロードしてください</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
