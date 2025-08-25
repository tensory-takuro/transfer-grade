"use client";

import { useState, useCallback, useEffect } from 'react';
import { useOCRResults } from '@/hooks/use-ocr-results';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { OCRResultsViewer } from './ocr-results-viewer';
import { OCRResultEditor } from './ocr-result-editor';
import { 
  Zap, 
  FileText, 
  Loader2, 
  Play, 
  RefreshCw,
  AlertCircle 
} from 'lucide-react';

interface UploadedFile {
  id: string;
  filename: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
  storage_path: string;
  file_size: number;
}

interface OCRProcessingResult {
  file_id: string;
  filename: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
  ocr_result: {
    extractedText: string;
    confidence: number;
    processing_time: number;
    error?: string;
  };
  structured_data: any;
  processing_status: 'success' | 'partial' | 'failed';
  error_message?: string;
}

interface OCRProcessorProps {
  uploadedFiles: UploadedFile[];
  onProcessingComplete?: (results: OCRProcessingResult[]) => void;
}

export function OCRProcessor({ uploadedFiles, onProcessingComplete }: OCRProcessorProps) {
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<OCRProcessingResult[]>([]);
  const { results: persistedResults, fetchResults, addResult } = useOCRResults();
  const [currentProgress, setCurrentProgress] = useState(0);
  const [currentFile, setCurrentFile] = useState<string>('');
  const [showEditMode, setShowEditMode] = useState(false);

  // 個別ファイル処理
  const processFile = useCallback(async (fileId: string): Promise<OCRProcessingResult | null> => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ file_id: fileId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'OCR処理に失敗しました');
      }

      const result: OCRProcessingResult = await response.json();
      return result;

    } catch (error) {
      console.error(`ファイル処理エラー (${fileId}):`, error);
      return null;
    }
  }, []);

  // バッチ処理
  const processBatch = useCallback(async (fileIds: string[]): Promise<OCRProcessingResult[]> => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch('/api/ocr/extract', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ file_ids: fileIds }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'バッチOCR処理に失敗しました');
      }

      const batchResult = await response.json();
      return batchResult.results || [];

    } catch (error) {
      console.error('バッチ処理エラー:', error);
      throw error;
    }
  }, []);

  // OCR処理開始
  const startProcessing = useCallback(async () => {
    if (uploadedFiles.length === 0) {
      toast.error('処理するファイルがありません');
      return;
    }

    setProcessing(true);
    setResults([]);
    setCurrentProgress(0);
    setCurrentFile('');

    try {
      const fileIds = uploadedFiles.map(f => f.id);
      
      if (fileIds.length === 1) {
        // 単一ファイル処理
        const file = uploadedFiles[0];
        setCurrentFile(file.filename);
        setCurrentProgress(50);

        const result = await processFile(file.id);
        const finalResults = result ? [result] : [];
        
        setResults(finalResults);
        setCurrentProgress(100);
        
        if (result) {
          addResult(result); // 永続化
          toast.success('OCR処理が完了しました');
        } else {
          toast.error('OCR処理に失敗しました');
        }

        onProcessingComplete?.(finalResults);
        
        // 編集モードを表示
        if (result) {
          setShowEditMode(true);
        }

      } else {
        // バッチ処理
        toast.info(`${fileIds.length}ファイルのバッチ処理を開始します`);
        
        const batchResults = await processBatch(fileIds);
        setResults(batchResults);
        setCurrentProgress(100);
        
        // 各結果を永続化
        batchResults.forEach(result => addResult(result));

        const successCount = batchResults.filter(r => r.processing_status === 'success').length;
        const partialCount = batchResults.filter(r => r.processing_status === 'partial').length;
        const failedCount = batchResults.filter(r => r.processing_status === 'failed').length;

        if (failedCount === 0) {
          toast.success(`${successCount}ファイルのOCR処理が完了しました`);
        } else {
          toast.warning(`${successCount}成功、${partialCount}部分成功、${failedCount}失敗`);
        }

        onProcessingComplete?.(batchResults);
        
        // 編集モードを表示
        if (batchResults.length > 0) {
          setShowEditMode(true);
        }
      }

    } catch (error) {
      console.error('OCR処理エラー:', error);
      toast.error('OCR処理中にエラーが発生しました');
      setResults([]);
    } finally {
      setProcessing(false);
      setCurrentFile('');
    }
  }, [uploadedFiles, processFile, processBatch, onProcessingComplete]);

  // 再処理
  const reprocessFiles = useCallback(async () => {
    await startProcessing();
  }, [startProcessing]);

  // OCR結果の更新
  const handleResultsUpdate = useCallback((updatedResults: OCRProcessingResult[]) => {
    setResults(updatedResults);
  }, []);

  // LLM処理開始
  const handleLLMProcessStart = useCallback((updatedResults: OCRProcessingResult[]) => {
    setResults(updatedResults);
    setShowEditMode(false);
    toast.info('LLM検証処理を開始します...');
    
    // LLM処理の開始をコールバックで通知
    // この部分は実際のLLMコンポーネントとの連携で実装
    onProcessingComplete?.(updatedResults);
  }, [onProcessingComplete]);

  // 処理可能ファイルの統計
  const fileStats = {
    total: uploadedFiles.length,
    inspection_report: uploadedFiles.filter(f => f.file_type === 'inspection_report').length,
    mill_sheet_list: uploadedFiles.filter(f => f.file_type === 'mill_sheet_list').length,
    material_inspection_report: uploadedFiles.filter(f => f.file_type === 'material_inspection_report').length,
  };

  return (
    <div className="space-y-4">
      {/* 処理コントロールパネル */}
      <Card className="info-dense">
        <CardHeader className="p-3">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <Zap className="h-4 w-4" />
            AI-OCR処理
          </CardTitle>
          <CardDescription className="text-xs-dense">
            アップロードされたファイルからテキストを抽出し、構造化データを生成します
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 space-y-3">
          
          {/* ファイル統計 */}
          {uploadedFiles.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div className="text-center p-2 bg-muted rounded">
                <div className="text-lg font-bold">{fileStats.total}</div>
                <div className="text-xs-dense">総ファイル数</div>
              </div>
              <div className="text-center p-2 bg-blue-50 rounded">
                <div className="text-lg font-bold">{fileStats.inspection_report}</div>
                <div className="text-xs-dense">検査成績表</div>
              </div>
              <div className="text-center p-2 bg-green-50 rounded">
                <div className="text-lg font-bold">{fileStats.mill_sheet_list}</div>
                <div className="text-xs-dense">ミルシート一覧</div>
              </div>
              <div className="text-center p-2 bg-purple-50 rounded">
                <div className="text-lg font-bold">{fileStats.material_inspection_report}</div>
                <div className="text-xs-dense">材料検査成績表</div>
              </div>
            </div>
          )}

          {/* 進捗表示 */}
          {processing && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>OCR処理中...</span>
                {currentFile && (
                  <span className="text-xs-dense text-muted-foreground">
                    ({currentFile})
                  </span>
                )}
              </div>
              <Progress value={currentProgress} className="h-2" />
            </div>
          )}

          {/* アクションボタン */}
          <div className="flex gap-2">
            <Button
              onClick={startProcessing}
              disabled={processing || uploadedFiles.length === 0}
              className="flex-1"
              size="sm"
            >
              {processing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  処理中...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  OCR処理開始
                </>
              )}
            </Button>

            {results.length > 0 && !processing && (
              <Button
                onClick={reprocessFiles}
                variant="outline"
                size="sm"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                再処理
              </Button>
            )}
          </div>

          {/* 注意事項 */}
          {uploadedFiles.length === 0 && (
            <div className="flex items-center gap-2 text-xs-dense text-muted-foreground bg-muted/50 p-2 rounded">
              <AlertCircle className="h-3 w-3" />
              <span>まずファイルをアップロードしてください</span>
            </div>
          )}

          {uploadedFiles.length > 0 && (
            <div className="text-xs-dense text-muted-foreground bg-muted/50 p-2 rounded">
              <p><strong>処理内容:</strong></p>
              <ul className="list-disc list-inside space-y-1 mt-1">
                <li>Google Gemini 2.0 Vision APIを使用したOCR処理</li>
                <li>抽出テキストの構造化と要件定義項目の自動抽出</li>
                <li>信頼度スコアによる品質評価</li>
                <li>処理時間: ファイル当たり約10-30秒</li>
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* OCR結果編集モード */}
      {results.length > 0 && showEditMode && (
        <OCRResultEditor
          results={results}
          onResultsUpdate={handleResultsUpdate}
          onLLMProcessStart={handleLLMProcessStart}
        />
      )}

      {/* 処理結果表示 */}
      {(results.length > 0 || persistedResults.length > 0) && !showEditMode && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">
              {results.length > 0 ? 'OCR処理結果' : '保存済みOCR結果'}
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchResults}
            >
              <RefreshCw className="h-4 w-4 mr-1" />
              更新
            </Button>
          </div>
          <OCRResultsViewer
            results={results.length > 0 ? results : persistedResults}
            onResultUpdate={(fileId, updatedData) => {
              // 結果の更新処理（将来の拡張用）
              console.log('Result updated:', fileId, updatedData);
            }}
          />
        </div>
      )}
    </div>
  );
}
