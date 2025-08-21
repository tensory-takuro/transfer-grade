"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Save, 
  FileText, 
  Scan,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Upload,
  Eye,
  Clock
} from 'lucide-react';
import { OCRTransferPanel } from './ocr-transfer-panel-fixed';
import { InspectionStatusSelect } from '@/components/ui/inspection-status-select';
import { DataFieldWithStatus } from '@/components/ui/data-field-with-status';
import { AcceptanceStandardAccordion } from './acceptance-standard-accordion';

interface AcceptanceRecord {
  id: string;
  record_title: string;
  record_description: string | null;
  product_grade: string | null;
  container_serial_no: string | null;
  quantity: number | null;
  dimension_drawing_no: string | null;
  assembly_drawing_no: string | null;
  inspection_date: string | null;
  inspector_name: string | null;
  status: string;
  ocr_status: string;
  approval_status: string;
  dimension_result_abnormal: boolean | null;
  ndt_result_abnormal: boolean | null;
  appearance_result_abnormal: boolean | null;
  color_tone_result_abnormal: boolean | null;
  inspection_report_file_id: string | null;
  mill_sheet_file_id: string | null;
  material_report_file_id: string | null;
  created_at: string;
  updated_at: string;
  // 追加フィールド
  shell_manufacturing_no?: string | null;
  shell_material_spec?: string | null;
  shell_material_consistency?: boolean | null;
  shell_flange_a_manufacturing_no?: string | null;
  shell_flange_a_material_spec?: string | null;
  shell_flange_a_material_consistency?: boolean | null;
  shell_flange_b_manufacturing_no?: string | null;
  shell_flange_b_material_spec?: string | null;
  shell_flange_b_material_consistency?: boolean | null;
  cover_ring_manufacturing_no?: string | null;
  cover_ring_material_spec?: string | null;
  cover_ring_material_consistency?: boolean | null;
  approved_by?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  ocr_processed_at?: string | null;
}

interface AcceptanceRecordDetailProps {
  record: AcceptanceRecord;
  onBack: () => void;
  onRecordUpdate: (updatedRecord: AcceptanceRecord) => void;
}

