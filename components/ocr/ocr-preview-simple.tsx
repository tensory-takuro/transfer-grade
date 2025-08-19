"use client";

import { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { 
  Eye, 
  Loader2, 
  CheckCircle, 
  AlertTriangle,
  Image,
  FileText,
  ArrowRight
} from 'lucide-react';

interface SimpleOCRPreviewProps {
  file: {
    id: string;
    filename: string;
    file_type: string;
    storage_path: string;
    file_size: number;
    mime_type: string;
  };
  isOpen: boolean;
  onClose: () => void;
  onTransferToRecord: (fileId: string, editedData: any) => void;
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
  product_name?: string;
  material?: string;
  nondestructive_inspection?: string;
  appearance?: string;
  color_tone?: string;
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
  file_type: string;
  ocr_result: OCRResult;
  structured_data: StructuredData;
  processing_status: 'success' | 'partial' | 'failed';
  error_message?: string;
}

const FILE_TYPE_LABELS = {
  inspection_report: '検査成績表',
  mill_sheet_list: 'ミルシート一覧',
  material_inspection_report: '材料検査成績表',
};

export function SimpleOCRPreview({ file, isOpen, onClose, onTransferToRecord }: SimpleOCRPreviewProps) {
  const [processing, setProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OCRProcessingResult | null>(null);
  const [editedData, setEditedData] = useState<StructuredData | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [persistedResults, setPersistentResults] = useState<Map<string, OCRProcessingResult>>(new Map());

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

  // モーダルが開いたときに画像を読み込み（OCR結果を復元）
  useEffect(() => {
    if (isOpen && file) {
      loadImageUrl();
      
      // 以前のOCR結果があれば復元
      const persistedResult = persistedResults.get(file.id);
      if (persistedResult) {
        setOcrResult(persistedResult);
        setEditedData({ ...persistedResult.structured_data });
      }
    }
  }, [isOpen, file, loadImageUrl, persistedResults]);

  // OCR処理を実行
  const handleOCRProcess = async () => {
    if (!file) return;

    setProcessing(true);
    try {
      const { supabase } = await import('@/lib/supabase/client');
      
      console.log('=== OCR クライアント処理開始 ===');
      console.log('ファイル情報:', {
        fileId: file.id,
        filename: file.filename,
        fileType: file.file_type,
        storagePath: file.storage_path
      });

      // 認証状態の詳細確認
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      console.log('認証セッション状況:', {
        hasSession: !!session,
        hasAccessToken: !!session?.access_token,
        userId: session?.user?.id,
        sessionError: sessionError
      });
      
      if (!session || !session.access_token) {
        console.error('認証セッションまたはアクセストークンが見つかりません');
        throw new Error('認証セッションが見つかりません。再ログインしてください。');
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

      console.log('OCR API Response Status:', response.status);

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (parseError) {
          console.error('レスポンス解析エラー:', parseError);
          errorData = { error: `HTTP ${response.status}: ${response.statusText}` };
        }
        
        console.error('OCR API Error:', {
          status: response.status,
          statusText: response.statusText,
          errorData: errorData,
          url: response.url
        });
        
        const errorMessage = errorData?.error || errorData?.message || `OCR処理に失敗しました (${response.status}: ${response.statusText})`;
        throw new Error(errorMessage);
      }

      let result: OCRProcessingResult;
      try {
        result = await response.json();
      } catch (parseError) {
        console.error('OCR結果解析エラー:', parseError);
        throw new Error('OCR処理の結果を解析できませんでした');
      }
      
      console.log('OCR処理結果:', {
        status: result.processing_status,
        confidence: result.structured_data?.confidence_score || 0,
        hasText: !!result.ocr_result?.extractedText,
        textLength: result.ocr_result?.extractedText?.length || 0,
        errorMessage: result.error_message
      });

      setOcrResult(result);
      setEditedData({ ...result.structured_data });
      
      // 結果を永続化（ファイルIDをキーとして保存）
      setPersistentResults(prev => new Map(prev.set(file.id, result)));

      // ステータスに関係なく成功メッセージを表示（データが取得できていれば）
      if (result.ocr_result?.extractedText && result.ocr_result.extractedText.trim().length > 0) {
        if (result.processing_status === 'success') {
          toast.success('OCR処理が完了しました');
        } else if (result.processing_status === 'partial') {
          toast.success('OCR処理が完了しました（部分的成功・編集可能）');
        } else {
          toast.success('OCR処理が完了しました（要確認・編集可能）');
        }
      } else if (result.error_message) {
        toast.error(`OCR処理エラー: ${result.error_message}`);
      } else {
        toast.error('テキストの抽出に失敗しました');
      }

    } catch (error) {
      console.error('OCR処理エラー:', error);
      const errorMessage = error instanceof Error ? error.message : 'OCR処理中にエラーが発生しました';
      toast.error(errorMessage);
      
      // エラーの詳細をコンソールに出力
      if (error instanceof Error) {
        console.error('Error details:', {
          message: error.message,
          stack: error.stack
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  // データの更新
  const updateEditedData = useCallback((field: string, value: any) => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      [field]: value,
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="!w-[1500px] !max-w-[95vw] max-h-[95vh] overflow-hidden sm:!max-w-[1500px]" style={{ width: '1500px', maxWidth: '95vw' }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            OCR結果の確認・編集
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {FILE_TYPE_LABELS[file.file_type as keyof typeof FILE_TYPE_LABELS] || file.file_type} - {file.filename}
          </p>
        </DialogHeader>

        <div className="flex gap-6 h-[80vh]">
          {/* 左側: 画像表示 */}
          <div className="w-1/2 border rounded-lg overflow-hidden">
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
          <div className="w-1/2 flex flex-col">
            <div className="bg-muted p-2 border rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm font-medium">OCR結果</span>
                </div>
                {!ocrResult && (
                  <Button
                    onClick={handleOCRProcess}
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
                          信頼度: {Math.round((ocrResult.structured_data?.confidence_score || 0) * 100)}%
                        </Badge>
                      </div>
                      <Progress 
                        value={(ocrResult.structured_data?.confidence_score || 0) * 100} 
                        className="h-2"
                      />
                    </CardContent>
                  </Card>

                  {/* 生テキスト表示 */}
                  <Card>
                    <CardHeader className="p-3">
                      <CardTitle className="text-sm">抽出されたテキスト</CardTitle>
                    </CardHeader>
                    <CardContent className="p-3">
                      <Textarea
                        value={ocrResult.ocr_result?.extractedText || '抽出されたテキストがありません'}
                        readOnly
                        className="min-h-[300px] text-sm font-mono resize-none"
                        placeholder="抽出されたテキストがここに表示されます"
                      />
                    </CardContent>
                  </Card>

                  {/* 構造化データ編集フォーム */}
                  {editedData && (
                    <Card>
                      <CardHeader className="p-3">
                        <CardTitle className="text-sm">構造化データ編集</CardTitle>
                      </CardHeader>
                      <CardContent className="p-4 space-y-4">
                        {file.file_type === 'inspection_report' && (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="grade" className="text-sm font-medium">グレード</Label>
                                <Input
                                  id="grade"
                                  value={editedData.grade || ''}
                                  onChange={(e) => updateEditedData('grade', e.target.value)}
                                  placeholder="例: SUS304"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="quantity" className="text-sm font-medium">数量</Label>
                                <Input
                                  id="quantity"
                                  type="number"
                                  value={editedData.quantity || ''}
                                  onChange={(e) => updateEditedData('quantity', parseInt(e.target.value) || null)}
                                  placeholder="例: 50"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="container_numbers" className="text-sm font-medium">容器番号（カンマ区切り）</Label>
                              <Input
                                id="container_numbers"
                                value={editedData.container_numbers?.join(', ') || ''}
                                onChange={(e) => updateEditedData('container_numbers', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                                placeholder="例: ABC123456, ABC123457, ABC123458"
                                className="text-sm h-10"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="product_name" className="text-sm font-medium">製品名</Label>
                                <Input
                                  id="product_name"
                                  value={editedData.product_name || ''}
                                  onChange={(e) => updateEditedData('product_name', e.target.value)}
                                  placeholder="例: ステンレスパイプ"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="material" className="text-sm font-medium">材質</Label>
                                <Input
                                  id="material"
                                  value={editedData.material || ''}
                                  onChange={(e) => updateEditedData('material', e.target.value)}
                                  placeholder="例: SUS304"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                          </>
                        )}

                        {file.file_type === 'mill_sheet_list' && (
                          <div>
                            <Label htmlFor="mill_sheet_grade" className="text-sm font-medium">グレード</Label>
                            <Input
                              id="mill_sheet_grade"
                              value={editedData.mill_sheet_grade || ''}
                              onChange={(e) => updateEditedData('mill_sheet_grade', e.target.value)}
                              placeholder="例: SUS304"
                              className="text-sm h-10"
                            />
                          </div>
                        )}

                        {file.file_type === 'material_inspection_report' && (
                          <div>
                            <Label htmlFor="material_grade" className="text-sm font-medium">材質</Label>
                            <Input
                              id="material_grade"
                              value={editedData.material_grade || ''}
                              onChange={(e) => updateEditedData('material_grade', e.target.value)}
                              placeholder="例: SUS304"
                              className="text-sm h-10"
                            />
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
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
                処理時間: {ocrResult.ocr_result?.processing_time || 0}ms | 
                信頼度: {Math.round((ocrResult.structured_data?.confidence_score || 0) * 100)}%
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
                    <ArrowRight className="mr-2 h-4 w-4" />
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
