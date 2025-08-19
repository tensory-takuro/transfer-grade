"use client";

import { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { 
  Eye, 
  Edit3, 
  Save, 
  FileTransfer, 
  Loader2, 
  CheckCircle, 
  AlertTriangle,
  Image,
  FileText
} from 'lucide-react';

interface UploadedFile {
  id: string;
  filename: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
  storage_path: string;
  file_size: number;
  mime_type: string;
}

interface OCRResult {
  extractedText: string;
  confidence: number;
  processing_time: number;
  error?: string;
}

interface StructuredData {
  // 検査成績表項目
  grade?: string;
  container_numbers?: string[];
  quantity?: number;
  dimension_drawing_no?: string;
  assembly_part_drawing_no?: string;
  specifications?: Array<{
    item: string;
    specification: string;
    method: string;
    frequency: string;
    measured_value: string;
    tolerance: string;
  }>;
  nondestructive_inspection?: string;
  appearance?: string;
  color_tone?: string;
  product_name?: string;
  material?: string;
  issue_date?: string;
  
  // ミルシート一覧項目
  mill_sheet_grade?: string;
  mill_sheet_containers?: Array<{
    certificate_no: string;
    part_type: string;
  }>;
  
  // 材料検査成績表項目
  material_grade?: string;
  
  confidence_score: number;
  extraction_timestamp: string;
}

interface OCRProcessingResult {
  file_id: string;
  filename: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
  ocr_result: OCRResult;
  structured_data: StructuredData;
  processing_status: 'success' | 'partial' | 'failed';
  error_message?: string;
}

interface OCRPreviewEditorProps {
  file: UploadedFile;
  isOpen: boolean;
  onClose: () => void;
  onTransferToRecord: (fileId: string, editedData: StructuredData) => void;
}

const FILE_TYPE_LABELS = {
  inspection_report: '検査成績表',
  mill_sheet_list: 'ミルシート一覧',
  material_inspection_report: '材料検査成績表',
};

export function OCRPreviewEditor({ file, isOpen, onClose, onTransferToRecord }: OCRPreviewEditorProps) {
  const [ocrResult, setOcrResult] = useState<OCRProcessingResult | null>(null);
  const [editedData, setEditedData] = useState<StructuredData | null>(null);
  const [processing, setProcessing] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);

  // OCR処理を実行
  const processOCR = useCallback(async () => {
    if (!file) return;

    setProcessing(true);
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      toast.info('OCR処理を開始しています...');

      const response = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ file_id: file.id }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'OCR処理に失敗しました');
      }

      const result: OCRProcessingResult = await response.json();
      setOcrResult(result);
      setEditedData({ ...result.structured_data });

      if (result.processing_status === 'success') {
        toast.success('OCR処理が完了しました');
      } else if (result.processing_status === 'partial') {
        toast.warning('OCR処理は部分的に成功しました');
      } else {
        toast.error('OCR処理に失敗しました');
      }

    } catch (error) {
      console.error('OCR処理エラー:', error);
      toast.error('OCR処理中にエラーが発生しました');
    } finally {
      setProcessing(false);
    }
  }, [file]);

  // 画像URLを取得
  const loadImageUrl = useCallback(async () => {
    if (!file) return;

    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data } = await supabase.storage
        .from('documents')
        .createSignedUrl(file.storage_path, 3600); // 1時間有効

      if (data?.signedUrl) {
        setImageUrl(data.signedUrl);
      }
    } catch (error) {
      console.error('画像URL取得エラー:', error);
    }
  }, [file]);

  // モーダルが開いたときに画像を読み込み
  useEffect(() => {
    if (isOpen && file) {
      loadImageUrl();
      setOcrResult(null);
      setEditedData(null);
    }
  }, [isOpen, file, loadImageUrl]);

  // データの更新
  const updateEditedData = useCallback((field: string, value: any) => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      [field]: value,
    }));
  }, [editedData]);

  // 仕様データの更新
  const updateSpecification = useCallback((index: number, field: string, value: string) => {
    if (!editedData?.specifications) return;

    const newSpecs = [...editedData.specifications];
    newSpecs[index] = { ...newSpecs[index], [field]: value };
    
    setEditedData(prev => ({
      ...prev!,
      specifications: newSpecs,
    }));
  }, [editedData]);

  // 記録表への転記
  const handleTransferToRecord = useCallback(async () => {
    if (!editedData || !file) return;

    setTransferring(true);
    try {
      await onTransferToRecord(file.id, editedData);
      toast.success('記録表に転記しました');
      onClose();
    } catch (error) {
      console.error('転記エラー:', error);
      toast.error('記録表への転記に失敗しました');
    } finally {
      setTransferring(false);
    }
  }, [editedData, file, onTransferToRecord, onClose]);

  const renderEditForm = () => {
    if (!editedData || !ocrResult) return null;

    switch (file.file_type) {
      case 'inspection_report':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="grade">グレード</Label>
                <Input
                  id="grade"
                  value={editedData.grade || ''}
                  onChange={(e) => updateEditedData('grade', e.target.value)}
                  placeholder="例: SUS304"
                />
              </div>
              <div>
                <Label htmlFor="quantity">数量</Label>
                <Input
                  id="quantity"
                  type="number"
                  value={editedData.quantity || ''}
                  onChange={(e) => updateEditedData('quantity', parseInt(e.target.value) || null)}
                  placeholder="例: 50"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="container_numbers">容器番号（カンマ区切り）</Label>
              <Input
                id="container_numbers"
                value={editedData.container_numbers?.join(', ') || ''}
                onChange={(e) => updateEditedData('container_numbers', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                placeholder="例: ABC123456, ABC123457, ABC123458"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="product_name">製品名</Label>
                <Input
                  id="product_name"
                  value={editedData.product_name || ''}
                  onChange={(e) => updateEditedData('product_name', e.target.value)}
                  placeholder="例: ステンレスパイプ"
                />
              </div>
              <div>
                <Label htmlFor="material">材質</Label>
                <Input
                  id="material"
                  value={editedData.material || ''}
                  onChange={(e) => updateEditedData('material', e.target.value)}
                  placeholder="例: SUS304"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="nondestructive_inspection">非破壊検査</Label>
                <Input
                  id="nondestructive_inspection"
                  value={editedData.nondestructive_inspection || ''}
                  onChange={(e) => updateEditedData('nondestructive_inspection', e.target.value)}
                  placeholder="例: 異常なし"
                />
              </div>
              <div>
                <Label htmlFor="appearance">外観</Label>
                <Input
                  id="appearance"
                  value={editedData.appearance || ''}
                  onChange={(e) => updateEditedData('appearance', e.target.value)}
                  placeholder="例: 良好"
                />
              </div>
              <div>
                <Label htmlFor="color_tone">色調</Label>
                <Input
                  id="color_tone"
                  value={editedData.color_tone || ''}
                  onChange={(e) => updateEditedData('color_tone', e.target.value)}
                  placeholder="例: 正常"
                />
              </div>
            </div>

            {/* 仕様データの編集 */}
            {editedData.specifications && editedData.specifications.length > 0 && (
              <div>
                <Label>仕様データ</Label>
                <div className="space-y-2 mt-2">
                  {editedData.specifications.map((spec, index) => (
                    <Card key={index} className="p-3">
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          value={spec.item}
                          onChange={(e) => updateSpecification(index, 'item', e.target.value)}
                          placeholder="測定項目"
                          className="text-xs"
                        />
                        <Input
                          value={spec.specification}
                          onChange={(e) => updateSpecification(index, 'specification', e.target.value)}
                          placeholder="規格"
                          className="text-xs"
                        />
                        <Input
                          value={spec.measured_value}
                          onChange={(e) => updateSpecification(index, 'measured_value', e.target.value)}
                          placeholder="実測値"
                          className="text-xs"
                        />
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'mill_sheet_list':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="mill_sheet_grade">グレード</Label>
              <Input
                id="mill_sheet_grade"
                value={editedData.mill_sheet_grade || ''}
                onChange={(e) => updateEditedData('mill_sheet_grade', e.target.value)}
                placeholder="例: SUS304"
              />
            </div>

            {editedData.mill_sheet_containers && editedData.mill_sheet_containers.length > 0 && (
              <div>
                <Label>部品情報</Label>
                <div className="space-y-2 mt-2">
                  {editedData.mill_sheet_containers.map((container, index) => (
                    <Card key={index} className="p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">容器No</Label>
                          <Input
                            value={container.certificate_no}
                            onChange={(e) => {
                              const newContainers = [...editedData.mill_sheet_containers!];
                              newContainers[index] = { ...newContainers[index], certificate_no: e.target.value };
                              updateEditedData('mill_sheet_containers', newContainers);
                            }}
                            className="text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">部品種別</Label>
                          <Input
                            value={container.part_type}
                            onChange={(e) => {
                              const newContainers = [...editedData.mill_sheet_containers!];
                              newContainers[index] = { ...newContainers[index], part_type: e.target.value };
                              updateEditedData('mill_sheet_containers', newContainers);
                            }}
                            className="text-xs"
                          />
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'material_inspection_report':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="material_grade">材質</Label>
              <Input
                id="material_grade"
                value={editedData.material_grade || ''}
                onChange={(e) => updateEditedData('material_grade', e.target.value)}
                placeholder="例: SUS304"
              />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            OCR結果の確認・編集
          </DialogTitle>
          <DialogDescription>
            {FILE_TYPE_LABELS[file.file_type]} - {file.filename}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-4 h-[70vh]">
          {/* 左側: 画像表示 */}
          <div className="flex-1 border rounded-lg overflow-hidden">
            <div className="bg-muted p-2 border-b">
              <div className="flex items-center gap-2">
                <Image className="h-4 w-4" />
                <span className="text-sm font-medium">原本画像</span>
              </div>
            </div>
            <div className="p-4 h-full flex items-center justify-center bg-muted/20">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={file.filename}
                  className="max-w-full max-h-full object-contain border rounded"
                />
              ) : (
                <div className="text-center text-muted-foreground">
                  <Image className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>画像を読み込み中...</p>
                </div>
              )}
            </div>
          </div>

          {/* 右側: OCR結果と編集フォーム */}
          <div className="flex-1 flex flex-col">
            <div className="bg-muted p-2 border rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm font-medium">OCR結果</span>
                </div>
                {!ocrResult && (
                  <Button
                    onClick={processOCR}
                    disabled={processing}
                    size="sm"
                  >
                    {processing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        処理中...
                      </>
                    ) : (
                      <>
                        <Eye className="mr-2 h-4 w-4" />
                        OCR実行
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>

            <div className="flex-1 border-x border-b rounded-b-lg overflow-y-auto p-4">
              {processing && (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">OCR処理中...</p>
                  </div>
                </div>
              )}

              {ocrResult && (
                <div className="space-y-4">
                  {/* 処理結果サマリー */}
                  <Card className="info-dense">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {ocrResult.processing_status === 'success' && (
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          )}
                          {ocrResult.processing_status === 'partial' && (
                            <AlertTriangle className="h-4 w-4 text-yellow-600" />
                          )}
                          {ocrResult.processing_status === 'failed' && (
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                          )}
                          <span className="text-sm font-medium">
                            処理結果: {ocrResult.processing_status}
                          </span>
                        </div>
                        <Badge variant="outline">
                          信頼度: {Math.round(ocrResult.structured_data.confidence_score * 100)}%
                        </Badge>
                      </div>
                      <Progress 
                        value={ocrResult.structured_data.confidence_score * 100} 
                        className="h-2"
                      />
                    </CardContent>
                  </Card>

                  {/* 編集フォーム */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                      <Edit3 className="h-4 w-4" />
                      <span className="text-sm font-medium">データ編集</span>
                    </div>
                    {renderEditForm()}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* フッター */}
        <div className="flex justify-between items-center pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {ocrResult && (
              <span>
                処理時間: {ocrResult.ocr_result.processing_time}ms | 
                信頼度: {Math.round(ocrResult.structured_data.confidence_score * 100)}%
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              キャンセル
            </Button>
            {editedData && (
              <Button 
                onClick={handleTransferToRecord}
                disabled={transferring}
              >
                {transferring ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    転記中...
                  </>
                ) : (
                  <>
                    <FileTransfer className="mr-2 h-4 w-4" />
                    記録表に転記
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
