"use client";

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  Eye, 
  FileText, 
  Image as ImageIcon, 
  ZoomIn, 
  ZoomOut, 
  RotateCw,
  Download,
  X,
  MapPin
} from 'lucide-react';

interface OCRResult {
  extractedText: string;
  confidence: number;
  processing_time: number;
  error?: string;
  // 座標情報を追加（実際のOCRでは位置情報も取得可能）
  textBlocks?: Array<{
    text: string;
    confidence: number;
    bbox: { x: number; y: number; width: number; height: number };
  }>;
}

interface StructuredData {
  grade?: string;
  container_numbers?: string[];
  quantity?: number;
  product_name?: string;
  material?: string;
  issue_date?: string;
  confidence_score: number;
  extraction_timestamp: string;
  // 各フィールドの位置情報を追加
  fieldPositions?: Record<string, { x: number; y: number; width: number; height: number }>;
}

interface OCRProcessingResult {
  file_id: string;
  filename: string;
  file_type: 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
  ocr_result: OCRResult;
  structured_data: StructuredData;
  processing_status: 'success' | 'partial' | 'failed';
  storage_path?: string; // ファイルのパス
}

interface InteractiveDocumentViewerProps {
  result: OCRProcessingResult;
  isOpen: boolean;
  onClose: () => void;
}

