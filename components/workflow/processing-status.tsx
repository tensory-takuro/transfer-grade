"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { InteractiveDocumentViewer } from '@/components/ocr/interactive-document-viewer';
import { 
  FileText, 
  Upload, 
  Brain, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle,
  RefreshCw,
  Loader2
} from 'lucide-react';

export interface ProcessingFile {
  id: string;
  filename: string;
  file_type: string;
  upload_status: 'pending' | 'uploading' | 'completed' | 'error';
  ocr_status: 'pending' | 'processing' | 'completed' | 'error';
  llm_status: 'pending' | 'processing' | 'completed' | 'error';
  record_status: 'pending' | 'processing' | 'completed' | 'error';
  overall_progress: number; // 0-100
  error_message?: string;
  ocr_confidence?: number;
  llm_judgment?: 'pass' | 'fail' | 'conditional_pass' | 'requires_review';
  storage_path?: string;
  ocr_result?: any; // OCR結果データ
  structured_data?: any; // 構造化データ
}

interface ProcessingStatusProps {
  files: ProcessingFile[];
  onRefresh?: () => void;
  onRetry?: (fileId: string) => void;
  showDetailedProgress?: boolean;
}

export function ProcessingStatus({ 
  files, 
  onRefresh, 
  onRetry, 
  showDetailedProgress = true 
}: ProcessingStatusProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [documentViewerOpen, setDocumentViewerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<ProcessingFile | null>(null);

  // 全体統計の計算
  const getOverallStats = () => {
    const total = files.length;
    const completed = files.filter(f => f.record_status === 'completed').length;
    const processing = files.filter(f => 
      f.upload_status === 'uploading' || 
      f.ocr_status === 'processing' || 
      f.llm_status === 'processing' || 
      f.record_status === 'processing'
    ).length;
    const errors = files.filter(f => 
      f.upload_status === 'error' || 
      f.ocr_status === 'error' || 
      f.llm_status === 'error' || 
      f.record_status === 'error'
    ).length;

    const overallProgress = total > 0 ? (completed / total) * 100 : 0;

    return { total, completed, processing, errors, overallProgress };
  };

  const stats = getOverallStats();

  // ステータス表示用のアイコンとカラー
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'processing':
      case 'uploading':
        return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-600" />;
      case 'pending':
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800">完了</Badge>;
      case 'processing':
      case 'uploading':
        return <Badge variant="secondary">処理中</Badge>;
      case 'error':
        return <Badge variant="destructive">エラー</Badge>;
      case 'pending':
      default:
        return <Badge variant="outline">待機中</Badge>;
    }
  };

  // LLM判定結果の表示
  const getLLMJudgmentBadge = (judgment?: string) => {
    if (!judgment) return null;
    
    switch (judgment) {
      case 'pass':
        return <Badge className="bg-green-100 text-green-800">合格</Badge>;
      case 'fail':
        return <Badge className="bg-red-100 text-red-800">不合格</Badge>;
      case 'conditional_pass':
        return <Badge className="bg-yellow-100 text-yellow-800">条件付合格</Badge>;
      case 'requires_review':
        return <Badge className="bg-blue-100 text-blue-800">要確認</Badge>;
      default:
        return <Badge variant="outline">{judgment}</Badge>;
    }
  };

  // 手動リフレッシュ
  const handleRefresh = async () => {
    if (!onRefresh) return;
    
    setRefreshing(true);
    try {
      await onRefresh();
      toast.success('処理状況を更新しました');
    } catch (error) {
      toast.error('更新に失敗しました');
    } finally {
      setRefreshing(false);
    }
  };

  const openDocumentViewer = (file: ProcessingFile) => {
    if (file.ocr_status !== 'completed') {
      toast.error('OCR処理が完了していません');
      return;
    }
    setSelectedFile(file);
    setDocumentViewerOpen(true);
  };

  const closeDocumentViewer = () => {
    setDocumentViewerOpen(false);
    setSelectedFile(null);
  };

  return (
    <div className="space-y-4">
      {/* 全体の進行状況 */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">処理進行状況</CardTitle>
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
              >
                <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
                更新
              </Button>
            )}
          </div>
          <CardDescription>
            {stats.total}件中 {stats.completed}件完了
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* 全体進捗バー */}
          <div className="mb-4">
            <div className="flex justify-between text-sm mb-1">
              <span>全体進捗</span>
              <span>{Math.round(stats.overallProgress)}%</span>
            </div>
            <Progress value={stats.overallProgress} className="h-2" />
          </div>

          {/* 統計サマリー */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="space-y-1">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-muted-foreground">総ファイル数</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
              <div className="text-xs text-muted-foreground">完了</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-blue-600">{stats.processing}</div>
              <div className="text-xs text-muted-foreground">処理中</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-red-600">{stats.errors}</div>
              <div className="text-xs text-muted-foreground">エラー</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 詳細進捗（オプション） */}
      {showDetailedProgress && files.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              ファイル別詳細状況
              <Eye className="h-4 w-4 text-blue-600" />
            </CardTitle>
            <CardDescription className="text-sm">
              OCR処理完了後、目のボタン（👁️）で原本書類と抽出データを閲覧できます
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {files.map((file) => (
                <div key={file.id} className="border rounded-lg p-3 space-y-2">
                  {/* ファイル情報ヘッダー */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      <span className="font-medium text-sm">{file.filename}</span>
                      <Badge variant="outline" className="text-xs">
                        {file.file_type === 'inspection_report' ? '検査成績表' :
                         file.file_type === 'mill_sheet_list' ? 'ミルシート' : '材料検査'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {file.ocr_status === 'completed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDocumentViewer(file)}
                          className="h-8 w-8 p-0"
                          title="OCR結果を閲覧"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                      {file.llm_judgment && getLLMJudgmentBadge(file.llm_judgment)}
                      {file.error_message && onRetry && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onRetry(file.id)}
                        >
                          再試行
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* 個別進捗バー */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>処理進捗</span>
                      <span>{Math.round(file.overall_progress)}%</span>
                    </div>
                    <Progress value={file.overall_progress} className="h-1" />
                  </div>

                  {/* 各段階のステータス */}
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div className="flex items-center gap-1">
                      {getStatusIcon(file.upload_status)}
                      <span>アップロード</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {getStatusIcon(file.ocr_status)}
                      <span>OCR処理</span>
                      {file.ocr_confidence && (
                        <span className="text-muted-foreground">
                          ({Math.round(file.ocr_confidence * 100)}%)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {getStatusIcon(file.llm_status)}
                      <span>LLM検証</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {getStatusIcon(file.record_status)}
                      <span>記録作成</span>
                    </div>
                  </div>

                  {/* エラーメッセージ */}
                  {file.error_message && (
                    <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 p-2 rounded">
                      <AlertTriangle className="h-3 w-3" />
                      <span>{file.error_message}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 処理中の場合の注意メッセージ */}
      {stats.processing > 0 && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">
                {stats.processing}件のファイルを処理中です。処理完了まで画面を閉じずにお待ちください。
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* インタラクティブ文書閲覧ダイアログ */}
      {selectedFile && (
        <InteractiveDocumentViewer
          result={{
            file_id: selectedFile.id,
            filename: selectedFile.filename,
            file_type: selectedFile.file_type as 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
            ocr_result: selectedFile.ocr_result || { extractedText: '', confidence: selectedFile.ocr_confidence || 0, processing_time: 0 },
            structured_data: selectedFile.structured_data || { confidence_score: 0, extraction_timestamp: '' },
            processing_status: selectedFile.ocr_status === 'completed' ? 'success' : 'failed',
            storage_path: selectedFile.storage_path || `uploads/${selectedFile.id}/${selectedFile.filename}`,
          }}
          isOpen={documentViewerOpen}
          onClose={closeDocumentViewer}
        />
      )}
    </div>
  );
}
