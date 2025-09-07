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

// 統一型定義をインポート
import {
  type OCRResult,
  type StructuredData,
  type OCRProcessingResult,
  type FileType
} from '@/lib/types/ocr';

// インタラクティブビューワー固有の拡張型
interface ExtendedOCRResult extends OCRResult {
  // 座標情報を追加（実際のOCRでは位置情報も取得可能）
  textBlocks?: Array<{
    text: string;
    confidence: number;
    bbox: { x: number; y: number; width: number; height: number };
  }>;
}

interface ExtendedStructuredData extends StructuredData {
  // 各フィールドの位置情報を追加
  fieldPositions?: Record<string, { x: number; y: number; width: number; height: number }>;
}

interface ExtendedOCRProcessingResult extends Omit<OCRProcessingResult, 'ocr_result' | 'structured_data'> {
  ocr_result: ExtendedOCRResult;
  structured_data: ExtendedStructuredData;
}

interface InteractiveDocumentViewerProps {
  result: ExtendedOCRProcessingResult;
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
            
            {/* ファイルタイプ別フィールド表示 */}
            {result.file_type === 'inspection_report' && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">検査成績表データ</h4>
                
                {data.product_grade && (
                  <FieldButton
                    label="製品グレード"
                    value={data.product_grade}
                    fieldName="product_grade"
                    isHighlighted={highlightedField === 'product_grade'}
                    onClick={() => handleFieldClick('product_grade', data.product_grade)}
                  />
                )}
                
                {data.container_serial_no_text && (
                  <FieldButton
                    label="容器番号"
                    value={data.container_serial_no_text}
                    fieldName="container_serial_no_text"
                    isHighlighted={highlightedField === 'container_serial_no_text'}
                    onClick={() => handleFieldClick('container_serial_no_text', data.container_serial_no_text)}
                  />
                )}
                
                {data.declared_quantity && (
                  <FieldButton
                    label="申告数量"
                    value={data.declared_quantity.toString()}
                    fieldName="declared_quantity"
                    isHighlighted={highlightedField === 'declared_quantity'}
                    onClick={() => handleFieldClick('declared_quantity', data.declared_quantity?.toString())}
                  />
                )}
                
                {data.dimension_drawing_no && (
                  <FieldButton
                    label="寸法図面番号"
                    value={data.dimension_drawing_no}
                    fieldName="dimension_drawing_no"
                    isHighlighted={highlightedField === 'dimension_drawing_no'}
                    onClick={() => handleFieldClick('dimension_drawing_no', data.dimension_drawing_no)}
                  />
                )}
                
                {data.assembly_drawing_no && (
                  <FieldButton
                    label="組立図面番号"
                    value={data.assembly_drawing_no}
                    fieldName="assembly_drawing_no"
                    isHighlighted={highlightedField === 'assembly_drawing_no'}
                    onClick={() => handleFieldClick('assembly_drawing_no', data.assembly_drawing_no)}
                  />
                )}
                
                {data.ndt_inspection_result && (
                  <FieldButton
                    label="非破壊検査結果"
                    value={data.ndt_inspection_result}
                    fieldName="ndt_inspection_result"
                    isHighlighted={highlightedField === 'ndt_inspection_result'}
                    onClick={() => handleFieldClick('ndt_inspection_result', data.ndt_inspection_result)}
                  />
                )}
                
                {data.appearance_inspection_result && (
                  <FieldButton
                    label="外観検査結果"
                    value={data.appearance_inspection_result}
                    fieldName="appearance_inspection_result"
                    isHighlighted={highlightedField === 'appearance_inspection_result'}
                    onClick={() => handleFieldClick('appearance_inspection_result', data.appearance_inspection_result)}
                  />
                )}
                
                {data.color_tone_inspection_result && (
                  <FieldButton
                    label="色調検査結果"
                    value={data.color_tone_inspection_result}
                    fieldName="color_tone_inspection_result"
                    isHighlighted={highlightedField === 'color_tone_inspection_result'}
                    onClick={() => handleFieldClick('color_tone_inspection_result', data.color_tone_inspection_result)}
                  />
                )}
              </div>
            )}
            
            {result.file_type === 'mill_sheet_list' && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">ミルシート一覧データ</h4>
                
                {data.container_no && (
                  <FieldButton
                    label="容器No."
                    value={data.container_no}
                    fieldName="container_no"
                    isHighlighted={highlightedField === 'container_no'}
                    onClick={() => handleFieldClick('container_no', data.container_no)}
                  />
                )}
                
                {data.shell_no && (
                  <FieldButton
                    label="SHELL No."
                    value={data.shell_no}
                    fieldName="shell_no"
                    isHighlighted={highlightedField === 'shell_no'}
                    onClick={() => handleFieldClick('shell_no', data.shell_no)}
                  />
                )}
                
                {data.shell_flange_a_no && (
                  <FieldButton
                    label="SHELL FRANGE-A No."
                    value={data.shell_flange_a_no}
                    fieldName="shell_flange_a_no"
                    isHighlighted={highlightedField === 'shell_flange_a_no'}
                    onClick={() => handleFieldClick('shell_flange_a_no', data.shell_flange_a_no)}
                  />
                )}
                
                {data.shell_flange_b_no && (
                  <FieldButton
                    label="SHELL FRANGE-B No."
                    value={data.shell_flange_b_no}
                    fieldName="shell_flange_b_no"
                    isHighlighted={highlightedField === 'shell_flange_b_no'}
                    onClick={() => handleFieldClick('shell_flange_b_no', data.shell_flange_b_no)}
                  />
                )}
                
                {data.cover_ring_no && (
                  <FieldButton
                    label="COVER RING No."
                    value={data.cover_ring_no}
                    fieldName="cover_ring_no"
                    isHighlighted={highlightedField === 'cover_ring_no'}
                    onClick={() => handleFieldClick('cover_ring_no', data.cover_ring_no)}
                  />
                )}
              </div>
            )}
            
            {result.file_type === 'material_inspection_report' && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">材料検査成績表データ</h4>
                
                {data.product_spec && (
                  <FieldButton
                    label="Product規格"
                    value={data.product_spec}
                    fieldName="product_spec"
                    isHighlighted={highlightedField === 'product_spec'}
                    onClick={() => handleFieldClick('product_spec', data.product_spec)}
                  />
                )}
                
                {data.part_name && (
                  <FieldButton
                    label="部品名"
                    value={data.part_name}
                    fieldName="part_name"
                    isHighlighted={highlightedField === 'part_name'}
                    onClick={() => handleFieldClick('part_name', data.part_name)}
                  />
                )}
                
                {data.manufacturing_no && (
                  <FieldButton
                    label="製造番号"
                    value={data.manufacturing_no}
                    fieldName="manufacturing_no"
                    isHighlighted={highlightedField === 'manufacturing_no'}
                    onClick={() => handleFieldClick('manufacturing_no', data.manufacturing_no)}
                  />
                )}
                
                {/* 化学成分の表示 */}
                {data.chemical_composition && (
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">化学成分:</div>
                    {Object.entries(data.chemical_composition as any).map(([element, value]: [string, any]) => (
                      value && (
                        <FieldButton
                          key={element}
                          label={`${element}`}
                          value={`${value}%`}
                          fieldName={`chemical_${element}`}
                          isHighlighted={highlightedField === `chemical_${element}`}
                          onClick={() => handleFieldClick(`chemical_${element}`, `${value}%`)}
                        />
                      )
                    ))}
                  </div>
                )}
                
                {/* 機械的性質の表示 */}
                {data.mechanical_properties && (
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">機械的性質:</div>
                    {data.mechanical_properties.tensile_strength && (
                      <FieldButton
                        label="引張強さ"
                        value={`${data.mechanical_properties.tensile_strength} N/mm²`}
                        fieldName="tensile_strength"
                        isHighlighted={highlightedField === 'tensile_strength'}
                        onClick={() => handleFieldClick('tensile_strength', `${data.mechanical_properties?.tensile_strength} N/mm²`)}
                      />
                    )}
                    {data.mechanical_properties.yield_strength && (
                      <FieldButton
                        label="耐力"
                        value={`${data.mechanical_properties.yield_strength} N/mm²`}
                        fieldName="yield_strength"
                        isHighlighted={highlightedField === 'yield_strength'}
                        onClick={() => handleFieldClick('yield_strength', `${data.mechanical_properties?.yield_strength} N/mm²`)}
                      />
                    )}
                    {data.mechanical_properties.elongation && (
                      <FieldButton
                        label="伸び"
                        value={`${data.mechanical_properties.elongation}%`}
                        fieldName="elongation"
                        isHighlighted={highlightedField === 'elongation'}
                        onClick={() => handleFieldClick('elongation', `${data.mechanical_properties?.elongation}%`)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
            
            {/* フォールバックフィールド */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-muted-foreground">その他の情報</h4>
              
              {data.grade && (
                <FieldButton
                  label="グレード"
                  value={data.grade}
                  fieldName="grade"
                  isHighlighted={highlightedField === 'grade'}
                  onClick={() => handleFieldClick('grade', data.grade)}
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