export function InteractiveDocumentViewer({ 
  result, 
  isOpen, 
  onClose 
}: InteractiveDocumentViewerProps) {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [highlightedField, setHighlightedField] = useState<string | null>(null);
  const [documentUrl, setDocumentUrl] = useState<string>('');
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageLoading, setImageLoading] = useState(true);

  // ファイルURLの取得
  useEffect(() => {
    if (isOpen && result.storage_path) {
      // Supabase Storage URLを生成
      const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const bucketName = 'documents';
      const fullUrl = `${baseUrl}/storage/v1/object/public/${bucketName}/${result.storage_path}`;
      setDocumentUrl(fullUrl);
    }
  }, [isOpen, result.storage_path]);

  const handleFieldClick = (fieldName: string, value: string | undefined) => {
    if (!value) return;
    
    setHighlightedField(fieldName);
    
    // 3秒後にハイライトを解除
    setTimeout(() => {
      setHighlightedField(null);
    }, 3000);
  };

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.2, 3));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev - 0.2, 0.5));
  };

  const handleRotate = () => {
    setRotation(prev => (prev + 90) % 360);
  };

  const getHighlightPosition = (fieldName: string) => {
    // 実際の実装では、OCR結果から位置情報を取得
    // ここではモック位置情報を使用
    const mockPositions: Record<string, { x: number; y: number; width: number; height: number }> = {
      grade: { x: 10, y: 15, width: 15, height: 5 },
      container_numbers: { x: 30, y: 20, width: 20, height: 8 },
      quantity: { x: 60, y: 25, width: 10, height: 5 },
      product_name: { x: 10, y: 40, width: 40, height: 6 },
      material: { x: 10, y: 50, width: 25, height: 5 },
      issue_date: { x: 60, y: 10, width: 20, height: 5 },
    };

    return mockPositions[fieldName] || null;
  };

  const renderHighlightOverlay = () => {
    if (!highlightedField) return null;

    const position = getHighlightPosition(highlightedField);
    if (!position) return null;

    return (
      <div
        className="absolute border-2 border-red-500 bg-red-500 bg-opacity-20 pointer-events-none animate-pulse"
        style={{
          left: `${position.x}%`,
          top: `${position.y}%`,
          width: `${position.width}%`,
          height: `${position.height}%`,
          transform: `rotate(${rotation}deg)`,
        }}
      />
    );
  };

  const renderStructuredDataPanel = () => {
    const data = result.structured_data;
    
    return (
      <ScrollArea className="h-full">
        <div className="p-4 space-y-4">
          <div className="space-y-3">
            <h3 className="font-semibold text-lg">抽出データ</h3>
            
            {/* 基本情報 */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-muted-foreground">基本情報</h4>
              
              {data.grade && (
                <FieldButton
                  label="グレード"
                  value={data.grade}
                  fieldName="grade"
                  isHighlighted={highlightedField === 'grade'}
                  onClick={() => handleFieldClick('grade', data.grade)}
                />
              )}
              
              {data.container_numbers && data.container_numbers.length > 0 && (
                <FieldButton
                  label="容器番号"
                  value={data.container_numbers.join(', ')}
                  fieldName="container_numbers"
                  isHighlighted={highlightedField === 'container_numbers'}
                  onClick={() => handleFieldClick('container_numbers', data.container_numbers?.join(', '))}
                />
              )}
              
              {data.quantity && (
                <FieldButton
                  label="数量"
                  value={data.quantity.toString()}
                  fieldName="quantity"
                  isHighlighted={highlightedField === 'quantity'}
                  onClick={() => handleFieldClick('quantity', data.quantity?.toString())}
                />
              )}
              
              {data.product_name && (
                <FieldButton
                  label="製品名"
                  value={data.product_name}
                  fieldName="product_name"
                  isHighlighted={highlightedField === 'product_name'}
                  onClick={() => handleFieldClick('product_name', data.product_name)}
                />
              )}
              
              {data.material && (
                <FieldButton
                  label="材質"
                  value={data.material}
                  fieldName="material"
                  isHighlighted={highlightedField === 'material'}
                  onClick={() => handleFieldClick('material', data.material)}
                />
              )}
              
              {data.issue_date && (
                <FieldButton
                  label="発行日"
                  value={data.issue_date}
                  fieldName="issue_date"
                  isHighlighted={highlightedField === 'issue_date'}
                  onClick={() => handleFieldClick('issue_date', data.issue_date)}
                />
              )}
            </div>

            {/* 信頼度情報 */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-muted-foreground">信頼度</h4>
              <div className="text-sm">
                <div className="flex justify-between">
                  <span>OCR信頼度:</span>
                  <Badge variant={result.ocr_result.confidence > 0.8 ? 'default' : 'secondary'}>
                    {Math.round(result.ocr_result.confidence * 100)}%
                  </Badge>
                </div>
                <div className="flex justify-between mt-1">
                  <span>構造化信頼度:</span>
                  <Badge variant={data.confidence_score > 0.8 ? 'default' : 'secondary'}>
                    {Math.round(data.confidence_score * 100)}%
                  </Badge>
                </div>
              </div>
            </div>

            {/* 使用方法のヒント */}
            <div className="mt-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <h4 className="font-medium text-sm text-blue-800 mb-2">
                <MapPin className="h-4 w-4 inline mr-1" />
                使用方法
              </h4>
              <p className="text-xs text-blue-700">
                右側のデータ項目をクリックすると、左側の文書でその項目がどこから読み取られたかがハイライト表示されます。
              </p>
            </div>
          </div>
        </div>
      </ScrollArea>
    );
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-7xl w-full h-[90vh] p-0">
        <DialogHeader className="p-4 border-b">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold">
              {result.filename} - OCR結果閲覧
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {result.file_type === 'inspection_report' ? '検査成績表' :
                 result.file_type === 'mill_sheet_list' ? 'ミルシート一覧' : '材料検査成績表'}
              </Badge>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex h-full">
          {/* 左側: 文書表示 */}
          <div className="flex-1 flex flex-col border-r">
            {/* ツールバー */}
            <div className="p-2 border-b bg-muted/50 flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={handleZoomIn}>
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={handleZoomOut}>
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={handleRotate}>
                <RotateCw className="h-4 w-4" />
              </Button>
              <div className="text-sm text-muted-foreground">
                {Math.round(scale * 100)}%
              </div>
            </div>

            {/* 文書表示エリア */}
            <div className="flex-1 overflow-auto bg-gray-100 relative">
              <div className="flex items-center justify-center min-h-full p-4">
                {documentUrl && (
                  <div className="relative">
                    <img
                      ref={imageRef}
                      src={documentUrl}
                      alt={result.filename}
                      className="max-w-full h-auto shadow-lg"
                      style={{
                        transform: `scale(${scale}) rotate(${rotation}deg)`,
                        transformOrigin: 'center',
                      }}
                      onLoad={() => setImageLoading(false)}
                      onError={() => {
                        setImageLoading(false);
                        console.error('Failed to load document image');
                      }}
                    />
                    {renderHighlightOverlay()}
                  </div>
                )}
                
                {imageLoading && (
                  <div className="text-center text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-2" />
                    <p>文書を読み込み中...</p>
                  </div>
                )}

                {!documentUrl && !imageLoading && (
                  <div className="text-center text-muted-foreground bg-gray-50 border-2 border-dashed border-gray-300 p-8 rounded-lg">
                    <FileText className="h-16 w-16 mx-auto mb-4" />
                    <p className="text-lg mb-2">文書のプレビューが利用できません</p>
                    <p className="text-sm">
                      {result.filename}
                    </p>
                    <p className="text-xs mt-2">
                      ※ 右側の抽出データをクリックして内容を確認してください
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 右側: 抽出データ */}
          <div className="w-80 flex flex-col">
            {renderStructuredDataPanel()}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface FieldButtonProps {
  label: string;
  value: string;
  fieldName: string;
  isHighlighted: boolean;
  onClick: () => void;
}

function FieldButton({ label, value, fieldName, isHighlighted, onClick }: FieldButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-2 rounded border transition-colors duration-200 ${
        isHighlighted 
          ? 'bg-red-50 border-red-300 shadow-sm' 
          : 'bg-white border-gray-200 hover:bg-gray-50'
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="font-medium text-sm">{label}</div>
          <div className="text-sm text-muted-foreground truncate">{value}</div>
        </div>
        <MapPin className={`h-4 w-4 ${isHighlighted ? 'text-red-500' : 'text-gray-400'}`} />
      </div>
    </button>
  );
}
