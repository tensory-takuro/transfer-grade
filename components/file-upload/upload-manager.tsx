"use client";

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { FileUploadZone, UploadedFileInfo, FileType } from './file-upload-zone';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle, Upload, Clock, Eye, FileText } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { SimpleOCRPreview } from '@/components/ocr/ocr-preview-simple';

interface UploadResult {
  id: string;
  filename: string;
  storage_path: string;
  file_type: FileType;
  file_size: number;
  success: boolean;
  extracted_date?: string;
  error?: string;
}

interface BatchUploadResponse {
  results: UploadResult[];
  errors: string[];
  total_files: number;
  successful_uploads: number;
  failed_uploads: number;
}

interface UploadManagerProps {
  onUploadComplete?: (results: UploadResult[]) => void;
  maxFiles?: number;
}

export function UploadManager({ onUploadComplete, maxFiles = 10 }: UploadManagerProps) {
  const [files, setFiles] = useState<UploadedFileInfo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [overallProgress, setOverallProgress] = useState(0);
  const [selectedFileForOCR, setSelectedFileForOCR] = useState<UploadResult | null>(null);
  const [ocrPreviewOpen, setOcrPreviewOpen] = useState(false);

  // ファイル変更ハンドラー
  const handleFilesChange = useCallback((newFiles: UploadedFileInfo[]) => {
    setFiles(newFiles);
  }, []);

  // OCRプレビューを開く
  const openOCRPreview = useCallback((file: UploadResult) => {
    setSelectedFileForOCR(file);
    setOcrPreviewOpen(true);
  }, []);

  // OCRプレビューを閉じる
  const closeOCRPreview = useCallback(() => {
    setOcrPreviewOpen(false);
    setSelectedFileForOCR(null);
  }, []);

  // 記録表に転記
  const handleTransferToRecord = useCallback(async (fileId: string, editedData: any) => {
    try {
      // TODO: 実際の記録表転記API呼び出しを実装
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      const response = await fetch('/api/inspection-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          file_id: fileId,
          structured_data: editedData,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '記録表への転記に失敗しました');
      }

      toast.success('記録表に転記されました');
    } catch (error) {
      console.error('記録表転記エラー:', error);
      throw error;
    }
  }, []);

  // アップロード開始前のバリデーション
  const validateFiles = useCallback((): boolean => {
    if (files.length === 0) {
      toast.error('アップロードするファイルを選択してください');
      return false;
    }

    // 種別未選択のファイルをチェック
    const unassignedFiles = files.filter(f => !f.fileType);
    if (unassignedFiles.length > 0) {
      const fileNames = unassignedFiles.map(f => f.file.name).join(', ');
      toast.error(`以下のファイルの種別を選択してください: ${fileNames}`, {
        duration: 5000,
        description: 'ファイル一覧で各ファイルの右側にある「種別を選択」ドロップダウンから選択してください。'
      });
      return false;
    }

    // 必須ファイルの確認（検査成績表は必須）
    const hasInspectionReport = files.some(f => f.fileType === 'inspection_report');
    if (!hasInspectionReport) {
      toast.error('検査成績表ファイルが必要です', {
        duration: 5000,
        description: '最低1つのファイルを「検査成績表」として選択してください。'
      });
      return false;
    }

    return true;
  }, [files]);

  // 単一ファイルアップロード
  const uploadSingleFile = async (fileInfo: UploadedFileInfo): Promise<UploadResult | null> => {
    const formData = new FormData();
    formData.append('file', fileInfo.file);
    formData.append('file_type', fileInfo.fileType!);
    formData.append('filename', fileInfo.file.name);

    try {
      // セッションからアクセストークンを取得
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません。再ログインしてください。');
      }

      const response = await fetch('/api/files/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        let errorMessage = 'アップロードに失敗しました';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
          console.error('Server error details:', errorData);
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
          console.error('Response status:', response.status);
          console.error('Response statusText:', response.statusText);
        }
        throw new Error(errorMessage);
      }

      const result: UploadResult = await response.json();
      return result;

    } catch (error) {
      console.error('Upload error:', error);
      return {
        id: '',
        filename: fileInfo.file.name,
        storage_path: '',
        file_type: fileInfo.fileType!,
        file_size: fileInfo.file.size,
        success: false,
        error: error instanceof Error ? error.message : '不明なエラー',
      };
    }
  };

  // バッチアップロード実行
  const handleUpload = useCallback(async () => {
    if (!validateFiles()) return;

    setUploading(true);
    setOverallProgress(0);
    setUploadResults([]);

    try {
      const results: UploadResult[] = [];
      const totalFiles = files.length;

      // 個別ファイルの順次アップロード
      for (let i = 0; i < files.length; i++) {
        const fileInfo = files[i];
        
        // ファイル状態の更新
        const updatedFiles = [...files];
        updatedFiles[i] = { ...fileInfo, status: 'uploading', progress: 0 };
        setFiles(updatedFiles);

        // アップロード実行
        const result = await uploadSingleFile(fileInfo);
        
        if (result) {
          results.push(result);

          // ファイル状態の更新
          updatedFiles[i] = {
            ...fileInfo,
            status: result.success ? 'completed' : 'error',
            progress: 100,
            errorMessage: result.error,
          };
          setFiles(updatedFiles);

          // 全体の進捗更新
          const progress = ((i + 1) / totalFiles) * 100;
          setOverallProgress(progress);
        }
      }

      setUploadResults(results);

      // 結果の表示
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      if (failCount === 0) {
        toast.success(`${successCount}個のファイルをアップロードしました`);
      } else if (successCount === 0) {
        toast.error(`すべてのファイルのアップロードに失敗しました`);
      } else {
        toast.warning(`${successCount}個成功、${failCount}個失敗しました`);
      }

      // 成功した結果をコールバック関数に渡す
      const successResults = results.filter(r => r.success);
      if (successResults.length > 0) {
        onUploadComplete?.(successResults);
        
        // OCR処理の自動開始
        await triggerOCRProcessing(successResults);
      }

    } catch (error) {
      console.error('Batch upload error:', error);
      toast.error('アップロード処理中にエラーが発生しました');
    } finally {
      setUploading(false);
    }
  }, [files, validateFiles, onUploadComplete]);

  // OCR処理の自動トリガー
  const triggerOCRProcessing = async (uploadResults: UploadResult[]) => {
    try {
      // 認証トークンを取得
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません。');
      }

      toast.info('OCR処理を開始します...');
      
      for (const result of uploadResults) {
        console.log(`Starting OCR for file: ${result.filename}`);
        
        const response = await fetch('/api/ocr/extract', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            file_id: result.id,
            filename: result.filename,
            storage_path: result.storage_path,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'OCR処理に失敗しました');
        }

        const ocrResult = await response.json();
        console.log(`OCR completed for ${result.filename}:`, ocrResult);
        
        // OCR完了後、LLM処理を自動トリガー
        if (ocrResult.processing_status === 'ocr_completed') {
          await triggerLLMValidation(result.id, ocrResult.structured_data, result.file_type);
        }
      }
      
      toast.success('すべてのOCR処理が完了しました');
      
    } catch (error: any) {
      console.error('OCR processing error:', error);
      toast.error(`OCR処理エラー: ${error.message}`);
    }
  };

  // LLM検証の自動トリガー
  const triggerLLMValidation = async (fileId: string, extractedData: any, fileType: string) => {
    try {
      // 認証トークンを取得
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません。');
      }

      console.log(`Starting LLM validation for file: ${fileId}`);
      
      const response = await fetch('/api/llm/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          file_id: fileId,
          extracted_data: extractedData,
          file_type: fileType,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'LLM検証に失敗しました');
      }

      const llmResult = await response.json();
      console.log(`LLM validation completed for ${fileId}:`, llmResult);
      
      const judgment = llmResult.validation_result?.passFailJudgment || '不明';
      toast.success(`LLM検証が完了しました（判定: ${judgment}）`);
      
      // LLM検証完了後、検査記録の自動作成をトリガー
      if (llmResult.processing_status === 'llm_completed') {
        await triggerInspectionRecordCreation(fileId, fileType);
      }
      
    } catch (error: any) {
      console.error('LLM validation error:', error);
      toast.error(`LLM検証エラー: ${error.message}`);
    }
  };

  // 検査記録の自動作成
  const triggerInspectionRecordCreation = async (fileId: string, fileType: string) => {
    try {
      // 認証トークンを取得
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません。');
      }

      console.log(`Creating inspection record for file: ${fileId}`);
      
      // ファイルタイプに応じて検査記録作成APIを呼び出し
      const requestBody: any = {
        auto_generate_from_files: true,
      };

      // ファイルタイプに応じたIDを設定
      if (fileType === 'inspection_report') {
        requestBody.uploaded_inspection_report_id = fileId;
      } else if (fileType === 'mill_sheet_list') {
        requestBody.uploaded_mill_sheet_list_id = fileId;
      } else if (fileType === 'material_inspection_report') {
        requestBody.uploaded_material_inspection_report_id = fileId;
      }

      const response = await fetch('/api/inspection-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '検査記録の作成に失敗しました');
      }

      const recordResult = await response.json();
      console.log(`Inspection record created:`, recordResult);
      
      toast.success(`検査記録が自動作成されました（記録番号: ${recordResult.record?.record_no || '不明'}）`);
      
    } catch (error: any) {
      console.error('Inspection record creation error:', error);
      toast.error(`検査記録作成エラー: ${error.message}`);
    }
  };

  // アップロード結果のクリア
  const clearResults = useCallback(() => {
    setFiles([]);
    setUploadResults([]);
    setOverallProgress(0);
  }, []);

  // ファイル統計の計算
  const getUploadStats = () => {
    const stats = {
      total: files.length,
      pending: files.filter(f => f.status === 'pending').length,
      uploading: files.filter(f => f.status === 'uploading').length,
      completed: files.filter(f => f.status === 'completed').length,
      error: files.filter(f => f.status === 'error').length,
    };
    return stats;
  };

  const stats = getUploadStats();

  return (
    <div className="space-y-4">
      {/* ファイル選択エリア */}
              <FileUploadZone
          onFilesChange={handleFilesChange}
          maxFiles={maxFiles}
          acceptedFileTypes={['.pdf', '.png']}
          maxFileSize={50}
        />

      {/* アップロード操作エリア */}
      {files.length > 0 && (
        <Card className="info-dense">
          <CardHeader className="p-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Upload className="h-4 w-4" />
              アップロード操作
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 space-y-3">
            
            {/* アップロード統計 */}
            <div className="flex gap-2 text-xs-dense">
              <Badge variant="outline">合計: {stats.total}</Badge>
              {stats.pending > 0 && (
                <Badge variant="secondary">
                  <Clock className="h-3 w-3 mr-1" />
                  待機: {stats.pending}
                </Badge>
              )}
              {stats.uploading > 0 && (
                <Badge variant="default">処理中: {stats.uploading}</Badge>
              )}
              {stats.completed > 0 && (
                <Badge className="bg-green-500 hover:bg-green-600">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  完了: {stats.completed}
                </Badge>
              )}
              {stats.error > 0 && (
                <Badge variant="destructive">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  エラー: {stats.error}
                </Badge>
              )}
            </div>

            {/* 全体進捗 */}
            {uploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs-dense">
                  <span>アップロード進捗</span>
                  <span>{Math.round(overallProgress)}%</span>
                </div>
                <Progress value={overallProgress} className="h-2" />
              </div>
            )}

            {/* アップロードボタン */}
            <div className="flex gap-2">
              <Button
                onClick={handleUpload}
                disabled={uploading || files.length === 0}
                className="flex-1"
                size="sm"
              >
                {uploading ? 'アップロード中...' : 'すべてアップロード'}
              </Button>
              
              {(uploadResults.length > 0 || stats.completed > 0) && (
                <Button
                  onClick={clearResults}
                  variant="outline"
                  size="sm"
                >
                  クリア
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* アップロード結果表示 */}
      {uploadResults.length > 0 && (
        <Card className="info-dense">
          <CardHeader className="p-2">
            <CardTitle className="text-sm">アップロード結果</CardTitle>
            <CardDescription className="text-xs-dense">
              {uploadResults.filter(r => r.success).length}個成功 / 
              {uploadResults.filter(r => !r.success).length}個失敗
            </CardDescription>
          </CardHeader>
          <CardContent className="p-2">
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {uploadResults.map((result, index) => (
                <div key={index} className="flex items-center gap-2 text-xs-dense p-2 border rounded">
                  {result.success ? (
                    <CheckCircle className="h-3 w-3 text-green-600" />
                  ) : (
                    <AlertCircle className="h-3 w-3 text-red-600" />
                  )}
                  <span className="flex-1 truncate">{result.filename}</span>
                  
                  {result.extracted_date && (
                    <Badge variant="outline" className="text-xs">
                      {result.extracted_date}
                    </Badge>
                  )}
                  
                  {result.success && (
                    <Button
                      onClick={() => openOCRPreview(result)}
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-xs"
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      OCR
                    </Button>
                  )}
                  
                  {result.error && (
                    <span className="text-red-600 text-xs">{result.error}</span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* OCRプレビュー・編集モーダル */}
      {selectedFileForOCR && (
        <SimpleOCRPreview
          file={{
            id: selectedFileForOCR.id,
            filename: selectedFileForOCR.filename,
            file_type: selectedFileForOCR.file_type,
            storage_path: selectedFileForOCR.storage_path,
            file_size: selectedFileForOCR.file_size,
            mime_type: 'image/png', // デフォルト値、実際はAPIから取得
          }}
          isOpen={ocrPreviewOpen}
          onClose={closeOCRPreview}
          onTransferToRecord={handleTransferToRecord}
        />
      )}
    </div>
  );
}
