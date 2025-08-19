"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Save, 
  RefreshCw, 
  Edit3, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Loader2
} from 'lucide-react';

interface InspectionDataEditorProps {
  recordId: string;
  record: any;
  onSave: () => void;
  onCancel: () => void;
}

export function InspectionDataEditor({ recordId, record: initialRecord, onSave, onCancel }: InspectionDataEditorProps) {
  const [record, setRecord] = useState(initialRecord);
  const [loading, setLoading] = useState(false);
  const [revalidating, setRevalidating] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    setRecord((prev: any) => ({
      ...prev,
      [field]: value
    }));
    setHasChanges(true);
  };

  // 保存処理
  const handleSave = async () => {
    try {
      setLoading(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch(`/api/inspection-records/${recordId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(record),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '保存に失敗しました');
      }

      const result = await response.json();
      setRecord(result.record);
      setHasChanges(false);
      
      toast.success('検査記録が更新されました');
      onSave();

    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(`保存中にエラーが発生しました: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 再検証トリガー
  const handleRevalidate = async () => {
    try {
      setRevalidating(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      // 関連ファイルを取得
      const filesResponse = await fetch(`/api/inspection-records/${recordId}/files`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!filesResponse.ok) {
        throw new Error('関連ファイルの取得に失敗しました');
      }

      const filesData = await filesResponse.json();
      
      // LLM検証を実行
      const validationResponse = await fetch('/api/llm/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          batch_mode: true,
          batch_data: filesData.files.map((file: any) => ({
            fileId: file.id,
            extractedData: record, // 修正されたデータを使用
            fileType: file.file_type,
          })),
        }),
      });

      if (!validationResponse.ok) {
        throw new Error('再検証に失敗しました');
      }

      const validationResult = await validationResponse.json();
      
      toast.success(`再検証が完了しました（成功: ${validationResult.success_count}）`);

    } catch (error: any) {
      console.error('Revalidation error:', error);
      toast.error(`再検証中にエラーが発生しました: ${error.message}`);
    } finally {
      setRevalidating(false);
    }
  };

  // ステータスバッジの表示
  const getStatusBadge = (value: boolean | null) => {
    if (value === true) return <Badge className="bg-green-100 text-green-800">合格</Badge>;
    if (value === false) return <Badge className="bg-red-100 text-red-800">不合格</Badge>;
    return <Badge variant="secondary">未設定</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <Edit3 className="h-5 w-5" />
            検査データ編集
          </CardTitle>
          <CardDescription className="text-xs-dense">
            OCR抽出データや検証結果を手動で修正できます
          </CardDescription>
        </CardHeader>
        <CardContent className="info-dense">
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <span className="font-medium">検査記録ID:</span> {recordId}
              {hasChanges && (
                <Badge variant="outline" className="ml-2">未保存の変更あり</Badge>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleRevalidate}
                disabled={revalidating}
              >
                {revalidating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    再検証中...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    再検証
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={loading || !hasChanges}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    保存中...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    保存
                  </>
                )}
              </Button>
              <Button size="sm" variant="outline" onClick={onCancel}>
                キャンセル
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 基本情報編集 */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-md-dense">基本情報</CardTitle>
        </CardHeader>
        <CardContent className="info-dense space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="receipt_date" className="text-sm">受入日</Label>
              <Input
                id="receipt_date"
                type="date"
                value={record.receipt_date || ''}
                onChange={(e) => handleFieldChange('receipt_date', e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="product_name" className="text-sm">品名</Label>
              <Input
                id="product_name"
                value={record.product_name || ''}
                onChange={(e) => handleFieldChange('product_name', e.target.value)}
                className="text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="standard_grade" className="text-sm">規格グレード</Label>
              <Input
                id="standard_grade"
                value={record.standard_grade || ''}
                onChange={(e) => handleFieldChange('standard_grade', e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="inspected_grade" className="text-sm">検査グレード</Label>
              <Input
                id="inspected_grade"
                value={record.inspected_grade || ''}
                onChange={(e) => handleFieldChange('inspected_grade', e.target.value)}
                className="text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="container_no_start" className="text-sm">容器番号（開始）</Label>
              <Input
                id="container_no_start"
                value={record.container_no_start || ''}
                onChange={(e) => handleFieldChange('container_no_start', e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="container_no_end" className="text-sm">容器番号（終了）</Label>
              <Input
                id="container_no_end"
                value={record.container_no_end || ''}
                onChange={(e) => handleFieldChange('container_no_end', e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="quantity_inspected" className="text-sm">検査数量</Label>
              <Input
                id="quantity_inspected"
                type="number"
                value={record.quantity_inspected || ''}
                onChange={(e) => handleFieldChange('quantity_inspected', parseInt(e.target.value) || null)}
                className="text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 検査結果編集 */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-md-dense">検査結果</CardTitle>
        </CardHeader>
        <CardContent className="info-dense space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="nondestructive_inspection_ok" className="text-sm flex items-center gap-1">
                非破壊検査 {getStatusBadge(record.nondestructive_inspection_ok)}
              </Label>
              <Select
                value={record.nondestructive_inspection_ok?.toString() || 'null'}
                onValueChange={(value) => 
                  handleFieldChange('nondestructive_inspection_ok', 
                    value === 'null' ? null : value === 'true'
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="null">未設定</SelectItem>
                  <SelectItem value="true">合格</SelectItem>
                  <SelectItem value="false">不合格</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="appearance_ok" className="text-sm flex items-center gap-1">
                外観検査 {getStatusBadge(record.appearance_ok)}
              </Label>
              <Select
                value={record.appearance_ok?.toString() || 'null'}
                onValueChange={(value) => 
                  handleFieldChange('appearance_ok', 
                    value === 'null' ? null : value === 'true'
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="null">未設定</SelectItem>
                  <SelectItem value="true">合格</SelectItem>
                  <SelectItem value="false">不合格</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="color_tone_ok" className="text-sm flex items-center gap-1">
                色調検査 {getStatusBadge(record.color_tone_ok)}
              </Label>
              <Select
                value={record.color_tone_ok?.toString() || 'null'}
                onValueChange={(value) => 
                  handleFieldChange('color_tone_ok', 
                    value === 'null' ? null : value === 'true'
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="null">未設定</SelectItem>
                  <SelectItem value="true">合格</SelectItem>
                  <SelectItem value="false">不合格</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <hr className="border-t border-border my-4" />

          <div>
            <Label htmlFor="overall_pass_fail" className="text-sm flex items-center gap-1">
              総合合否判定 {getStatusBadge(record.overall_pass_fail)}
            </Label>
            <Select
              value={record.overall_pass_fail?.toString() || 'null'}
              onValueChange={(value) => 
                handleFieldChange('overall_pass_fail', 
                  value === 'null' ? null : value === 'true'
                )
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="null">未設定</SelectItem>
                <SelectItem value="true">合格</SelectItem>
                <SelectItem value="false">不合格</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="comments" className="text-sm">コメント</Label>
            <Textarea
              id="comments"
              value={record.comments || ''}
              onChange={(e) => handleFieldChange('comments', e.target.value)}
              className="text-sm min-h-[80px]"
              placeholder="検査に関するコメントを入力してください"
            />
          </div>
        </CardContent>
      </Card>

      {/* 図面番号編集 */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-md-dense">図面番号</CardTitle>
        </CardHeader>
        <CardContent className="info-dense space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="drawing_no_dimension" className="text-sm">寸法図面番号</Label>
              <Input
                id="drawing_no_dimension"
                value={record.drawing_no_dimension || ''}
                onChange={(e) => handleFieldChange('drawing_no_dimension', e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="drawing_no_assembly_part" className="text-sm">組立部品図面番号</Label>
              <Input
                id="drawing_no_assembly_part"
                value={record.drawing_no_assembly_part || ''}
                onChange={(e) => handleFieldChange('drawing_no_assembly_part', e.target.value)}
                className="text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
