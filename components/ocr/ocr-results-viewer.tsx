"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { InteractiveDocumentViewer } from './interactive-document-viewer';
import { 
  Eye, 
  EyeOff, 
  FileText, 
  Image, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Zap
} from 'lucide-react';

// 統一型定義をインポート
import {
  type OCRResult,
  type StructuredData,
  type OCRProcessingResult,
  type FileType,
  FILE_TYPE_LABELS
} from '@/lib/types/ocr';

interface OCRResultsViewerProps {
  results: OCRProcessingResult[];
  onResultUpdate?: (fileId: string, updatedData: StructuredData) => void;
}

// FILE_TYPE_LABELSは統一型定義から継承

export function OCRResultsViewer({ results, onResultUpdate }: OCRResultsViewerProps) {
  const [selectedResult, setSelectedResult] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [documentViewerOpen, setDocumentViewerOpen] = useState(false);
  const [selectedDocumentResult, setSelectedDocumentResult] = useState<OCRProcessingResult | null>(null);

  // ステータス別の統計
  const stats = {
    success: results.filter(r => r.processing_status === 'success').length,
    partial: results.filter(r => r.processing_status === 'partial').length,
    failed: results.filter(r => r.processing_status === 'failed').length,
  };

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const openDocumentViewer = (result: OCRProcessingResult) => {
    // storage_pathを追加（実際の実装では、APIから取得または結果に含める）
    const resultWithPath = {
      ...result,
      storage_path: result.storage_path || `uploads/${result.file_id}/${result.filename}`,
    };
    setSelectedDocumentResult(resultWithPath);
    setDocumentViewerOpen(true);
  };

  const closeDocumentViewer = () => {
    setDocumentViewerOpen(false);
    setSelectedDocumentResult(null);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'partial':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-200">成功</Badge>;
      case 'partial':
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-200">部分成功</Badge>;
      case 'failed':
        return <Badge variant="destructive">失敗</Badge>;
      default:
        return <Badge variant="secondary">不明</Badge>;
    }
  };

  const formatProcessingTime = (time: number) => {
    return time > 1000 ? `${(time / 1000).toFixed(1)}秒` : `${time}ms`;
  };

  if (results.length === 0) {
    return (
      <Card className="info-dense">
        <CardContent className="p-4 text-center text-muted-foreground">
          OCR処理結果がありません
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 統計サマリー */}
      <Card className="info-dense">
        <CardHeader className="p-3">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <Zap className="h-4 w-4" />
            OCR処理結果
          </CardTitle>
          <CardDescription className="text-xs-dense">
            {results.length}ファイルの処理が完了しました
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="text-center">
              <div className="text-lg font-bold text-green-600">{stats.success}</div>
              <div className="text-xs-dense">成功</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-yellow-600">{stats.partial}</div>
              <div className="text-xs-dense">部分成功</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-red-600">{stats.failed}</div>
              <div className="text-xs-dense">失敗</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 結果一覧 */}
      <div className="space-y-3">
        {results.map((result) => (
          <Card key={result.file_id} className="info-dense">
            <CardHeader className="p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {result.ocr_result.error ? (
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    result.filename.toLowerCase().includes('.png') ? (
                      <Image className="h-4 w-4 text-blue-600" />
                    ) : (
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    )
                  )}
                  <div>
                    <CardTitle className="text-sm">{result.filename}</CardTitle>
                    <CardDescription className="text-xs-dense">
                      {FILE_TYPE_LABELS[result.file_type]}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openDocumentViewer(result)}
                    className="h-8 w-8 p-0"
                    title="文書を閲覧"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  {getStatusIcon(result.processing_status)}
                  {getStatusBadge(result.processing_status)}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-3 pt-0">
              {/* 基本情報 */}
              <div className="grid grid-cols-2 gap-2 mb-3 text-xs-dense">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  処理時間: {formatProcessingTime(result.ocr_result.processing_time)}
                </div>
                <div>
                  OCR信頼度: {Math.round(result.ocr_result.confidence * 100)}%
                </div>
                <div>
                  構造化信頼度: {Math.round(result.structured_data.confidence_score * 100)}%
                </div>
              </div>

              {/* エラーメッセージ */}
              {result.error_message && (
                <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-600">
                  エラー: {result.error_message}
                </div>
              )}

              {/* 詳細表示 */}
              <Tabs defaultValue="structured" className="w-full">
                <TabsList className="grid w-full grid-cols-2 h-8">
                  <TabsTrigger value="structured" className="text-xs">構造化データ</TabsTrigger>
                  <TabsTrigger value="raw" className="text-xs">生テキスト</TabsTrigger>
                </TabsList>

                <TabsContent value="structured" className="mt-2">
                  <div className="space-y-2">
                    {/* 検査成績表のデータ */}
                    {result.file_type === 'inspection_report' && (
                      <div className="space-y-2">
                        <StructuredDataField 
                          label="製品グレード" 
                          value={result.structured_data.product_grade} 
                        />
                        <StructuredDataField 
                          label="容器番号" 
                          value={(() => {
                            // container_numbersがある場合は範囲表記を生成
                            if (Array.isArray(result.structured_data.container_numbers) && result.structured_data.container_numbers.length > 0) {
                              const numbers = result.structured_data.container_numbers
                                .map(n => parseInt(n))
                                .filter(n => !isNaN(n))
                                .sort((a, b) => a - b);
                              if (numbers.length > 1) {
                                return `${Math.min(...numbers)}～${Math.max(...numbers)}`;
                              } else if (numbers.length === 1) {
                                return numbers[0].toString();
                              }
                            }
                            return result.structured_data.container_serial_no_text || '';
                          })()} 
                        />
                        <StructuredDataField 
                          label="申告数量" 
                          value={result.structured_data.declared_quantity?.toString()} 
                        />
                        <StructuredDataField 
                          label="寸法図面番号" 
                          value={result.structured_data.dimension_drawing_no} 
                        />
                        <StructuredDataField 
                          label="組立図面番号" 
                          value={result.structured_data.assembly_drawing_no} 
                        />
                        <StructuredDataField 
                          label="非破壊検査結果" 
                          value={result.structured_data.ndt_inspection_result} 
                        />
                        <StructuredDataField 
                          label="外観検査結果" 
                          value={result.structured_data.appearance_inspection_result} 
                        />
                        <StructuredDataField 
                          label="色調検査結果" 
                          value={result.structured_data.color_tone_inspection_result} 
                        />
                        
                        {/* 寸法測定データの表示 */}
                        {result.structured_data.measurements && result.structured_data.measurements.length > 0 && (
                          <div className="mt-3">
                            <div className="text-xs font-medium mb-2">寸法測定データ:</div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {result.structured_data.measurements.map((measurement, idx) => (
                                <div key={idx} className="text-xs p-2 bg-gray-50 rounded">
                                  <div className="font-medium">容器番号: {measurement.container_no}</div>
                                  <div className="grid grid-cols-5 gap-1 mt-1 text-xs">
                                    {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map(dim => {
                                      const value = measurement[dim as keyof typeof measurement];
                                      return value && (
                                        <span key={dim}>{dim}: {value}</span>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* 旧フィールドもフォールバックとして表示 */}
                        <StructuredDataField 
                          label="製品名" 
                          value={result.structured_data.product_name} 
                        />
                        <StructuredDataField 
                          label="材質" 
                          value={result.structured_data.material} 
                        />
                        
                        {/* 仕様データの表示 */}
                        {result.structured_data.specifications && result.structured_data.specifications.length > 0 && (
                          <Collapsible>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-xs-dense p-1 h-auto">
                                <ChevronRight className="h-3 w-3" />
                                仕様データ ({result.structured_data.specifications.length}項目)
                              </Button>
                            </CollapsibleTrigger>
                            <CollapsibleContent className="space-y-1 ml-4">
                              {result.structured_data.specifications.map((spec, index) => (
                                <div key={index} className="text-xs-dense bg-muted p-2 rounded">
                                  <div><strong>項目:</strong> {spec.item}</div>
                                  <div><strong>規格:</strong> {spec.specification}</div>
                                  <div><strong>実測値:</strong> {spec.measured_value}</div>
                                </div>
                              ))}
                            </CollapsibleContent>
                          </Collapsible>
                        )}
                      </div>
                    )}

                    {/* ミルシート一覧のデータ */}
                    {result.file_type === 'mill_sheet_list' && (
                      <div className="space-y-2">
                        <StructuredDataField 
                          label="製品グレード" 
                          value={result.structured_data.product_grade} 
                        />
                        <StructuredDataField 
                          label="容器No." 
                          value={result.structured_data.container_no} 
                        />
                        <StructuredDataField 
                          label="SHELL No." 
                          value={result.structured_data.shell_no} 
                        />
                        <StructuredDataField 
                          label="SHELL FRANGE-A No." 
                          value={result.structured_data.shell_flange_a_no} 
                        />
                        <StructuredDataField 
                          label="SHELL FRANGE-B No." 
                          value={result.structured_data.shell_flange_b_no} 
                        />
                        <StructuredDataField 
                          label="COVER RING No." 
                          value={result.structured_data.cover_ring_no} 
                        />
                        
                        {/* ミルシート詳細データ配列 */}
                        {result.structured_data.mill_sheet_data && Array.isArray(result.structured_data.mill_sheet_data) && result.structured_data.mill_sheet_data.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-xs font-medium">ミルシート詳細データ ({result.structured_data.mill_sheet_data.length}件):</div>
                            <div className="max-h-40 overflow-y-auto space-y-1">
                              {result.structured_data.mill_sheet_data.map((item, index) => (
                                <div key={index} className="text-xs-dense bg-muted p-2 rounded">
                                  <div><strong>容器No:</strong> {item.container_no}</div>
                                  <div><strong>SHELL:</strong> {item.shell_no}</div>
                                  <div><strong>FLANGE-A:</strong> {item.shell_flange_a_no}</div>
                                  <div><strong>FLANGE-B:</strong> {item.shell_flange_b_no}</div>
                                  <div><strong>COVER RING:</strong> {item.cover_ring_no}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* 材料検査成績表のデータ */}
                    {result.file_type === 'material_inspection_report' && (
                      <div className="space-y-2">
                        <StructuredDataField 
                          label="作業番号" 
                          value={result.structured_data.work_number} 
                        />
                        <StructuredDataField 
                          label="材質規格" 
                          value={result.structured_data.material_specification} 
                        />
                        
                        {/* 照合用途の説明 */}
                        <div className="mt-2 p-2 bg-blue-50 rounded text-xs">
                          <div className="font-medium text-blue-800">照合項目</div>
                          <div className="text-blue-700">
                            • 作業番号: 検査記録表の製造番号との照合用<br/>
                            • 材質規格: 検査成績表の材質との照合用
                          </div>
                        </div>
                        
                        {/* 後方互換性: 旧フィールドがある場合は表示 */}
                        {(result.structured_data.product_spec || result.structured_data.part_name || result.structured_data.manufacturing_no) && (
                          <div className="mt-3 p-2 bg-gray-50 rounded">
                            <div className="text-xs font-medium mb-1 text-gray-600">旧形式データ:</div>
                            {result.structured_data.product_spec && (
                              <StructuredDataField label="Product規格" value={result.structured_data.product_spec} />
                            )}
                            {result.structured_data.part_name && (
                              <StructuredDataField label="部品名" value={result.structured_data.part_name} />
                            )}
                            {result.structured_data.manufacturing_no && (
                              <StructuredDataField label="製造番号" value={result.structured_data.manufacturing_no} />
                            )}
                          </div>
                        )}
                        
                        {/* 化学成分の表示 */}
                        {result.structured_data.chemical_composition && (
                          <div className="mt-3">
                            <div className="text-xs font-medium mb-2">化学成分:</div>
                            <div className="grid grid-cols-2 gap-1 text-xs">
                              {Object.entries(result.structured_data.chemical_composition as Record<string, any>).map(([element, value]) => 
                                value ? (
                                  <div key={element} className="p-1 bg-blue-50 rounded">
                                    <span className="font-medium">{element}:</span> {value}%
                                  </div>
                                ) : null
                              )}
                            </div>
                          </div>
                        )}
                        
                        {/* 機械的性質の表示 */}
                        {result.structured_data.mechanical_properties && (
                          <div className="mt-3">
                            <div className="text-xs font-medium mb-2">機械的性質:</div>
                            <div className="space-y-1 text-xs">
                              {result.structured_data.mechanical_properties.tensile_strength && (
                                <div className="p-1 bg-green-50 rounded">
                                  <span className="font-medium">引張強さ:</span> {result.structured_data.mechanical_properties.tensile_strength} N/mm²
                                </div>
                              )}
                              {result.structured_data.mechanical_properties.yield_strength && (
                                <div className="p-1 bg-green-50 rounded">
                                  <span className="font-medium">耐力:</span> {result.structured_data.mechanical_properties.yield_strength} N/mm²
                                </div>
                              )}
                              {result.structured_data.mechanical_properties.elongation && (
                                <div className="p-1 bg-green-50 rounded">
                                  <span className="font-medium">伸び:</span> {result.structured_data.mechanical_properties.elongation}%
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        
                        {/* 旧フィールドもフォールバックとして表示 */}
                        <StructuredDataField 
                          label="材質グレード" 
                          value={result.structured_data.material_grade} 
                        />
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="raw" className="mt-2">
                  <Textarea
                    value={result.ocr_result.extractedText || '抽出されたテキストがありません'}
                    readOnly
                    className="min-h-[200px] text-xs-dense font-mono"
                    placeholder="抽出されたテキストがここに表示されます"
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* インタラクティブ文書閲覧ダイアログ */}
      {selectedDocumentResult && (
        <InteractiveDocumentViewer
          result={selectedDocumentResult}
          isOpen={documentViewerOpen}
          onClose={closeDocumentViewer}
        />
      )}
    </div>
  );
}

function StructuredDataField({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  
  return (
    <div className="text-xs-dense">
      <span className="font-medium">{label}:</span> {value}
    </div>
  );
}
