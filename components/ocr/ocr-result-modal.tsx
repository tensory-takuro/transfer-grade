"use client";

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  X, 
  Image as ImageIcon, 
  FileText, 
  Edit3,
  Save,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Ruler,
  Eye
} from 'lucide-react';
import { DimensionDetailModal } from './dimension-detail-modal';

interface OCRResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: {
    id: string;
    filename: string;
    storage_path?: string;
  };
  ocrResult: {
    extractedText: string;
    structuredData: any;
    confidence: number;
    processingStatus: string;
  };
  onTransferData: (editedData: any) => void;
}

// 容器番号の範囲フォーマット関数
function formatContainerRange(containerNumbers: string[]): string {
  if (!containerNumbers || containerNumbers.length === 0) {
    return '';
  }
  
  // 数値として解釈できる容器番号のみをフィルタリング
  const numericContainers = containerNumbers
    .map(num => parseInt(num))
    .filter(num => !isNaN(num))
    .sort((a, b) => a - b);
    
  if (numericContainers.length === 0) {
    return containerNumbers.join(', ');
  }
  
  if (numericContainers.length === 1) {
    return numericContainers[0].toString();
  }
  
  const minNumber = numericContainers[0];
  const maxNumber = numericContainers[numericContainers.length - 1];
  
  return `${minNumber}-${maxNumber}`;
}

// 容器番号から本数を計算する関数
function calculateQuantityFromContainers(containerNumbers: string[]): number {
  if (!containerNumbers || containerNumbers.length === 0) {
    return 0;
  }
  
  // 数値として解釈できる容器番号のみをフィルタリング
  const numericContainers = containerNumbers
    .map(num => parseInt(num))
    .filter(num => !isNaN(num))
    .sort((a, b) => a - b);
    
  if (numericContainers.length === 0) {
    return containerNumbers.length;
  }
  
  if (numericContainers.length === 1) {
    return 1;
  }
  
  const minNumber = numericContainers[0];
  const maxNumber = numericContainers[numericContainers.length - 1];
  
  // 最大番号 - 最小番号 + 1
  return maxNumber - minNumber + 1;
}

interface StructuredInspectionData {
  // システム管理
  id?: string;
  created_at?: string;
  
  // 基本情報
  product_grade: string;
  file_name: string;
  container_serial_no_text: string;
  declared_quantity: number | null;
  
  // 図面情報
  dimension_drawing_no: string;
  assembly_drawing_no: string;
  
