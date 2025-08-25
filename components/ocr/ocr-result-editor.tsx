"use client";

import { useState } from 'react';
// 統一型定義をインポート
import {
  type OCRResult,
  type StructuredData,
  type OCRProcessingResult,
  type FileType
} from '@/lib/types/ocr';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { supabase } from '@/lib/supabase/client';
import { 
  Eye, 
  Edit3, 
  Save, 
  Brain, 
  FileText, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  ArrowRight,
  Undo2
} from 'lucide-react';



// 統一型定義をインポート
import {
  type OCRResult,
  type StructuredData,
  type OCRProcessingResult,
  type FileType
} from '@/lib/types/ocr';
}

interface OCRResultEditorProps {
  results: OCRProcessingResult[];
  onResultsUpdate: (updatedResults: OCRProcessingResult[]) => void;
  onLLMProcessStart: (results: OCRProcessingResult[]) => void;
}

export function OCRResultEditor({ 
  results, 
  onResultsUpdate, 
  onLLMProcessStart 
}: OCRResultEditorProps) {
  const { user } = useAuth();
  const [editingResults, setEditingResults] = useState<Record<string, boolean>>({});
  const [editedTexts, setEditedTexts] = useState<Record<string, string>>({});
  const [editedStructuredData, setEditedStructuredData] = useState<Record<string, StructuredData>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  // 編集モードの開始
  const startEditing = (fileId: string, result: OCRProcessingResult) => {
    setEditingResults(prev => ({ ...prev, [fileId]: true }));
    setEditedTexts(prev => ({ 
      ...prev, 
      [fileId]: result.ocr_result.extractedText 
    }));
    setEditedStructuredData(prev => ({
      ...prev,
      [fileId]: { ...result.structured_data }
    }));
  };

  // 編集のキャンセル
  const cancelEditing = (fileId: string) => {
    setEditingResults(prev => ({ ...prev, [fileId]: false }));
    setEditedTexts(prev => {
      const newState = { ...prev };
      delete newState[fileId];
      return newState;
    });
    setEditedStructuredData(prev => {
      const newState = { ...prev };
      delete newState[fileId];
      return newState;
    });
  };

  // 構造化データの更新
  const updateStructuredField = (fileId: string, field: string, value: any) => {
    setEditedStructuredData(prev => ({
      ...prev,
      [fileId]: {
        ...prev[fileId],
        [field]: value
      }
    }));
  };

  // 変更の保存
  const saveChanges = async (fileId: string) => {
    if (!user) {
      toast.error('認証が必要です');
      return;
    }

    setSaving(prev => ({ ...prev, [fileId]: true }));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      const editedText = editedTexts[fileId];
      const editedData = editedStructuredData[fileId];

      // データベースに保存
      const { error } = await supabase
        .from('uploaded_files')
        .update({
          ocr_extracted_data: {
            ...editedData,
            extracted_text: editedText,
            edited_at: new Date().toISOString(),
            edited_by: user.id,
          },
          updated_at: new Date().toISOString(),
        })
        .eq('id', fileId);

      if (error) {
        throw new Error('データの保存に失敗しました: ' + error.message);
      }

      // ローカル状態の更新
      const updatedResults = results.map(result => {
        if (result.file_id === fileId) {
          return {
            ...result,
            ocr_result: {
              ...result.ocr_result,
              extractedText: editedText,
            },
            structured_data: editedData,
          };
        }
        return result;
      });

      onResultsUpdate(updatedResults);
      setEditingResults(prev => ({ ...prev, [fileId]: false }));
      
      toast.success('変更を保存しました');

    } catch (error) {
      console.error('保存エラー:', error);
      toast.error(error instanceof Error ? error.message : '保存に失敗しました');
    } finally {
      setSaving(prev => ({ ...prev, [fileId]: false }));
    }
  };

  // LLM処理の開始
  const startLLMProcessing = () => {
    const updatedResults = results.map(result => {
      const editedText = editedTexts[result.file_id];
      const editedData = editedStructuredData[result.file_id];
      
      if (editedText || editedData) {
        return {
          ...result,
          ocr_result: {
            ...result.ocr_result,
            extractedText: editedText || result.ocr_result.extractedText,
          },
          structured_data: editedData || result.structured_data,
        };
      }
      return result;
    });

    onLLMProcessStart(updatedResults);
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
        return <Badge className="bg-green-100 text-green-800">成功</Badge>;
      case 'partial':
        return <Badge className="bg-yellow-100 text-yellow-800">部分成功</Badge>;
      case 'failed':
        return <Badge variant="destructive">失敗</Badge>;
      default:
        return <Badge variant="secondary">不明</Badge>;
    }
  };

  if (results.length === 0) {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          OCR処理結果がありません。
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <Card className="border-green-200 bg-green-50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-green-800">
            <CheckCircle className="h-5 w-5" />
            OCR処理完了 - 結果確認・編集
          </CardTitle>
          <CardDescription className="text-green-700">
            OCR結果を確認し、必要に応じて編集してからLLM検証に進んでください
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center justify-between">
            <div className="text-sm text-green-700">
              {results.length}ファイルの処理が完了しました
            </div>
            <Button 
              onClick={startLLMProcessing}
              className="bg-green-600 hover:bg-green-700"
            >
              <Brain className="h-4 w-4 mr-2" />
              LLM検証を開始
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 結果一覧 */}
      {results.map((result) => (
        <Card key={result.file_id} className="border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-blue-600" />
                <div>
                  <CardTitle className="text-lg">{result.filename}</CardTitle>
                  <CardDescription>
                    {result.file_type === 'inspection_report' ? '検査成績表' :
                     result.file_type === 'mill_sheet_list' ? 'ミルシート一覧' : '材料検査成績表'}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {getStatusIcon(result.processing_status)}
                {getStatusBadge(result.processing_status)}
                <Badge variant="outline">
                  信頼度: {Math.round(result.ocr_result.confidence * 100)}%
                </Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <Tabs defaultValue="structured" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="structured">構造化データ</TabsTrigger>
                <TabsTrigger value="raw">抽出テキスト</TabsTrigger>
              </TabsList>

              {/* 構造化データタブ */}
              <TabsContent value="structured" className="space-y-3 mt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium">抽出された構造化データ</h4>
                  {!editingResults[result.file_id] ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startEditing(result.file_id, result)}
                    >
                      <Edit3 className="h-4 w-4 mr-2" />
                      編集
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => cancelEditing(result.file_id)}
                      >
                        <Undo2 className="h-4 w-4 mr-2" />
                        キャンセル
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => saveChanges(result.file_id)}
                        disabled={saving[result.file_id]}
                      >
                        <Save className="h-4 w-4 mr-2" />
                        保存
                      </Button>
                    </div>
                  )}
                </div>

                {/* ファイルタイプ別フィールド編集 */}
                {result.file_type === 'inspection_report' && (
                  <div className="grid grid-cols-2 gap-4">
                    {['product_grade', 'container_serial_no_text', 'declared_quantity', 'dimension_drawing_no', 'assembly_drawing_no', 'ndt_inspection_result', 'appearance_inspection_result', 'color_tone_inspection_result'].map((field) => {
                      const label = {
                        product_grade: '製品グレード',
                        container_serial_no_text: '容器番号',
                        declared_quantity: '申告数量',
                        dimension_drawing_no: '寸法図面番号',
                        assembly_drawing_no: '組立図面番号',
                        ndt_inspection_result: '非破壊検査結果',
                        appearance_inspection_result: '外観検査結果',
                        color_tone_inspection_result: '色調検査結果',
                      }[field];

                      const currentValue = editingResults[result.file_id] 
                        ? editedStructuredData[result.file_id]?.[field] || ''
                        : result.structured_data[field] || '';

                      return (
                        <div key={field} className="space-y-1">
                          <label className="text-sm font-medium">{label}</label>
                          {editingResults[result.file_id] ? (
                            <Textarea
                              value={currentValue}
                              onChange={(e) => updateStructuredField(result.file_id, field, e.target.value)}
                              className="min-h-[40px] text-sm"
                              placeholder={`${label}を入力...`}
                            />
                          ) : (
                            <div className="p-2 bg-gray-50 rounded border min-h-[40px] text-sm">
                              {currentValue || '未抽出'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {result.file_type === 'mill_sheet_list' && (
                  <div className="grid grid-cols-2 gap-4">
                    {['container_no', 'shell_no', 'shell_flange_a_no', 'shell_flange_b_no', 'cover_ring_no'].map((field) => {
                      const label = {
                        container_no: '容器No.',
                        shell_no: 'SHELL No.',
                        shell_flange_a_no: 'SHELL FRANGE-A No.',
                        shell_flange_b_no: 'SHELL FRANGE-B No.',
                        cover_ring_no: 'COVER RING No.',
                      }[field];

                      const currentValue = editingResults[result.file_id] 
                        ? editedStructuredData[result.file_id]?.[field] || ''
                        : result.structured_data[field] || '';

                      return (
                        <div key={field} className="space-y-1">
                          <label className="text-sm font-medium">{label}</label>
                          {editingResults[result.file_id] ? (
                            <Textarea
                              value={currentValue}
                              onChange={(e) => updateStructuredField(result.file_id, field, e.target.value)}
                              className="min-h-[40px] text-sm"
                              placeholder={`${label}を入力...`}
                            />
                          ) : (
                            <div className="p-2 bg-gray-50 rounded border min-h-[40px] text-sm">
                              {currentValue || '未抽出'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {result.file_type === 'material_inspection_report' && (
                  <div className="grid grid-cols-2 gap-4">
                    {['product_spec', 'part_name', 'manufacturing_no'].map((field) => {
                      const label = {
                        product_spec: 'Product規格',
                        part_name: '部品名',
                        manufacturing_no: '製造番号',
                      }[field];

                      const currentValue = editingResults[result.file_id] 
                        ? editedStructuredData[result.file_id]?.[field] || ''
                        : result.structured_data[field] || '';

                      return (
                        <div key={field} className="space-y-1">
                          <label className="text-sm font-medium">{label}</label>
                          {editingResults[result.file_id] ? (
                            <Textarea
                              value={currentValue}
                              onChange={(e) => updateStructuredField(result.file_id, field, e.target.value)}
                              className="min-h-[40px] text-sm"
                              placeholder={`${label}を入力...`}
                            />
                          ) : (
                            <div className="p-2 bg-gray-50 rounded border min-h-[40px] text-sm">
                              {currentValue || '未抽出'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {/* フォールバック用旧フィールド */}
                <div className="grid grid-cols-2 gap-4">
                  {['grade', 'product_name', 'material', 'issue_date'].map((field) => {
                    const label = {
                      grade: 'グレード',
                      product_name: '製品名',
                      material: '材質',
                      issue_date: '発行日',
                    }[field];

                    const currentValue = editingResults[result.file_id] 
                      ? editedStructuredData[result.file_id]?.[field] || ''
                      : result.structured_data[field] || '';

                    if (!currentValue) return null; // フォールバックフィールドは値がある場合のみ表示

                    return (
                      <div key={field} className="space-y-1">
                        <label className="text-sm font-medium">{label}</label>
                        {editingResults[result.file_id] ? (
                          <Textarea
                            value={currentValue}
                            onChange={(e) => updateStructuredField(result.file_id, field, e.target.value)}
                            className="min-h-[40px] text-sm"
                            placeholder={`${label}を入力...`}
                          />
                        ) : (
                          <div className="p-2 bg-gray-50 rounded border min-h-[40px] text-sm">
                            {currentValue || '未抽出'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 容器番号（配列データ） */}
                <div className="space-y-1">
                  <label className="text-sm font-medium">容器番号</label>
                  {editingResults[result.file_id] ? (
                    <Textarea
                      value={(editedStructuredData[result.file_id]?.container_numbers || []).join(', ')}
                      onChange={(e) => updateStructuredField(
                        result.file_id, 
                        'container_numbers', 
                        e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                      )}
                      className="min-h-[40px] text-sm"
                      placeholder="容器番号をカンマ区切りで入力..."
                    />
                  ) : (
                    <div className="p-2 bg-gray-50 rounded border min-h-[40px] text-sm">
                      {result.structured_data.container_numbers?.join(', ') || '未抽出'}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* 抽出テキストタブ */}
              <TabsContent value="raw" className="space-y-3 mt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium">OCR抽出テキスト</h4>
                  {!editingResults[result.file_id] ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startEditing(result.file_id, result)}
                    >
                      <Edit3 className="h-4 w-4 mr-2" />
                      編集
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => cancelEditing(result.file_id)}
                      >
                        <Undo2 className="h-4 w-4 mr-2" />
                        キャンセル
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => saveChanges(result.file_id)}
                        disabled={saving[result.file_id]}
                      >
                        <Save className="h-4 w-4 mr-2" />
                        保存
                      </Button>
                    </div>
                  )}
                </div>

                {editingResults[result.file_id] ? (
                  <Textarea
                    value={editedTexts[result.file_id] || ''}
                    onChange={(e) => setEditedTexts(prev => ({ 
                      ...prev, 
                      [result.file_id]: e.target.value 
                    }))}
                    className="min-h-[300px] font-mono text-sm"
                    placeholder="OCRで抽出されたテキストを編集..."
                  />
                ) : (
                  <div className="p-4 bg-gray-50 rounded border min-h-[300px] font-mono text-sm whitespace-pre-wrap">
                    {result.ocr_result.extractedText || 'テキストが抽出されませんでした'}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