export function AcceptanceRecordDetail({ record: initialRecord, onBack, onRecordUpdate }: AcceptanceRecordDetailProps) {
  const [record, setRecord] = useState<AcceptanceRecord>(initialRecord);
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [activeTab, setActiveTab] = useState('details');

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    setRecord(prev => ({
      ...prev,
      [field]: value
    }));
    setHasChanges(true);
  };

  // OCRデータ転記処理
  const handleOCRDataTransfer = (extractedData: any) => {
    // OCRで抽出されたデータを現在のレコードに反映
    Object.keys(extractedData).forEach(key => {
      if (extractedData[key] !== null && extractedData[key] !== undefined) {
        handleFieldChange(key, extractedData[key]);
      }
    });
    
    toast.success('OCRデータを転記しました。保存ボタンを押して確定してください。');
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

      const updateData = {
                  record_title: record.record_title,
          record_description: record.record_description,
          product_grade: record.product_grade,
          container_serial_no: record.container_serial_no,
          quantity: record.quantity,
          dimension_drawing_no: record.dimension_drawing_no,
          assembly_drawing_no: record.assembly_drawing_no,
          inspection_date: record.inspection_date,
          inspector_name: record.inspector_name,
          status: record.status,
          ocr_status: record.ocr_status,
          dimension_result_abnormal: record.dimension_result_abnormal,
          ndt_result_abnormal: record.ndt_result_abnormal,
          appearance_result_abnormal: record.appearance_result_abnormal,
          color_tone_result_abnormal: record.color_tone_result_abnormal,
          // ミルシート・材料番号情報
          shell_manufacturing_no: record.shell_manufacturing_no,
          shell_material_spec: record.shell_material_spec,
          shell_material_consistency: record.shell_material_consistency,
          shell_flange_a_manufacturing_no: record.shell_flange_a_manufacturing_no,
          shell_flange_a_material_spec: record.shell_flange_a_material_spec,
          shell_flange_a_material_consistency: record.shell_flange_a_material_consistency,
          shell_flange_b_manufacturing_no: record.shell_flange_b_manufacturing_no,
          shell_flange_b_material_spec: record.shell_flange_b_material_spec,
          shell_flange_b_material_consistency: record.shell_flange_b_material_consistency,
          cover_ring_manufacturing_no: record.cover_ring_manufacturing_no,
          cover_ring_material_spec: record.cover_ring_material_spec,
          cover_ring_material_consistency: record.cover_ring_material_consistency,
          updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('acceptance_inspection_records')
        .update(updateData)
        .eq('id', record.id)
        .select()
        .single();

      if (error) {
        throw new Error('保存に失敗しました');
      }

      setRecord(data as AcceptanceRecord);
      setHasChanges(false);
      onRecordUpdate(data as AcceptanceRecord);
      
      toast.success('受入検査記録表が更新されました');

    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(`保存中にエラーが発生しました: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ステータス表示（修正版）
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">下書き</Badge>;
      case 'completed':
        return <Badge className="bg-green-600 text-white border border-green-600">完了</Badge>;
      case 'archived':
        return <Badge className="bg-gray-100 text-gray-600 border border-gray-300">アーカイブ</Badge>;
      default:
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">未完了</Badge>;
    }
  };

  // 検査結果表示（修正版）
  const getInspectionResultBadge = (abnormal: boolean | null) => {
    if (abnormal === null) {
      return (
        <Badge className="bg-transparent text-gray-600 border border-gray-300">
          <Clock className="h-3 w-3 mr-1" />
          未完了
        </Badge>
      );
    }
    return abnormal ? (
      <Badge className="bg-red-100 text-red-800 border border-red-200">
        <XCircle className="h-3 w-3 mr-1" />
        異常
      </Badge>
    ) : (
      <Badge className="bg-green-100 text-green-800 border border-green-200">
        <CheckCircle className="h-3 w-3 mr-1" />
        正常
      </Badge>
    );
  };

  // 検査結果の選択肢変更
  const handleInspectionStatusChange = (
    field: 'dimension_result_abnormal' | 'ndt_result_abnormal' | 'appearance_result_abnormal' | 'color_tone_result_abnormal',
    status: 'uninspected' | 'normal' | 'abnormal'
  ) => {
    let abnormalValue: boolean | null;
    switch (status) {
      case 'uninspected':
        abnormalValue = null;
        break;
      case 'normal':
        abnormalValue = false;
        break;
      case 'abnormal':
        abnormalValue = true;
        break;
    }
    
    handleFieldChange(field, abnormalValue);
  };

  // 異常フラグから表示用ステータスに変換
  const getDisplayStatus = (abnormal: boolean | null): 'uninspected' | 'normal' | 'abnormal' => {
    if (abnormal === null) return 'uninspected';
    return abnormal ? 'abnormal' : 'normal';
  };

  return (
    <div className="h-full flex flex-col">
      {/* ヘッダー */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            戻る
          </Button>
          <div>
            <h1 className="text-xl font-bold">{record.record_title}</h1>
            <div className="flex items-center gap-2 mt-1">
              {getStatusBadge(record.status)}
              <span className="text-sm text-muted-foreground">
                更新: {new Date(record.updated_at).toLocaleString('ja-JP')}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline">未保存の変更あり</Badge>
          )}
          <Button
            onClick={handleSave}
            disabled={loading || !hasChanges}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                保存中...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-1" />
                保存
              </>
            )}
          </Button>
        </div>
      </div>

      {/* メインコンテンツ - 左右分割 */}
      <div className="flex-1 flex">
        {/* 左側: 受入検査記録表 */}
        <div className="w-1/2 p-4 border-r overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                受入検査記録表
              </CardTitle>
              <CardDescription>
                基本情報と検査結果の管理
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 基本情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">基本情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="record_title">記録表名</Label>
                    <Input
                      id="record_title"
                      value={record.record_title}
                      onChange={(e) => handleFieldChange('record_title', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="status">ステータス</Label>
                    <Select value={record.status} onValueChange={(value) => handleFieldChange('status', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">下書き</SelectItem>
                        <SelectItem value="in_progress">進行中</SelectItem>
                        <SelectItem value="completed">完了</SelectItem>
                        <SelectItem value="archived">アーカイブ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="record_description">説明</Label>
                  <Textarea
                    id="record_description"
                    value={record.record_description || ''}
                    onChange={(e) => handleFieldChange('record_description', e.target.value)}
                    placeholder="記録表の説明を入力してください"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="検査日"
                      value={record.inspection_date}
                      onChange={(value) => handleFieldChange('inspection_date', value)}
                      type="transfer"
                      status="pending"
                      placeholder="YYYY-MM-DD"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inspector_name">検査員</Label>
                    <Input
                      id="inspector_name"
                      value={record.inspector_name || ''}
                      onChange={(e) => handleFieldChange('inspector_name', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* 製品情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">製品情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="グレード"
                      value={record.product_grade}
                      onChange={(value) => handleFieldChange('product_grade', value)}
                      type="comparison"
                      status="pending"
                      disabled={true}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="数量"
                      value={record.quantity}
                      onChange={(value) => handleFieldChange('quantity', parseInt(value) || null)}
                      type="transfer"
                      status="pending"
                      placeholder="数量を入力"
                    />
                  </div>
                </div>

                <div>
                  <DataFieldWithStatus
                    label="容器番号"
                    value={record.container_serial_no}
                    onChange={(value) => handleFieldChange('container_serial_no', value)}
                    type="transfer"
                    status="pending"
                    placeholder="容器番号を入力"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="寸法図面番号"
                      value={record.dimension_drawing_no}
                      onChange={(value) => handleFieldChange('dimension_drawing_no', value)}
                      type="comparison"
                      status="pending"
                      disabled={true}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="組立図面番号"
                      value={record.assembly_drawing_no}
                      onChange={(value) => handleFieldChange('assembly_drawing_no', value)}
                      type="comparison"
                      status="pending"
                      disabled={true}
                    />
                  </div>
                </div>
              </div>

              {/* ミルシート・材料番号情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">ミルシート・材料番号情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shell_manufacturing_no">シェル製造番号</Label>
                    <Input
                      id="shell_manufacturing_no"
                      value={record.shell_manufacturing_no || ''}
                      onChange={(e) => handleFieldChange('shell_manufacturing_no', e.target.value)}
                      placeholder="例: MS-001234"
                    />
                  </div>
                  <div>
                    <Label htmlFor="shell_material_spec">シェル材質</Label>
                    <Input
                      id="shell_material_spec"
                      value={record.shell_material_spec || ''}
                      onChange={(e) => handleFieldChange('shell_material_spec', e.target.value)}
                      placeholder="例: A5052TD-H32"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shell_flange_a_manufacturing_no">フランジA製造番号</Label>
                    <Input
                      id="shell_flange_a_manufacturing_no"
                      value={record.shell_flange_a_manufacturing_no || ''}
                      onChange={(e) => handleFieldChange('shell_flange_a_manufacturing_no', e.target.value)}
                      placeholder="例: FA-001234"
                    />
                  </div>
                  <div>
                    <Label htmlFor="shell_flange_a_material_spec">フランジA材質</Label>
                    <Input
                      id="shell_flange_a_material_spec"
                      value={record.shell_flange_a_material_spec || ''}
                      onChange={(e) => handleFieldChange('shell_flange_a_material_spec', e.target.value)}
                      placeholder="例: A5052BE-H112"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shell_flange_b_manufacturing_no">フランジB製造番号</Label>
                    <Input
                      id="shell_flange_b_manufacturing_no"
                      value={record.shell_flange_b_manufacturing_no || ''}
                      onChange={(e) => handleFieldChange('shell_flange_b_manufacturing_no', e.target.value)}
                      placeholder="例: FB-001234"
                    />
                  </div>
                  <div>
                    <Label htmlFor="shell_flange_b_material_spec">フランジB材質</Label>
                    <Input
                      id="shell_flange_b_material_spec"
                      value={record.shell_flange_b_material_spec || ''}
                      onChange={(e) => handleFieldChange('shell_flange_b_material_spec', e.target.value)}
                      placeholder="例: A5052BE-H112"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="cover_ring_manufacturing_no">カバーリング製造番号</Label>
                    <Input
                      id="cover_ring_manufacturing_no"
                      value={record.cover_ring_manufacturing_no || ''}
                      onChange={(e) => handleFieldChange('cover_ring_manufacturing_no', e.target.value)}
                      placeholder="例: CR-001234"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cover_ring_material_spec">カバーリング材質</Label>
                    <Input
                      id="cover_ring_material_spec"
                      value={record.cover_ring_material_spec || ''}
                      onChange={(e) => handleFieldChange('cover_ring_material_spec', e.target.value)}
                      placeholder="例: A5052TD-H32"
                    />
                  </div>
                </div>
              </div>

              {/* 検査結果 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">検査結果</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm">寸法検査</Label>
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.dimension_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('dimension_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                    />
                  </div>
                  <div>
                    <Label className="text-sm">非破壊検査</Label>
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.ndt_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('ndt_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                    />
                  </div>
                  <div>
                    <Label className="text-sm">外観検査</Label>
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.appearance_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('appearance_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                    />
                  </div>
                  <div>
                    <Label className="text-sm">色調検査</Label>
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.color_tone_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('color_tone_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 受入規格標準書詳細 */}
          {record.product_grade && (
            <AcceptanceStandardAccordion 
              productGrade={record.product_grade}
              className="mt-4"
            />
          )}
        </div>

        {/* 右側: OCR転記機能 */}
        <div className="w-1/2 p-4 overflow-y-auto">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Scan className="h-5 w-5" />
                OCR転記機能
              </CardTitle>
              <CardDescription>
                検査成績表からのデータ抽出・転記
              </CardDescription>
            </CardHeader>
            <CardContent className="h-full p-0">
              <OCRTransferPanel
                recordId={record.id}
                onDataTransfer={handleOCRDataTransfer}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
