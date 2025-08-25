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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { 
  Eye, 
  Loader2, 
  CheckCircle, 
  AlertTriangle,
  Image,
  FileText,
  ArrowRight,
  Copy,
  Search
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
  // 共通項目
  confidence_score: number;
  extraction_timestamp: string;
  extracted_text?: string;
  
  // 検査成績表項目（新旧両対応）
  grade?: string; // 後方互換性
  product_grade?: string; // 新フィールド
  container_numbers?: string[]; // 後方互換性
  container_serial_no_text?: string; // 新フィールド
  quantity?: number; // 後方互換性
  declared_quantity?: number; // 新フィールド
  dimension_drawing_no?: string;
  assembly_drawing_no?: string;
  product_name?: string;
  material?: string;
  nondestructive_inspection?: string;
  appearance?: string;
  color_tone?: string;
  issue_date?: string;
  ndt_inspection_result?: string;
  appearance_inspection_result?: string;
  color_tone_inspection_result?: string;
  
  // 寸法測定データ
  measurements?: Array<{
    container_no: string;
    A?: number;
    B?: number;
    C?: number;
    D?: number;
    E?: number;
    F?: number;
    G?: number;
    H?: number;
    I?: number;
    J?: number;
  }>;
  
  // ミルシート一覧項目
  mill_sheet_grade?: string; // 後方互換性
  container_no?: string; // 新フィールド
  shell_no?: string; // 新フィールド
  shell_flange_a_no?: string; // 新フィールド
  shell_flange_b_no?: string; // 新フィールド
  cover_ring_no?: string; // 新フィールド
  mill_sheet_containers?: Array<{
    certificate_no: string;
    part_type: string;
  }>;
  // ミルシート製造番号情報
  shell_manufacturing_no?: string;
  shell_flange_a_manufacturing_no?: string;
  shell_flange_b_manufacturing_no?: string;
  cover_ring_manufacturing_no?: string;
  
  // 材料検査成績表項目
  material_grade?: string; // 後方互換性
  product_spec?: string; // 新フィールド
  part_name?: string; // 新フィールド
  material_spec?: string;
  manufacturing_no?: string;
  chemical_composition?: any;
  mechanical_properties?: any;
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
  const [selectedFileType, setSelectedFileType] = useState<string>(file.file_type || '');
  const [materialMatching, setMaterialMatching] = useState<any>(null);
  const [manufacturingNumberTransfer, setManufacturingNumberTransfer] = useState<any>(null);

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
        body: JSON.stringify({ 
          file_id: file.id,
          file_type: selectedFileType || file.file_type
        }),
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
      
      // ファイル種別の確実な取得
      const finalFileType = result.file_type || selectedFileType || file.file_type || 'unassigned';
      
      console.log('OCR処理結果:', {
        status: result.processing_status,
        confidence: result.structured_data?.confidence_score || 0,
        hasText: !!result.ocr_result?.extractedText,
        textLength: result.ocr_result?.extractedText?.length || 0,
        errorMessage: result.error_message,
        fileType: finalFileType,
        result_file_type: result.file_type,
        selected_file_type: selectedFileType,
        file_file_type: file.file_type
      });

      // OCR結果にfile_typeを確実に設定
      const resultWithFileType = {
        ...result,
        file_type: finalFileType
      };

      setOcrResult(resultWithFileType);
      setEditedData({ ...result.structured_data });
      
      // 結果を永続化（ファイルIDをキーとして保存）
      setPersistentResults(prev => new Map(prev.set(file.id, resultWithFileType)));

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

  // 材質照合機能
  const handleMaterialMatching = useCallback(async () => {
    if (!editedData || selectedFileType !== 'material_inspection_report') return;

    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      toast.info('材質照合を実行中...');

      const response = await fetch('/api/inspection-reports/material-matching', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          material_spec: editedData.material_spec,
          material_grade: editedData.material_grade,
          manufacturing_no: editedData.manufacturing_no,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '材質照合に失敗しました');
      }

      const result = await response.json();
      setMaterialMatching(result);
      toast.success('材質照合が完了しました');

    } catch (error) {
      console.error('材質照合エラー:', error);
      toast.error(error instanceof Error ? error.message : '材質照合中にエラーが発生しました');
    }
  }, [editedData, selectedFileType]);

  // 製造番号転記機能
  const handleManufacturingNumberTransfer = useCallback(async () => {
    if (!editedData || selectedFileType !== 'mill_sheet_list') return;

    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      toast.info('製造番号転記を実行中...');

      const response = await fetch('/api/inspection-reports/manufacturing-transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          shell_manufacturing_no: editedData.shell_manufacturing_no,
          shell_flange_a_manufacturing_no: editedData.shell_flange_a_manufacturing_no,
          shell_flange_b_manufacturing_no: editedData.shell_flange_b_manufacturing_no,
          cover_ring_manufacturing_no: editedData.cover_ring_manufacturing_no,
          mill_sheet_containers: editedData.mill_sheet_containers,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '製造番号転記に失敗しました');
      }

      const result = await response.json();
      setManufacturingNumberTransfer(result);
      toast.success('製造番号転記が完了しました');

    } catch (error) {
      console.error('製造番号転記エラー:', error);
      toast.error(error instanceof Error ? error.message : '製造番号転記中にエラーが発生しました');
    }
  }, [editedData, selectedFileType]);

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
                  <div className="flex items-center gap-2">
                    <Select value={selectedFileType} onValueChange={setSelectedFileType}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="ファイル種別を選択" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="inspection_report">検査成績表</SelectItem>
                        <SelectItem value="mill_sheet_list">ミルシート一覧</SelectItem>
                        <SelectItem value="material_inspection_report">材料検査成績表</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleOCRProcess}
                      disabled={processing || !selectedFileType}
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
                  </div>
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
                        {(selectedFileType === 'inspection_report' || file.file_type === 'inspection_report') && (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="product_grade" className="text-sm font-medium">製品グレード</Label>
                                <Input
                                  id="product_grade"
                                  value={editedData.product_grade || ''}
                                  onChange={(e) => updateEditedData('product_grade', e.target.value)}
                                  placeholder="例: NM-810FC"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="declared_quantity" className="text-sm font-medium">申告数量</Label>
                                <Input
                                  id="declared_quantity"
                                  type="number"
                                  value={editedData.declared_quantity || ''}
                                  onChange={(e) => updateEditedData('declared_quantity', parseInt(e.target.value) || null)}
                                  placeholder="例: 50"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="container_serial_no_text" className="text-sm font-medium">容器番号</Label>
                              <Input
                                id="container_serial_no_text"
                                value={editedData.container_serial_no_text || ''}
                                onChange={(e) => updateEditedData('container_serial_no_text', e.target.value)}
                                placeholder="例: 252296-252305"
                                className="text-sm h-10"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="dimension_drawing_no" className="text-sm font-medium">寸法測定箇所指定図番号</Label>
                                <Input
                                  id="dimension_drawing_no"
                                  value={editedData.dimension_drawing_no || ''}
                                  onChange={(e) => updateEditedData('dimension_drawing_no', e.target.value)}
                                  placeholder="例: LQZ-A06NC2010E-00"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="assembly_drawing_no" className="text-sm font-medium">組立・部品図番号</Label>
                                <Input
                                  id="assembly_drawing_no"
                                  value={editedData.assembly_drawing_no || ''}
                                  onChange={(e) => updateEditedData('assembly_drawing_no', e.target.value)}
                                  placeholder="例: LQZ-A06NC2010B-00"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                          </>
                        )}

                        {(selectedFileType === 'mill_sheet_list' || file.file_type === 'mill_sheet_list') && (
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="container_no" className="text-sm font-medium">容器 No.</Label>
                              <Input
                                id="container_no"
                                value={editedData.container_no || ''}
                                onChange={(e) => updateEditedData('container_no', e.target.value)}
                                placeholder="例: 252296"
                                className="text-sm h-10"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="shell_no" className="text-sm font-medium">SHELL の No.</Label>
                                <Input
                                  id="shell_no"
                                  value={editedData.shell_no || ''}
                                  onChange={(e) => updateEditedData('shell_no', e.target.value)}
                                  placeholder="例: MS-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="shell_flange_a_no" className="text-sm font-medium">SHELL FRANGE-A の No.</Label>
                                <Input
                                  id="shell_flange_a_no"
                                  value={editedData.shell_flange_a_no || ''}
                                  onChange={(e) => updateEditedData('shell_flange_a_no', e.target.value)}
                                  placeholder="例: FA-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="shell_flange_b_no" className="text-sm font-medium">SHELL FRANGE-B の No.</Label>
                                <Input
                                  id="shell_flange_b_no"
                                  value={editedData.shell_flange_b_no || ''}
                                  onChange={(e) => updateEditedData('shell_flange_b_no', e.target.value)}
                                  placeholder="例: FB-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="cover_ring_no" className="text-sm font-medium">COVER RING の No.</Label>
                                <Input
                                  id="cover_ring_no"
                                  value={editedData.cover_ring_no || ''}
                                  onChange={(e) => updateEditedData('cover_ring_no', e.target.value)}
                                  placeholder="例: CR-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            
                            {/* 製造番号入力フィールド */}
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="shell_manufacturing_no" className="text-sm font-medium">シェル製造番号</Label>
                                <Input
                                  id="shell_manufacturing_no"
                                  value={editedData.shell_manufacturing_no || ''}
                                  onChange={(e) => updateEditedData('shell_manufacturing_no', e.target.value)}
                                  placeholder="例: SH-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="shell_flange_a_manufacturing_no" className="text-sm font-medium">フランジA製造番号</Label>
                                <Input
                                  id="shell_flange_a_manufacturing_no"
                                  value={editedData.shell_flange_a_manufacturing_no || ''}
                                  onChange={(e) => updateEditedData('shell_flange_a_manufacturing_no', e.target.value)}
                                  placeholder="例: FA-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="shell_flange_b_manufacturing_no" className="text-sm font-medium">フランジB製造番号</Label>
                                <Input
                                  id="shell_flange_b_manufacturing_no"
                                  value={editedData.shell_flange_b_manufacturing_no || ''}
                                  onChange={(e) => updateEditedData('shell_flange_b_manufacturing_no', e.target.value)}
                                  placeholder="例: FB-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="cover_ring_manufacturing_no" className="text-sm font-medium">カバーリング製造番号</Label>
                                <Input
                                  id="cover_ring_manufacturing_no"
                                  value={editedData.cover_ring_manufacturing_no || ''}
                                  onChange={(e) => updateEditedData('cover_ring_manufacturing_no', e.target.value)}
                                  placeholder="例: CR-001234"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            
                            {/* 製造番号転記ボタン */}
                            <div className="flex justify-end">
                              <Button
                                onClick={handleManufacturingNumberTransfer}
                                variant="outline"
                                size="sm"
                                className="flex items-center gap-2"
                              >
                                <Copy className="h-4 w-4" />
                                製造番号を転記
                              </Button>
                            </div>
                            
                            {/* 転記結果表示 */}
                            {manufacturingNumberTransfer && (
                              <Card className="bg-green-50 border-green-200">
                                <CardContent className="p-3">
                                  <div className="flex items-center gap-2 mb-2">
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                    <span className="text-sm font-medium text-green-800">製造番号転記完了</span>
                                  </div>
                                  <div className="text-xs text-green-700">
                                    {manufacturingNumberTransfer.transferred_count || 0}件の製造番号が転記されました
                                  </div>
                                </CardContent>
                              </Card>
                            )}
                          </div>
                        )}

                        {(selectedFileType === 'material_inspection_report' || file.file_type === 'material_inspection_report') && (
                          <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <Label htmlFor="product_spec" className="text-sm font-medium">Product の規格</Label>
                                <Input
                                  id="product_spec"
                                  value={editedData.product_spec || ''}
                                  onChange={(e) => updateEditedData('product_spec', e.target.value)}
                                  placeholder="例: A5056TE-H112"
                                  className="text-sm h-10"
                                />
                              </div>
                              <div>
                                <Label htmlFor="part_name" className="text-sm font-medium">部品名</Label>
                                <Input
                                  id="part_name"
                                  value={editedData.part_name || ''}
                                  onChange={(e) => updateEditedData('part_name', e.target.value)}
                                  placeholder="例: アルミニウム合金"
                                  className="text-sm h-10"
                                />
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="manufacturing_no" className="text-sm font-medium">製造番号</Label>
                              <Input
                                id="manufacturing_no"
                                value={editedData.manufacturing_no || ''}
                                onChange={(e) => updateEditedData('manufacturing_no', e.target.value)}
                                placeholder="例: MT-001234"
                                className="text-sm h-10"
                              />
                            </div>
                            
                            {/* 材質照合ボタン */}
                            <div className="flex justify-end">
                              <Button
                                onClick={handleMaterialMatching}
                                variant="outline"
                                size="sm"
                                className="flex items-center gap-2"
                              >
                                <Search className="h-4 w-4" />
                                材質照合
                              </Button>
                            </div>
                            
                            {/* 照合結果表示 */}
                            {materialMatching && (
                              <Card className={`${materialMatching.match_result ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                                <CardContent className="p-3">
                                  <div className="flex items-center gap-2 mb-2">
                                    {materialMatching.match_result ? (
                                      <CheckCircle className="h-4 w-4 text-green-600" />
                                    ) : (
                                      <AlertTriangle className="h-4 w-4 text-red-600" />
                                    )}
                                    <span className={`text-sm font-medium ${materialMatching.match_result ? 'text-green-800' : 'text-red-800'}`}>
                                      材質照合結果: {materialMatching.match_result ? '一致' : '不一致'}
                                    </span>
                                  </div>
                                  {materialMatching.details && (
                                    <div className={`text-xs ${materialMatching.match_result ? 'text-green-700' : 'text-red-700'}`}>
                                      {materialMatching.details}
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            )}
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
