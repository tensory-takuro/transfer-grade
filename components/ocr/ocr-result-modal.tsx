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
import { FileType, FILE_TYPE_LABELS } from '@/lib/types/ocr';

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
    file_type?: FileType;
  };
  onTransferData: (editedData: any) => void;
}

interface StructuredInspectionData {
  // システム管理
  id?: string;
  created_at?: string;
  
  // 基本情報（検査成績表）
  product_grade: string;
  file_name: string;
  container_serial_no_text: string;
  declared_quantity: number | null;
  
  // 図面情報（検査成績表）
  dimension_drawing_no: string;
  assembly_drawing_no: string;
  
  // 寸法測定結果（検査成績表）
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
  
  // 検査結果（検査成績表）
  ndt_inspection_result: string;
  appearance_inspection_result: string;
  color_tone_inspection_result: string;
  
  // ミルシート一覧項目
  container_no?: string;
  shell_no?: string;
  shell_flange_a_no?: string;
  shell_flange_b_no?: string;
  cover_ring_no?: string;
  mill_sheet_data?: any[];
  
  // 材料検査成績表項目
  work_number?: string;
  material_specification?: string;
  
  // 検査日
  inspection_date?: string;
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
        .createSignedUrl(file.storage_path, 3600);

      if (data?.signedUrl) {
        setImageUrl(data.signedUrl);
      }
    } catch (error) {
      console.error('画像URL取得エラー:', error);
    }
  };

  // 文字列から容器番号を抽出する関数
  const extractContainerNumbersFromString = (text: string): string[] => {
    console.log('=== 文字列から容器番号抽出 ===');
    console.log('入力文字列:', text);
    
    const numbers: string[] = [];
    
    // 連続する6桁数字を抽出
    const sixDigitPattern = /\d{6}/g;
    let match;
    while ((match = sixDigitPattern.exec(text)) !== null) {
      const number = match[0];
      const numValue = parseInt(number);
      // 容器番号らしい範囲をフィルタリング
      if (numValue >= 250000 && numValue <= 260000) {
        numbers.push(number);
        console.log('容器番号候補を発見:', number);
      }
    }
    
    console.log('抽出された容器番号:', numbers);
    return numbers;
  };

  // 容器番号の範囲フォーマット関数（最小値～最大値）
  const formatContainerRange = (containerNumbers: string[]): string => {
    console.log('=== 容器番号範囲フォーマット ===');
    console.log('入力配列:', containerNumbers);
    
    if (!containerNumbers || containerNumbers.length === 0) {
      console.log('空配列のため空文字を返す');
      return '';
    }
    
    // 数値として解釈できる容器番号のみをフィルタリング
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num) && num > 0)
      .sort((a, b) => a - b);
      
    console.log('数値変換後:', numericContainers);
    
    if (numericContainers.length === 0) {
      const result = containerNumbers.join(', ');
      console.log('数値変換失敗、文字列結合:', result);
      return result;
    }
    
    if (numericContainers.length === 1) {
      const result = numericContainers[0].toString();
      console.log('単一番号:', result);
      return result;
    }
    
    // 配列から最小値と最大値を取得
    const minNumber = Math.min(...numericContainers);
    const maxNumber = Math.max(...numericContainers);
    const result = `${minNumber}～${maxNumber}`;
    
    console.log(`範囲フォーマット: 最小値=${minNumber}, 最大値=${maxNumber}, 結果=${result}`);
    return result;
  };

  // 容器番号から本数を計算する関数（最小値～最大値ベース）
  const calculateQuantityFromContainers = (containerNumbers: string[]): number => {
    console.log('=== 本数計算関数 ===');
    console.log('入力配列:', containerNumbers);
    
    if (!containerNumbers || containerNumbers.length === 0) {
      console.log('空配列のため0を返す');
      return 0;
    }
    
    // 数値として解釈できる容器番号のみをフィルタリング
    const numericContainers = containerNumbers
      .map(num => parseInt(num))
      .filter(num => !isNaN(num) && num > 0)
      .sort((a, b) => a - b);
      
    console.log('数値変換後:', numericContainers);
    
    if (numericContainers.length === 0) {
      const result = containerNumbers.length;
      console.log('数値変換失敗、配列長を返す:', result);
      return result;
    }
    
    if (numericContainers.length === 1) {
      console.log('単一番号のため1を返す');
      return 1;
    }
    
    // 最小値と最大値から本数を計算
    const minNumber = Math.min(...numericContainers);
    const maxNumber = Math.max(...numericContainers);
    const result = maxNumber - minNumber + 1;
    
    console.log(`本数計算: 最大値(${maxNumber}) - 最小値(${minNumber}) + 1 = ${result}`);
    return result;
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
      container_serial_no_text: (() => {
        console.log('=== 容器番号テキスト生成（範囲優先） ===');
        console.log('safeRawData.container_numbers:', safeRawData.container_numbers);
        console.log('safeRawData.container_serial_no_text:', safeRawData.container_serial_no_text);
        console.log('safeRawData.container_serial_no:', safeRawData.container_serial_no);
        console.log('safeRawData.container_number:', safeRawData.container_number);
        
        // 優先順位1: container_numbers配列がある場合は常に範囲フォーマットを使用
        if (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0) {
          const formatted = formatContainerRange(safeRawData.container_numbers);
          console.log('container_numbers配列から範囲生成:', formatted);
          return formatted;
        }
        
        // 優先順位2: 既存のテキストから数値を抽出して範囲フォーマット
        if (safeRawData.container_serial_no_text && typeof safeRawData.container_serial_no_text === 'string') {
          const extractedNumbers = extractContainerNumbersFromString(safeRawData.container_serial_no_text);
          if (extractedNumbers.length > 1) {
            const formatted = formatContainerRange(extractedNumbers);
            console.log('既存テキストから数値抽出して範囲生成:', formatted);
            return formatted;
          } else if (extractedNumbers.length === 1) {
            console.log('単一番号のためそのまま使用:', extractedNumbers[0]);
            return extractedNumbers[0];
          }
          // 数値抽出できない場合は元のテキストを使用
          console.log('数値抽出失敗、元テキスト使用:', safeRawData.container_serial_no_text);
          return safeRawData.container_serial_no_text;
        }
        
        // 優先順位3: 単一の容器番号フィールド
        if (safeRawData.container_serial_no) {
          console.log('container_serial_no使用:', safeRawData.container_serial_no);
          return safeRawData.container_serial_no;
        }
        
        if (safeRawData.container_number) {
          console.log('container_number使用:', safeRawData.container_number);
          return safeRawData.container_number;
        }
        
        console.log('容器番号テキスト生成失敗: 空文字');
        return '';
      })(),
      declared_quantity: (() => {
        console.log('=== 本数計算ロジック ===');
        console.log('safeRawData.declared_quantity:', safeRawData.declared_quantity);
        console.log('safeRawData.quantity:', safeRawData.quantity);
        console.log('safeRawData.container_numbers:', safeRawData.container_numbers);
        
        if (safeRawData.declared_quantity) {
          console.log('declared_quantity使用:', safeRawData.declared_quantity);
          return safeRawData.declared_quantity;
        }
        
        if (safeRawData.quantity) {
          const qty = parseInt(safeRawData.quantity.toString());
          console.log('quantity使用:', qty);
          return qty;
        }
        
        if (Array.isArray(safeRawData.container_numbers) && safeRawData.container_numbers.length > 0) {
          const calculatedQty = calculateQuantityFromContainers(safeRawData.container_numbers);
          console.log('容器番号から計算:', calculatedQty);
          return calculatedQty;
        }
        
        console.log('本数計算失敗: null');
        return null;
      })(),
      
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
                                   safeRawData.color_tone_result || '',
      
      // ミルシート項目（配列データの最初の要素を使用、全データも保持）
      container_no: safeRawData.container_no || '',
      shell_no: safeRawData.shell_no || '',
      shell_flange_a_no: safeRawData.shell_flange_a_no || '',
      shell_flange_b_no: safeRawData.shell_flange_b_no || '',
      cover_ring_no: safeRawData.cover_ring_no || '',
      
      // ミルシート配列データ（全データを保持）
      mill_sheet_data: safeRawData.mill_sheet_data || null,
      
      // 材料検査項目
      work_number: safeRawData.work_number || '',
      material_specification: safeRawData.material_specification || '',
      
      // 検査日
      inspection_date: safeRawData.inspection_date || safeRawData.test_date || safeRawData.date || '',
    };
  };

  // モーダル開閉時の初期化
  useEffect(() => {
    if (isOpen && ocrResult) {
      loadImageUrl();
      const structuredData = convertToStructuredData(ocrResult.structuredData || {});
      setEditedData(structuredData);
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

  // 検査結果の判定ロジック（正常・異常で判定）
  const normalizeInspectionResult = (result: string): { text: string; status: 'normal' | 'abnormal' | 'unknown' } => {
    if (!result || typeof result !== 'string') {
      return { text: '正常', status: 'normal' };
    }
    
    const normalizedText = result.toLowerCase().trim();
    
    // 「有無」ラベルは除外
    if (normalizedText === '有無' || normalizedText === '有・無') {
      return { text: '正常', status: 'normal' };
    }
    
    // 異常を示すキーワード
    if (['有', '異常', '不良', 'ng', '×', 'fail', 'bad', '欠陥'].some(keyword => normalizedText.includes(keyword))) {
      return { text: '異常', status: 'abnormal' };
    }
    
    // 正常を示すキーワード
    if (['無', '正常', '良好', 'ok', '○', 'pass', 'good', 'なし', ''].some(keyword => normalizedText.includes(keyword))) {
      return { text: '正常', status: 'normal' };
    }
    
    // デフォルトは正常（全て無であれば無と判定）
    return { text: '正常', status: 'normal' };
  };

  // 検査結果バッジの生成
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
      
      // ファイルタイプ別のデータ抽出
      const extractTransferData = () => {
        const fileType = ocrResult.file_type || 'inspection_report';
        
        switch (fileType) {
          case 'mill_sheet_list':
            return {
              container_no: editedData.container_no,
              shell_no: editedData.shell_no,
              shell_flange_a_no: editedData.shell_flange_a_no,
              shell_flange_b_no: editedData.shell_flange_b_no,
              cover_ring_no: editedData.cover_ring_no,
              shell_manufacturing_no: editedData.shell_no,
              file_type: 'mill_sheet_list'
            };
            
          case 'material_inspection_report':
            return {
              work_number: editedData.work_number,
              material_specification: editedData.material_specification,
              file_type: 'material_inspection_report'
            };
            
          default: // 'inspection_report'
            return {
              product_grade: editedData.product_grade,
              dimension_drawing_no: editedData.dimension_drawing_no,
              assembly_drawing_no: editedData.assembly_drawing_no,
              container_serial_no_text: editedData.container_serial_no_text,
              declared_quantity: editedData.declared_quantity,
        measurements: editedData.measurements,
        ndt_inspection_result: editedData.ndt_inspection_result,
        appearance_inspection_result: editedData.appearance_inspection_result,
        color_tone_inspection_result: editedData.color_tone_inspection_result,
              inspection_date: editedData.inspection_date,
              file_type: 'inspection_report'
            };
        }
      };
      
      const finalTransferData = extractTransferData();
      
      await onTransferData(finalTransferData);
      
      toast.success('データの照合・転記が完了しました');
      onClose();
    } catch (error) {
      console.error('転記エラー:', error);
      toast.error('転記処理中にエラーが発生しました');
    } finally {
      setTransferring(false);
    }
  };

  if (!editedData) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="h-[95vh] flex flex-col" style={{ width: '1500px', maxWidth: '95vw' }}>
        <DialogHeader>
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
              {/* ファイル種別表示 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    {ocrResult.file_type ? FILE_TYPE_LABELS[ocrResult.file_type] : '未設定'}
                  </CardTitle>
                </CardHeader>
              </Card>

              {/* ファイル種別が未設定の場合の警告 */}
              {!ocrResult.file_type && (
                <Card className="border-orange-500 bg-orange-50">
                  <CardHeader>
                    <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      ファイル種別が未設定です
                    </CardTitle>
                    <CardDescription className="text-orange-600">
                      正しいOCR結果を表示するため、ファイルアップロード時にファイル種別を選択してください。
                    </CardDescription>
                  </CardHeader>
                </Card>
              )}

              {/* 検査成績表の場合 */}
              {(ocrResult.file_type === 'inspection_report') && (
                <>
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
                          <Label htmlFor="inspection_date">検査日</Label>
                      <Input
                            id="inspection_date"
                            type="date"
                            value={editedData.inspection_date || ''}
                            onChange={(e) => handleFieldChange('inspection_date' as any, e.target.value)}
                            placeholder="検査実施日"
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
                          className="font-mono text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="assembly_drawing_no">組立・部品図番号</Label>
                    <Input
                      id="assembly_drawing_no"
                      value={editedData.assembly_drawing_no}
                      onChange={(e) => handleFieldChange('assembly_drawing_no', e.target.value)}
                      placeholder="例: LQZ-A06NC2010B-00 REV.G"
                          className="font-mono text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

                  {/* 寸法測定結果（表示専用・編集不可） */}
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
                            詳細表示
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {editedData.measurements.length > 0 ? (
                        <div className="text-center py-4 text-muted-foreground">
                          <div className="text-sm">
                            寸法測定データが抽出されました
                      </div>
                          <div className="text-xs mt-1">
                            詳細は「詳細表示」ボタンから確認できます
                      </div>
                    </div>
                  ) : (
                        <div className="text-center py-4 text-muted-foreground">
                          寸法測定データが見つかりませんでした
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
                        <Textarea
                      id="ndt_inspection_result"
                      value={editedData.ndt_inspection_result}
                      onChange={(e) => handleFieldChange('ndt_inspection_result', e.target.value)}
                          placeholder="例: 異常なし または 有"
                    />
                  </div>
                      
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="appearance_inspection_result">外観検査結果</Label>
                      {getInspectionResultBadge(editedData.appearance_inspection_result)}
                    </div>
                        <Textarea
                      id="appearance_inspection_result"
                      value={editedData.appearance_inspection_result}
                      onChange={(e) => handleFieldChange('appearance_inspection_result', e.target.value)}
                          placeholder="例: 異常なし または 有"
                    />
                  </div>
                      
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label htmlFor="color_tone_inspection_result">色調検査結果</Label>
                      {getInspectionResultBadge(editedData.color_tone_inspection_result)}
                    </div>
                        <Textarea
                      id="color_tone_inspection_result"
                      value={editedData.color_tone_inspection_result}
                      onChange={(e) => handleFieldChange('color_tone_inspection_result', e.target.value)}
                          placeholder="例: 異常なし または 有"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}

              {/* ミルシート一覧の場合 */}
              {ocrResult.file_type === 'mill_sheet_list' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">ミルシート情報</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* グレード情報（照合項目） */}
                    <div>
                      <Label htmlFor="product_grade" className="text-sm font-medium">
                        製品グレード <Badge variant="secondary" className="ml-2">照合項目</Badge>
                      </Label>
                      <Input
                        id="product_grade"
                        value={editedData.product_grade || ''}
                        onChange={(e) => handleFieldChange('product_grade' as any, e.target.value)}
                        placeholder="例: NM-810FC, A5052TD-H32, SUS304"
                        className="bg-gray-50"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="container_no">容器No.</Label>
                        <Input
                          id="container_no"
                          value={editedData.container_no || ''}
                          onChange={(e) => handleFieldChange('container_no' as any, e.target.value)}
                          placeholder="例: 252296"
                        />
                      </div>
                      <div>
                        <Label htmlFor="shell_no">SHELL No. <Badge variant="outline" className="ml-1">転記項目</Badge></Label>
                        <Input
                          id="shell_no"
                          value={editedData.shell_no || ''}
                          onChange={(e) => handleFieldChange('shell_no' as any, e.target.value)}
                          placeholder="例: 680173"
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="shell_flange_a_no">SHELL FRANGE-A No. <Badge variant="outline" className="ml-1">転記項目</Badge></Label>
                        <Input
                          id="shell_flange_a_no"
                          value={editedData.shell_flange_a_no || ''}
                          onChange={(e) => handleFieldChange('shell_flange_a_no' as any, e.target.value)}
                          placeholder="例: 063-19234"
                        />
                      </div>
                      <div>
                        <Label htmlFor="shell_flange_b_no">SHELL FRANGE-B No. <Badge variant="outline" className="ml-1">転記項目</Badge></Label>
                        <Input
                          id="shell_flange_b_no"
                          value={editedData.shell_flange_b_no || ''}
                          onChange={(e) => handleFieldChange('shell_flange_b_no' as any, e.target.value)}
                          placeholder="例: 063-19235"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="cover_ring_no">COVER RING No. <Badge variant="outline" className="ml-1">転記項目</Badge></Label>
                      <Input
                        id="cover_ring_no"
                        value={editedData.cover_ring_no || ''}
                        onChange={(e) => handleFieldChange('cover_ring_no' as any, e.target.value)}
                        placeholder="例: 063-19234"
                      />
                    </div>
                    
                    {/* ミルシート配列データの表示 */}
                    {editedData.mill_sheet_data && editedData.mill_sheet_data.length > 0 && (
                      <div className="mt-4">
                        <Label>抽出されたミルシートデータ ({editedData.mill_sheet_data.length}件)</Label>
                        <div className="max-h-40 overflow-y-auto border rounded p-2 bg-gray-50">
                          {editedData.mill_sheet_data.map((item: any, index: number) => (
                            <div key={index} className="text-xs mb-2 p-2 bg-white rounded border">
                              <div className="grid grid-cols-2 gap-1">
                                <span><strong>容器No:</strong> {item.container_no}</span>
                                <span><strong>SHELL:</strong> {item.shell_no}</span>
                                <span><strong>FRANGE-A:</strong> {item.shell_flange_a_no}</span>
                                <span><strong>FRANGE-B:</strong> {item.shell_flange_b_no}</span>
                                <span className="col-span-2"><strong>COVER RING:</strong> {item.cover_ring_no}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 材料検査成績表の場合 */}
              {ocrResult.file_type === 'material_inspection_report' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">材料検査情報</CardTitle>
                    <CardDescription className="text-sm text-muted-foreground">
                      作業番号と規格の2項目のみを抽出し、照合処理で使用されます
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <Label htmlFor="work_number" className="text-sm font-medium">
                        作業番号 <Badge variant="outline" className="ml-2">照合用</Badge>
                      </Label>
                      <Input
                        id="work_number"
                        value={editedData.work_number || ''}
                        onChange={(e) => handleFieldChange('work_number' as any, e.target.value)}
                        placeholder="例: 680173, LOT-001234, W-2024-001"
                        className="bg-blue-50"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        検査記録表の製造番号との照合に使用
                      </p>
                    </div>
                    
                    <div>
                      <Label htmlFor="material_specification" className="text-sm font-medium">
                        材質規格 <Badge variant="outline" className="ml-2">照合用</Badge>
                      </Label>
                      <Input
                        id="material_specification"
                        value={editedData.material_specification || ''}
                        onChange={(e) => handleFieldChange('material_specification' as any, e.target.value)}
                        placeholder="例: SUS304, A5052TD-H32, NM-810FC"
                        className="bg-blue-50"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        検査成績表の材質との照合に使用
                      </p>
                    </div>
                </CardContent>
              </Card>
              )}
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

