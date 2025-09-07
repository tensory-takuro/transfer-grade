"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  FileText, 
  Upload, 
  Brain, 
  CheckCircle, 
  AlertTriangle, 
  Loader2,
  Plus,
  Eye
} from 'lucide-react';
import { UploadManager } from '@/components/file-upload/upload-manager';
import { InteractiveDocumentViewer } from '@/components/ocr/interactive-document-viewer';

interface UploadedFile {
  id: string;
  filename: string;
  file_type: string;
  ocr_status?: string;
  llm_status?: string;
  structured_data?: any;
  storage_path?: string;
  ocr_result?: any;
}

interface NewInspectionWizardProps {
  onInspectionCreated: (record: any) => void;
  onCancel: () => void;
}

export function NewInspectionWizard({ onInspectionCreated, onCancel }: NewInspectionWizardProps) {
  const [currentStep, setCurrentStep] = useState<'upload' | 'review' | 'create'>('upload');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<{
    inspection_report?: UploadedFile;
    mill_sheet?: UploadedFile;
    material_report?: UploadedFile;
  }>({});
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [documentViewerOpen, setDocumentViewerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null);

  // ステップの進行状況計算
  const calculateProgress = () => {
    switch (currentStep) {
      case 'upload': return uploadedFiles.length > 0 ? 33 : 0;
      case 'review': return 66;
      case 'create': return 100;
      default: return 0;
    }
  };

  // ファイルアップロード完了時の処理
  const handleUploadComplete = (files: UploadedFile[]) => {
    console.log('Files uploaded in wizard:', files);
    
    // アップロード結果を適切な形式に変換
    const convertedFiles = files.map(file => ({
      id: file.id || (file as any).file_id || `temp-${Date.now()}-${Math.random()}`,
      filename: file.filename,
      file_type: file.file_type,
      ocr_status: 'pending',
      llm_status: 'pending',
      structured_data: null,
    }));
    
    setUploadedFiles(prev => [...prev, ...convertedFiles]);
    setProgress(33);
    toast.success(`${files.length}件のファイルがアップロードされました`);
    
    // OCR処理が自動で開始されることを通知
    toast.info('OCR処理が自動で開始されます...');
  };

  // ファイル選択処理
  const handleFileSelection = (fileType: 'inspection_report' | 'mill_sheet' | 'material_report', file: UploadedFile) => {
    setSelectedFiles(prev => ({
      ...prev,
      [fileType]: file,
    }));
  };

  // 次のステップに進む
  const handleNextStep = () => {
    if (currentStep === 'upload' && uploadedFiles.length > 0) {
      setCurrentStep('review');
      setProgress(66);
    } else if (currentStep === 'review') {
      setCurrentStep('create');
      setProgress(100);
    }
  };

  // OCR閲覧機能
  const openDocumentViewer = (file: UploadedFile) => {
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

  // 前のステップに戻る
  const handlePrevStep = () => {
    if (currentStep === 'review') {
      setCurrentStep('upload');
      setProgress(33);
    } else if (currentStep === 'create') {
      setCurrentStep('review');
      setProgress(66);
    }
  };

  // 検査記録の作成
  const handleCreateInspection = async () => {
    setCreating(true);
    
    try {
      // 認証トークン取得
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証されていません');
      }

      const requestData = {
        uploaded_inspection_report_id: selectedFiles.inspection_report?.id,
        uploaded_mill_sheet_list_id: selectedFiles.mill_sheet?.id,
        uploaded_material_inspection_report_id: selectedFiles.material_report?.id,
        auto_generate_from_files: true,
      };

      const response = await fetch('/api/inspection-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '検査記録の作成に失敗しました');
      }

      const result = await response.json();
      toast.success('新規検査記録が作成されました！');
      onInspectionCreated(result.record);

    } catch (error: any) {
      console.error('Inspection creation error:', error);
      toast.error(`検査記録作成中にエラーが発生しました: ${error.message}`);
    } finally {
      setCreating(false);
    }
  };

  // 選択可能なファイルをフィルタリング
  const getSelectableFiles = (fileType: string) => {
    return uploadedFiles.filter(file => file.file_type === fileType);
  };

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* ヘッダー */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">🔍 新規検査開始</h1>
        <p className="text-muted-foreground">
          ファイルアップロード → 内容確認 → 検査記録作成の流れで進めます
        </p>
      </div>

      {/* 進行状況 */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">進行状況</span>
            <span className="text-sm text-muted-foreground">{calculateProgress()}%</span>
          </div>
          <Progress value={calculateProgress()} className="mb-4" />
          
          <div className="flex justify-between">
            <div className={`flex items-center gap-2 ${currentStep === 'upload' ? 'text-primary' : 'text-muted-foreground'}`}>
              <Upload className="h-4 w-4" />
              <span className="text-sm">ファイルアップロード</span>
            </div>
            <div className={`flex items-center gap-2 ${currentStep === 'review' ? 'text-primary' : 'text-muted-foreground'}`}>
              <Eye className="h-4 w-4" />
              <span className="text-sm">内容確認</span>
            </div>
            <div className={`flex items-center gap-2 ${currentStep === 'create' ? 'text-primary' : 'text-muted-foreground'}`}>
              <Plus className="h-4 w-4" />
              <span className="text-sm">検査記録作成</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* メインコンテンツ */}
      <Tabs value={currentStep} className="space-y-4">
        {/* ステップ1: ファイルアップロード */}
        <TabsContent value="upload" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                ファイルアップロード
              </CardTitle>
              <CardDescription>
                検査に必要な文書（PDF・PNG画像）をアップロードし、<strong className="text-orange-600">必ず各ファイルの種別を選択</strong>してください
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* 実際のUploadManagerを統合 */}
              <UploadManager
                onUploadComplete={handleUploadComplete}
                maxFiles={5}
              />

              {/* アップロード済みファイル一覧 */}
              {uploadedFiles.length > 0 && (
                <div className="mt-4 space-y-2">
                  <h4 className="font-medium">アップロード済みファイル ({uploadedFiles.length}件)</h4>
                  {uploadedFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between p-3 border rounded">
                      <div className="flex items-center gap-3">
                        <FileText className="h-4 w-4" />
                        <div>
                          <p className="font-medium">{file.filename}</p>
                          <p className="text-xs text-muted-foreground">
                            {file.file_type === 'inspection_report' ? '検査成績表' :
                             file.file_type === 'mill_sheet_list' ? 'ミルシート一覧' : '材料検査成績表'}
                          </p>
                        </div>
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
                        {file.ocr_status === 'completed' && (
                          <Badge variant="secondary">OCR完了</Badge>
                        )}
                        {file.llm_status === 'completed' && (
                          <Badge variant="secondary">LLM完了</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ステップ2: 内容確認・ファイル選択 */}
        <TabsContent value="review" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                内容確認・ファイル選択
              </CardTitle>
              <CardDescription>
                検査記録作成に使用するファイルを選択してください
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {/* 検査成績表の選択 */}
              <div>
                <h4 className="font-medium mb-2">検査成績表</h4>
                <div className="grid gap-2">
                  {getSelectableFiles('inspection_report').map((file) => (
                    <div 
                      key={file.id}
                      className={`p-3 border rounded cursor-pointer transition-colors ${
                        selectedFiles.inspection_report?.id === file.id 
                          ? 'border-primary bg-primary/5' 
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => handleFileSelection('inspection_report', file)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4" />
                          <span className="font-medium">{file.filename}</span>
                        </div>
                        {selectedFiles.inspection_report?.id === file.id && (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ミルシート一覧の選択 */}
              <div>
                <h4 className="font-medium mb-2">ミルシート一覧</h4>
                <div className="grid gap-2">
                  {getSelectableFiles('mill_sheet_list').map((file) => (
                    <div 
                      key={file.id}
                      className={`p-3 border rounded cursor-pointer transition-colors ${
                        selectedFiles.mill_sheet?.id === file.id 
                          ? 'border-primary bg-primary/5' 
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => handleFileSelection('mill_sheet', file)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4" />
                          <span className="font-medium">{file.filename}</span>
                        </div>
                        {selectedFiles.mill_sheet?.id === file.id && (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        )}
                      </div>
                    </div>
                  ))}
                  {getSelectableFiles('mill_sheet_list').length === 0 && (
                    <p className="text-sm text-muted-foreground">ミルシート一覧ファイルがありません</p>
                  )}
                </div>
              </div>

              {/* 材料検査成績表の選択 */}
              <div>
                <h4 className="font-medium mb-2">材料検査成績表</h4>
                <div className="grid gap-2">
                  {getSelectableFiles('material_inspection_report').map((file) => (
                    <div 
                      key={file.id}
                      className={`p-3 border rounded cursor-pointer transition-colors ${
                        selectedFiles.material_report?.id === file.id 
                          ? 'border-primary bg-primary/5' 
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => handleFileSelection('material_report', file)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4" />
                          <span className="font-medium">{file.filename}</span>
                        </div>
                        {selectedFiles.material_report?.id === file.id && (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        )}
                      </div>
                    </div>
                  ))}
                  {getSelectableFiles('material_inspection_report').length === 0 && (
                    <p className="text-sm text-muted-foreground">材料検査成績表ファイルがありません</p>
                  )}
                </div>
              </div>

              {/* 選択状況のサマリー */}
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  最低1つのファイルを選択してください。検査成績表は必須です。
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ステップ3: 検査記録作成 */}
        <TabsContent value="create" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                検査記録作成
              </CardTitle>
              <CardDescription>
                選択されたファイルから検査記録を作成します
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              
              {/* 作成予定の記録情報 */}
              <div className="space-y-3">
                <h4 className="font-medium">作成予定の検査記録</h4>
                <div className="grid gap-2">
                  {selectedFiles.inspection_report && (
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">検査成績表: {selectedFiles.inspection_report.filename}</span>
                    </div>
                  )}
                  {selectedFiles.mill_sheet && (
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">ミルシート一覧: {selectedFiles.mill_sheet.filename}</span>
                    </div>
                  )}
                  {selectedFiles.material_report && (
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm">材料検査成績表: {selectedFiles.material_report.filename}</span>
                    </div>
                  )}
                </div>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  ファイルのOCR・LLM処理結果から自動的にデータを抽出し、検査記録を作成します。
                  作成後も手動で編集可能です。
                </AlertDescription>
              </Alert>

              {/* 作成ボタン */}
              <Button 
                onClick={handleCreateInspection}
                disabled={creating || Object.keys(selectedFiles).length === 0}
                className="w-full"
                size="lg"
              >
                {creating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    検査記録を作成中...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    検査記録を作成
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* フッター */}
      <div className="flex justify-between mt-6">
        <Button
          variant="outline"
          onClick={currentStep === 'upload' ? onCancel : handlePrevStep}
          disabled={creating}
        >
          {currentStep === 'upload' ? 'キャンセル' : '戻る'}
        </Button>
        
        {currentStep !== 'create' && (
          <Button
            onClick={handleNextStep}
            disabled={
              (currentStep === 'upload' && uploadedFiles.length === 0) ||
              (currentStep === 'review' && Object.keys(selectedFiles).length === 0)
            }
          >
            次へ
          </Button>
        )}
      </div>

      {/* インタラクティブ文書閲覧ダイアログ */}
      {selectedFile && (
        <InteractiveDocumentViewer
          result={{
            file_id: selectedFile.id,
            filename: selectedFile.filename,
            file_type: selectedFile.file_type as 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
            ocr_result: selectedFile.ocr_result || { extractedText: '', confidence: 0, processing_time: 0 },
            structured_data: selectedFile.structured_data || { confidence_score: 0, extraction_timestamp: '' },
            processing_status: selectedFile.ocr_status === 'completed' ? 'success' : 'failed',
            storage_path: selectedFile.storage_path,
          }}
          isOpen={documentViewerOpen}
          onClose={closeDocumentViewer}
        />
      )}
    </div>
  );
}