  // 寸法測定結果
  measurements: Array<{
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
  
  // 検査結果
  ndt_inspection_result: string;
  appearance_inspection_result: string;
  color_tone_inspection_result: string;
}

export function OCRResultModal({ isOpen, onClose, file, ocrResult, onTransferData }: OCRResultModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [editedData, setEditedData] = useState<StructuredInspectionData | null>(null);
  const [loading, setLoading] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [showDimensionDetail, setShowDimensionDetail] = useState(false);

  // 画像URLの取得
  const loadImageUrl = async () => {
    try {
      if (!file.storage_path) return;
      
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
  };

  // OCR結果を構造化データに変換
  const convertToStructuredData = (rawData: any): StructuredInspectionData => {
    console.log('=== convertToStructuredData 開始 ===');
    console.log('入力rawData:', rawData);
    console.log('rawDataの型:', typeof rawData);
    console.log('rawDataのキー:', Object.keys(rawData || {}));
    
    // rawDataが存在しない場合のデフォルト値を設定
    const safeRawData = rawData || {};
    
    console.log('safeRawData:', safeRawData);
    console.log('safeRawData.grade:', safeRawData.grade);
    console.log('safeRawData.product_grade:', safeRawData.product_grade);
    console.log('safeRawData.container_numbers:', safeRawData.container_numbers);
    console.log('safeRawData.quantity:', safeRawData.quantity);
    
    return {
      // 基本情報
      product_grade: safeRawData.grade || safeRawData.product_grade || '',
      file_name: file.filename,
      container_serial_no_text: safeRawData.container_serial_no_text || 
                               safeRawData.container_serial_no ||
                               safeRawData.container_number ||
                               (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0 ? 
                                formatContainerRange(safeRawData.container_numbers) : 
                                safeRawData.container_numbers) || '',
      declared_quantity: safeRawData.declared_quantity || 
                        safeRawData.quantity ? parseInt(safeRawData.quantity.toString()) : 
                        (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0 ? 
                         calculateQuantityFromContainers(safeRawData.container_numbers) : null),
      
      // 図面情報
      dimension_drawing_no: safeRawData.dimension_drawing_no || safeRawData.drawing_no || '',
      assembly_drawing_no: safeRawData.assembly_drawing_no || safeRawData.assembly_part_drawing_no || '',
      
      // 寸法測定結果
      measurements: safeRawData.measurements || [],
      
      // 検査結果
      ndt_inspection_result: safeRawData.ndt_inspection_result || 
                            safeRawData.nondestructive_inspection || 
                            safeRawData.ndt_result || '',
      appearance_inspection_result: safeRawData.appearance_inspection_result || 
                                   safeRawData.appearance || 
                                   safeRawData.appearance_result || '',
      color_tone_inspection_result: safeRawData.color_tone_inspection_result || 
                                   safeRawData.color_tone || 
                                   safeRawData.color_tone_result || ''
    };
  };

  // モーダル開閉時の初期化
  useEffect(() => {
    if (isOpen && ocrResult) {
      loadImageUrl();
      
      console.log('=== OCRResultModal デバッグ情報 ===');
      console.log('ocrResult全体:', ocrResult);
      console.log('ocrResult.structuredData:', ocrResult.structuredData);
      console.log('ocrResult.structuredDataの型:', typeof ocrResult.structuredData);
      console.log('ocrResult.structuredDataのキー:', Object.keys(ocrResult.structuredData || {}));
      
      const structuredData = convertToStructuredData(ocrResult.structuredData || {});
      setEditedData(structuredData);
      
      console.log('変換後の構造化データ:', structuredData);
      console.log('変換後のグレード:', structuredData.product_grade);
      console.log('変換後の容器番号:', structuredData.container_serial_no_text);
      console.log('変換後の本数:', structuredData.declared_quantity);
      console.log('変換後の図面番号:', structuredData.dimension_drawing_no);
    }
  }, [isOpen, ocrResult, file]);

  // フィールド値の更新
  const handleFieldChange = (field: keyof StructuredInspectionData, value: any) => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      [field]: value
    }));
  };

  // 測定データの更新
  const handleMeasurementChange = (index: number, field: string, value: any) => {
    if (!editedData) return;
    
    const newMeasurements = [...editedData.measurements];
    if (!newMeasurements[index]) {
      newMeasurements[index] = { container_no: '' };
    }
    
    if (field === 'container_no') {
      newMeasurements[index].container_no = value;
    } else {
      // 型安全な方法で寸法値を設定
      const dimensionFields = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      if (dimensionFields.includes(field)) {
        (newMeasurements[index] as any)[field] = value ? parseFloat(value) : undefined;
      }
    }
    
    setEditedData(prev => ({
      ...prev!,
      measurements: newMeasurements
    }));
  };

  // 測定データ行の追加
  const addMeasurementRow = () => {
    if (!editedData) return;
    
    setEditedData(prev => ({
      ...prev!,
      measurements: [...prev!.measurements, { container_no: '' }]
    }));
  };

  // 検査結果の表記を改善（「無」→「正常」）
  const normalizeInspectionResult = (result: string): { text: string; status: 'normal' | 'abnormal' | 'unknown' } => {
    if (!result || typeof result !== 'string') {
      return { text: '未確認', status: 'unknown' };
    }
    
    const normalizedText = result.toLowerCase().trim();
    
    // 「無」は正常として扱う
    if (normalizedText.includes('無') && !normalizedText.includes('有')) {
      return { text: '正常', status: 'normal' };
    }
    
    // 「有」は異常として扱う
    if (normalizedText.includes('有')) {
      return { text: '異常', status: 'abnormal' };
    }
    
    // 明示的な正常キーワード
    if (['正常', '良好', 'ok', '○', 'pass', 'good'].some(keyword => normalizedText.includes(keyword))) {
      return { text: '正常', status: 'normal' };
    }
    
    // 明示的な異常キーワード
    if (['異常', '不良', 'ng', '×', 'fail', 'error'].some(keyword => normalizedText.includes(keyword))) {
      return { text: '異常', status: 'abnormal' };
    }
    
    // 判定できない場合は元のテキストを表示
    return { text: result, status: 'unknown' };
  };

  // 検査結果バッジの表示
  const getInspectionResultBadge = (result: string) => {
    const normalized = normalizeInspectionResult(result);
    
    switch (normalized.status) {
      case 'normal':
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="h-3 w-3 mr-1" />
            {normalized.text}
          </Badge>
        );
      case 'abnormal':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <AlertTriangle className="h-3 w-3 mr-1" />
            {normalized.text}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            {normalized.text}
          </Badge>
        );
    }
  };

  // 照合・転記処理
  const handleTransferData = async () => {
    if (!editedData) return;
    
    try {
      setTransferring(true);
      
      console.log('=== 照合・転記処理開始 ===');
      console.log('編集済みデータ:', editedData);
      
      // 照合対象項目と転記対象項目を分離
      const comparisonData = {
        product_grade: editedData.product_grade, // ①グレード
        dimension_drawing_no: editedData.dimension_drawing_no, // ②寸法測定箇所指定図
        assembly_drawing_no: editedData.assembly_drawing_no, // ③組立・部品図番号
        // ④容器寸法測定結果（measurements配列から判定）
        measurements: editedData.measurements,
        // ⑤各種検査結果
        ndt_inspection_result: editedData.ndt_inspection_result,
        appearance_inspection_result: editedData.appearance_inspection_result,
        color_tone_inspection_result: editedData.color_tone_inspection_result,
      };
      
      const transferData = {
        container_serial_no: editedData.container_serial_no_text, // シリアルNo
        quantity: editedData.declared_quantity, // 本数
        // ミルシート製造番号・材質は別途OCR処理で取得
      };
      
      // 統合データ
      const finalData = {
        ...comparisonData,
        ...transferData,
        ocr_status: 'completed',
        ocr_processed_at: new Date().toISOString()
      };
      
      console.log('最終転記データ:', finalData);
      
      onTransferData(finalData);
      onClose();
      
      toast.success('データの照合・転記が完了しました');

    } catch (error: any) {
      console.error('照合・転記エラー:', error);
      toast.error(`照合・転記エラー: ${error.message}`);
    } finally {
      setTransferring(false);
    }
  };

  if (!editedData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="!w-[1500px] !max-w-[95vw] !h-[95vh] max-h-[95vh] p-0"
        style={{ width: '1500px', maxWidth: '95vw', height: '95vh', maxHeight: '95vh' }}
      >
        <DialogHeader className="p-6 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl">OCR結果確認・編集</DialogTitle>
              <DialogDescription>
                {file.filename} - 信頼度: {Math.round(ocrResult.confidence * 100)}%
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                className={
                  ocrResult.confidence > 0.8 ? "bg-green-100 text-green-800" :
                  ocrResult.confidence > 0.5 ? "bg-yellow-100 text-yellow-800" :
                  "bg-red-100 text-red-800"
                }
              >
                信頼度 {Math.round(ocrResult.confidence * 100)}%
              </Badge>
              <Button variant="outline" size="sm" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 flex overflow-hidden">
          {/* 左側: 原本画像 */}
          <div className="w-1/2 p-4 border-r overflow-y-auto">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  原本
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex items-center justify-center">
                {imageUrl ? (
                  <img 
                    src={imageUrl} 
                    alt={file.filename}
                    className="max-w-full max-h-full object-contain"
                    style={{ maxHeight: 'calc(95vh - 200px)' }}
                  />
                ) : (
                  <div className="text-center p-8">
                    <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">画像を読み込み中...</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 右側: 構造化データ編集 */}
          <div className="w-1/2 p-4 overflow-y-auto">
            <div className="space-y-4">
              {/* 基本情報 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">基本情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="product_grade">グレード(製品名)</Label>
                      <Input
                        id="product_grade"
                        value={editedData.product_grade}
                        onChange={(e) => handleFieldChange('product_grade', e.target.value)}
                        placeholder="例: NM-810FC"
                      />
                    </div>
                    <div>
                      <Label htmlFor="file_name">ファイル名</Label>
                      <Input
                        id="file_name"
                        value={editedData.file_name}
                        onChange={(e) => handleFieldChange('file_name', e.target.value)}
                        disabled
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="container_serial_no_text">容器番号 (シリアルNo.)</Label>
                      <Input
                        id="container_serial_no_text"
                        value={editedData.container_serial_no_text}
                        onChange={(e) => handleFieldChange('container_serial_no_text', e.target.value)}
                        placeholder="例: 252096-252110 または 252296"
                      />
                    </div>
                    <div>
                      <Label htmlFor="declared_quantity">本数 (申告値)</Label>
                      <Input
                        id="declared_quantity"
                        type="number"
                        value={editedData.declared_quantity || ''}
                        onChange={(e) => handleFieldChange('declared_quantity', e.target.value ? parseInt(e.target.value) : null)}
                        placeholder="例: 15"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 図面情報 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">図面情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label htmlFor="dimension_drawing_no">寸法測定箇所指定図番号</Label>
                    <Input
                      id="dimension_drawing_no"
                      value={editedData.dimension_drawing_no}
                      onChange={(e) => handleFieldChange('dimension_drawing_no', e.target.value)}
                      placeholder="例: LQZ-A06NC2010E-00 REV.C"
                    />
                  </div>
                  <div>
                    <Label htmlFor="assembly_drawing_no">組立・部品図番号</Label>
                    <Input
                      id="assembly_drawing_no"
                      value={editedData.assembly_drawing_no}
                      onChange={(e) => handleFieldChange('assembly_drawing_no', e.target.value)}
                      placeholder="例: LQZ-A06NC2010B-00 REV.G"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* 寸法測定結果（簡略表示） */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">寸法測定結果</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {editedData.measurements.length}容器
                      </Badge>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => setShowDimensionDetail(true)}
                        disabled={editedData.measurements.length === 0}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        詳細確認
                      </Button>
                    </div>
                  </div>
                  <CardDescription>
                    OCRで抽出された寸法データ（詳細確認ボタンで全データを表示）
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {editedData.measurements.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-sm text-muted-foreground">
                        容器番号範囲: {editedData.measurements[0]?.container_no} 
                        {editedData.measurements.length > 1 && 
                          ` ～ ${editedData.measurements[editedData.measurements.length - 1]?.container_no}`
                        }
                      </div>
                      <div className="grid grid-cols-5 gap-2 text-xs">
                        {['A', 'B', 'C', 'D', 'E'].map((dim) => {
                          const hasData = editedData.measurements.some(m => 
                            m[dim as keyof typeof m] !== null && m[dim as keyof typeof m] !== undefined
                          );
                          return (
                            <div key={dim} className="text-center">
                              <div className="font-medium">{dim}</div>
                              <Badge variant={hasData ? "default" : "secondary"} className="text-xs">
                                {hasData ? 'データあり' : '欠損'}
                              </Badge>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center p-4 text-muted-foreground">
                      <Ruler className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>寸法測定データが抽出されませんでした</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 検査結果 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">非破壊・外観・色調検査結果</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="ndt_inspection_result">非破壊検査結果</Label>
                      {getInspectionResultBadge(editedData.ndt_inspection_result)}
                    </div>
                    <Input
                      id="ndt_inspection_result"
                      value={editedData.ndt_inspection_result}
                      onChange={(e) => handleFieldChange('ndt_inspection_result', e.target.value)}
                      placeholder="例: 異常（無・有）または 無"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="appearance_inspection_result">外観検査結果</Label>
                      {getInspectionResultBadge(editedData.appearance_inspection_result)}
                    </div>
                    <Input
                      id="appearance_inspection_result"
                      value={editedData.appearance_inspection_result}
                      onChange={(e) => handleFieldChange('appearance_inspection_result', e.target.value)}
                      placeholder="例: 異常（無・有）または 無"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="color_tone_inspection_result">色調検査結果</Label>
                      {getInspectionResultBadge(editedData.color_tone_inspection_result)}
                    </div>
                    <Input
                      id="color_tone_inspection_result"
                      value={editedData.color_tone_inspection_result}
                      onChange={(e) => handleFieldChange('color_tone_inspection_result', e.target.value)}
                      placeholder="例: 異常（無・有）または 無"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* フッター: 照合・転記ボタン */}
        <div className="p-6 pt-4 border-t">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              編集が完了したら「照合・転記」ボタンで受入検査記録表に反映します
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                キャンセル
              </Button>
              <Button
                onClick={handleTransferData}
                disabled={transferring}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {transferring ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    処理中...
                  </>
                ) : (
                  <>
                    <ArrowRight className="h-4 w-4 mr-1" />
                    照合・転記
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
      
      {/* 寸法データ詳細モーダル */}
      <DimensionDetailModal
        isOpen={showDimensionDetail}
        onClose={() => setShowDimensionDetail(false)}
        measurements={editedData?.measurements || []}
        fileName={file.filename}
      />
    </Dialog>
  );
}
