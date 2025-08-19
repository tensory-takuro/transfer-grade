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
  storage_path?: string; // ファイルのストレージパス
}

interface OCRResultsViewerProps {
  results: OCRProcessingResult[];
  onResultUpdate?: (fileId: string, updatedData: StructuredData) => void;
}

const FILE_TYPE_LABELS = {
  inspection_report: '検査成績表',
  mill_sheet_list: 'ミルシート一覧',
  material_inspection_report: '材料検査成績表',
};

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
                          label="グレード" 
                          value={result.structured_data.grade} 
                        />
                        <StructuredDataField 
                          label="容器番号" 
                          value={result.structured_data.container_numbers?.join(', ')} 
                        />
                        <StructuredDataField 
                          label="数量" 
                          value={result.structured_data.quantity?.toString()} 
                        />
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
                          label="グレード" 
                          value={result.structured_data.mill_sheet_grade} 
                        />
                        {result.structured_data.mill_sheet_containers && result.structured_data.mill_sheet_containers.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-xs font-medium">部品情報:</div>
                            {result.structured_data.mill_sheet_containers.map((container, index) => (
                              <div key={index} className="text-xs-dense bg-muted p-2 rounded">
                                <div><strong>容器No:</strong> {container.certificate_no}</div>
                                <div><strong>部品種別:</strong> {container.part_type}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 材料検査成績表のデータ */}
                    {result.file_type === 'material_inspection_report' && (
                      <div className="space-y-2">
                        <StructuredDataField 
                          label="材質" 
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
