"use client";

import { useState, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Upload, 
  FileImage, 
  Scan,
  CheckCircle,
  AlertTriangle,
  Eye,
  Save,
  RefreshCw,
  X,
  Loader2,
  FileText
} from 'lucide-react';

interface StandardSpecificationImporterProps {
  onImportComplete?: (masterData: any) => void;
  onClose?: () => void;
}

interface ExtractedData {
  product_grade: string;
  dimensions: { [key: string]: any };
  parts_materials?: any;
  extraction_confidence: number;
}

interface ImportResult {
  success: boolean;
  operation: 'create' | 'update';
  master_data_id?: string;
  product_grade?: string;
  dimensions_imported?: number;
  extraction_confidence?: number;
  conflict?: boolean;
  conflictInfo?: any;
  extractedData?: ExtractedData;
  masterData?: any;
  error?: string;
  message?: string;
}

export function StandardSpecificationImporter({ onImportComplete, onClose }: StandardSpecificationImporterProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploadedFileId, setUploadedFileId] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showConflictDialog, setShowConflictDialog] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ファイル選択
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setExtractedData(null);
      setImportResult(null);
    }
  };

  // ファイルアップロード
  const handleUpload = async () => {
    if (!file) return;

    try {
      setUploading(true);
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('file_type', 'standard_specification');

      const response = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('ファイルアップロードに失敗しました');
      }

      const result = await response.json();
      setUploadedFileId(result.file_id);
      toast.success('ファイルアップロードが完了しました');
      
      // 自動的にOCR処理開始
      await handleOCRProcess(result.file_id);

    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(`アップロードエラー: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  // OCR処理実行
  const handleOCRProcess = async (fileId: string) => {
    try {
      setProcessing(true);
      
      const response = await fetch('/api/master-data/import-from-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: fileId,
          preview_mode: true  // まずプレビューモード
        }),
      });

      const result: ImportResult = await response.json();
      
      if (result.success) {
        setExtractedData(result.extractedData!);
        setImportResult(result);
        setShowPreview(true);
        toast.success('規格標準書の読み取りが完了しました');
      } else if (result.conflict) {
        setImportResult(result);
        setShowConflictDialog(true);
      } else {
        throw new Error(result.error || 'OCR処理に失敗しました');
      }

    } catch (error: any) {
      console.error('OCR processing error:', error);
      toast.error(`OCR処理エラー: ${error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  // マスタデータ登録実行
  const handleImport = async (overwrite: boolean = false) => {
    if (!uploadedFileId) return;

    try {
      setProcessing(true);
      
      const response = await fetch('/api/master-data/import-from-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: uploadedFileId,
          overwrite,
          preview_mode: false
        }),
      });

      const result: ImportResult = await response.json();
      
      if (result.success) {
        toast.success(result.message || 'マスタデータが正常に登録されました');
        onImportComplete?.(result);
        onClose?.();
      } else {
        throw new Error(result.error || 'マスタデータの登録に失敗しました');
      }

    } catch (error: any) {
      console.error('Import error:', error);
      toast.error(`登録エラー: ${error.message}`);
    } finally {
      setProcessing(false);
      setShowConflictDialog(false);
    }
  };

  // 信頼度バッジの表示
  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) {
      return <Badge className="bg-green-100 text-green-800">高精度 ({Math.round(confidence * 100)}%)</Badge>;
    } else if (confidence >= 0.6) {
      return <Badge className="bg-yellow-100 text-yellow-800">中精度 ({Math.round(confidence * 100)}%)</Badge>;
    } else {
      return <Badge className="bg-red-100 text-red-800">低精度 ({Math.round(confidence * 100)}%)</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* ファイルアップロードセクション */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileImage className="h-5 w-5" />
            規格標準書画像アップロード
          </CardTitle>
          <CardDescription>
            受入規格標準書の画像（PDF、PNG、JPEG）をアップロードしてマスタデータを自動生成します
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleFileSelect}
              className="flex-1"
            />
            <Button 
              onClick={handleUpload}
              disabled={!file || uploading || processing}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  アップロード中...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  アップロード
                </>
              )}
            </Button>
          </div>

          {file && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              {file.name} ({Math.round(file.size / 1024)}KB)
            </div>
          )}

          {processing && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Scan className="h-4 w-4 animate-pulse" />
                規格標準書を解析中...
              </div>
              <Progress value={undefined} className="w-full" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* 抽出結果プレビュー */}
      {showPreview && extractedData && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                抽出結果プレビュー
              </div>
              {getConfidenceBadge(extractedData.extraction_confidence)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 基本情報 */}
            <div>
              <Label className="text-sm font-medium">製品グレード</Label>
              <div className="text-lg font-semibold">{extractedData.product_grade}</div>
            </div>

            {/* 寸法公差情報 */}
            <div>
              <Label className="text-sm font-medium">抽出された寸法公差</Label>
              <div className="mt-2 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {Object.entries(extractedData.dimensions).map(([key, dim]: [string, any]) => (
                  <div key={key} className="border rounded-lg p-3">
                    <div className="font-medium text-sm">{key}寸法</div>
                    <div className="text-xs text-muted-foreground">{dim.measurement_method}</div>
                    <div className="text-sm">
                      {dim.nominal_value}{dim.unit}
                    </div>
                    <div className="text-xs text-blue-600">
                      +{dim.upper_tolerance}/{dim.lower_tolerance}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 部品材質情報 */}
            {extractedData.parts_materials && (
              <div>
                <Label className="text-sm font-medium">部品材質情報</Label>
                <div className="mt-2 space-y-2">
                  {Object.entries(extractedData.parts_materials).map(([part, info]: [string, any]) => (
                    <div key={part} className="flex justify-between text-sm">
                      <span>{info.part_name || part}:</span>
                      <span className="font-medium">{info.standard_material}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t pt-4">
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  キャンセル
                </Button>
                <Button onClick={() => handleImport(false)}>
                  <Save className="h-4 w-4 mr-2" />
                  マスタデータに登録
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 競合確認ダイアログ */}
      <Dialog open={showConflictDialog} onOpenChange={setShowConflictDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              既存データとの競合
            </DialogTitle>
            <DialogDescription>
              同じ製品グレード「{importResult?.extractedData?.product_grade}」のマスタデータが既に存在します。
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                既存のマスタデータを上書きしますか？この操作は元に戻せません。
              </AlertDescription>
            </Alert>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowConflictDialog(false)}>
                キャンセル
              </Button>
              <Button variant="destructive" onClick={() => handleImport(true)}>
                <RefreshCw className="h-4 w-4 mr-2" />
                上書き登録
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
