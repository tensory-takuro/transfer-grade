"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Save, 
  Settings,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  Target,
  Clipboard,
  Database
} from 'lucide-react';
import { 
  getAllTemplates, 
  generateDefaultDimensionSettings,
  ToleranceTemplate,
  MeasurementMethodTemplate,
  FrequencyTemplate
} from '@/lib/data/master-data-service';
import { FieldClassificationManager } from '../master-data/field-classification-manager';
import { FieldClassificationConfig, DEFAULT_FIELD_CLASSIFICATION } from '@/lib/types/field-classification';

interface AcceptanceStandard {
  id: string;
  product_grade: string;
  standard_dimension_drawing: string | null;
  standard_assembly_drawing: string | null;
  shell_part_name: string | null;
  shell_standard_material: string | null;
  shell_flange_part_name: string | null;
  shell_flange_standard_material: string | null;
  cover_ring_part_name: string | null;
  cover_ring_standard_material: string | null;
  dimension_a_method: string | null;
  dimension_a_tolerance: any;
  dimension_a_range: any;
  dimension_a_frequency: string | null;
  dimension_b_method: string | null;
  dimension_b_tolerance: any;
  dimension_b_range: any;
  dimension_b_frequency: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  
  // 項目分類設定
  field_classification?: FieldClassificationConfig;
}

interface MasterDataEditorProps {
  masterData: AcceptanceStandard | null;
  onSave: (updatedData: AcceptanceStandard) => void;
  onCancel: () => void;
  isNew?: boolean;
}

export function MasterDataEditor({ masterData, onSave, onCancel, isNew = false }: MasterDataEditorProps) {
  const [formData, setFormData] = useState<AcceptanceStandard | null>(null);
  const [templates, setTemplates] = useState<{
    tolerances: ToleranceTemplate[];
    methods: MeasurementMethodTemplate[];
    frequencies: FrequencyTemplate[];
  }>({ tolerances: [], methods: [], frequencies: [] });
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['basic', 'materials', 'field-classification']));

  // 初期化処理
  useEffect(() => {
    const initializeForm = async () => {
      try {
        // テンプレートデータの取得
        const templateData = await getAllTemplates();
        setTemplates(templateData);

        // フォームデータの初期化
        if (masterData) {
          // field_classificationがJSONString の場合はパースする
          let fieldClassification = DEFAULT_FIELD_CLASSIFICATION;
          if (masterData.field_classification) {
            try {
              fieldClassification = typeof masterData.field_classification === 'string' 
                ? JSON.parse(masterData.field_classification)
                : masterData.field_classification;
            } catch (parseError) {
              console.warn('field_classification パースエラー:', parseError);
              fieldClassification = DEFAULT_FIELD_CLASSIFICATION;
            }
          }
          
          setFormData({
            ...masterData,
            field_classification: fieldClassification
          });
        } else {
          // 新規作成時はデータベースベースのデフォルト値を使用
          const defaultSettings = await generateDefaultDimensionSettings();
          setFormData({
            id: '',
            product_grade: '',
            standard_dimension_drawing: '',
            standard_assembly_drawing: '',
            shell_part_name: 'シェル',
            shell_standard_material: '',
            shell_flange_part_name: 'フランジ',
            shell_flange_standard_material: '',
            cover_ring_part_name: 'カバーリング',
            cover_ring_standard_material: '',
            ...defaultSettings,
            field_classification: DEFAULT_FIELD_CLASSIFICATION, // デフォルト項目分類
            is_active: true,
            version: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
        }
      } catch (error) {
        console.error('初期化エラー:', error);
        toast.error('初期化に失敗しました');
      }
    };

    initializeForm();
  }, [masterData]);

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      [field]: value
    }));
    setHasChanges(true);
  };

  // ネストされたオブジェクトの更新（公差、範囲など）
  const handleNestedFieldChange = (parentField: string, childField: string, value: any) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      [parentField]: {
        ...prev![parentField as keyof AcceptanceStandard] as any,
        [childField]: value
      }
    }));
    setHasChanges(true);
  };

  // 項目分類設定の変更
  const handleFieldClassificationChange = (newClassification: FieldClassificationConfig) => {
    if (!formData) return;
    
    setFormData(prev => ({
      ...prev!,
      field_classification: newClassification
    }));
    setHasChanges(true);
  };

  // 保存処理
  const handleSave = async () => {
    if (!formData) {
      toast.error('フォームデータが見つかりません');
      return;
    }
    
    // 必須フィールドの検証
    if (!formData.product_grade?.trim()) {
      toast.error('製品グレードは必須です');
      return;
    }
    
    try {
      setLoading(true);
      console.log('保存開始:', {
        isNew,
        productGrade: formData.product_grade,
        hasFieldClassification: !!formData.field_classification
      });
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      let result;
      if (isNew) {
        // 新規作成
        const insertData = {
          ...formData,
          id: undefined, // 自動生成
          created_at: undefined, // 自動生成
          updated_at: new Date().toISOString(),
          created_by: session.user.id,
          updated_by: session.user.id,
          field_classification: formData.field_classification ? JSON.stringify(formData.field_classification) : null
        };
        
        console.log('Insert data:', Object.keys(insertData));
        
        const { data, error } = await supabase
          .from('acceptance_standards')
          .insert(insertData)
          .select()
          .single();

        if (error) throw error;
        result = data;
      } else {
        // 更新
        const updateData = {
          ...formData,
          updated_at: new Date().toISOString(),
          updated_by: session.user.id,
          field_classification: formData.field_classification ? JSON.stringify(formData.field_classification) : null
        };
        
        console.log('Update data:', Object.keys(updateData));
        
        const { data, error } = await supabase
          .from('acceptance_standards')
          .update(updateData)
          .eq('id', formData.id)
          .select()
          .single();

        if (error) throw error;
        result = data;
      }

      setHasChanges(false);
      onSave(result as AcceptanceStandard);
      
      toast.success(isNew ? 'マスタデータが作成されました' : 'マスタデータが更新されました');

    } catch (error: any) {
      console.error('Save error:', error);
      console.error('Error details:', {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        formData: formData ? Object.keys(formData) : 'null'
      });
      
      const errorMessage = error?.message || error?.details || 'unknown error';
      toast.error(`保存中にエラーが発生しました: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  // セクションの開閉
  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // ローディング中の表示
  if (!formData) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
        <p className="text-muted-foreground">初期化中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="h-5 w-5" />
                {isNew ? '新規マスタデータ作成' : 'マスタデータ編集'}
              </CardTitle>
              <CardDescription>
                受入規格標準書の管理・編集
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {hasChanges && (
                <Badge variant="outline">未保存の変更あり</Badge>
              )}
              <Button
                onClick={handleSave}
                disabled={loading || !hasChanges || !formData.product_grade}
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
              <Button variant="outline" onClick={onCancel}>
                <ArrowLeft className="h-4 w-4 mr-1" />
                戻る
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 基本情報 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('basic')} 
          onOpenChange={() => toggleSection('basic')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">基本情報</CardTitle>
                {expandedSections.has('basic') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="product_grade">グレード *</Label>
                  <Input
                    id="product_grade"
                    value={formData.product_grade}
                    onChange={(e) => handleFieldChange('product_grade', e.target.value)}
                    placeholder="例: NM-810FC"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="is_active">ステータス</Label>
                  <Select 
                    value={formData.is_active ? 'active' : 'inactive'} 
                    onValueChange={(value) => handleFieldChange('is_active', value === 'active')}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">有効</SelectItem>
                      <SelectItem value="inactive">無効</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="standard_dimension_drawing">寸法図面番号</Label>
                  <Input
                    id="standard_dimension_drawing"
                    value={formData.standard_dimension_drawing || ''}
                    onChange={(e) => handleFieldChange('standard_dimension_drawing', e.target.value)}
                    placeholder="例: DWG-810FC-001"
                  />
                </div>
                <div>
                  <Label htmlFor="standard_assembly_drawing">組立図面番号</Label>
                  <Input
                    id="standard_assembly_drawing"
                    value={formData.standard_assembly_drawing || ''}
                    onChange={(e) => handleFieldChange('standard_assembly_drawing', e.target.value)}
                    placeholder="例: ASM-810FC-001"
                  />
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 材質情報 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('materials')} 
          onOpenChange={() => toggleSection('materials')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">材質情報</CardTitle>
                {expandedSections.has('materials') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="shell_part_name">シェル部品名</Label>
                  <Input
                    id="shell_part_name"
                    value={formData.shell_part_name || ''}
                    onChange={(e) => handleFieldChange('shell_part_name', e.target.value)}
                    placeholder="例: シェル"
                  />
                </div>
                <div>
                  <Label htmlFor="shell_standard_material">シェル標準材質</Label>
                  <Input
                    id="shell_standard_material"
                    value={formData.shell_standard_material || ''}
                    onChange={(e) => handleFieldChange('shell_standard_material', e.target.value)}
                    placeholder="例: A5052TD-H32"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="shell_flange_part_name">フランジ部品名</Label>
                  <Input
                    id="shell_flange_part_name"
                    value={formData.shell_flange_part_name || ''}
                    onChange={(e) => handleFieldChange('shell_flange_part_name', e.target.value)}
                    placeholder="例: フランジ"
                  />
                </div>
                <div>
                  <Label htmlFor="shell_flange_standard_material">フランジ標準材質</Label>
                  <Input
                    id="shell_flange_standard_material"
                    value={formData.shell_flange_standard_material || ''}
                    onChange={(e) => handleFieldChange('shell_flange_standard_material', e.target.value)}
                    placeholder="例: A5052BE-H112"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cover_ring_part_name">カバーリング部品名</Label>
                  <Input
                    id="cover_ring_part_name"
                    value={formData.cover_ring_part_name || ''}
                    onChange={(e) => handleFieldChange('cover_ring_part_name', e.target.value)}
                    placeholder="例: カバーリング"
                  />
                </div>
                <div>
                  <Label htmlFor="cover_ring_standard_material">カバーリング標準材質</Label>
                  <Input
                    id="cover_ring_standard_material"
                    value={formData.cover_ring_standard_material || ''}
                    onChange={(e) => handleFieldChange('cover_ring_standard_material', e.target.value)}
                    placeholder="例: A5052TD-H32"
                  />
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 寸法検査基準 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('dimensions')} 
          onOpenChange={() => toggleSection('dimensions')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">寸法検査基準</CardTitle>
                {expandedSections.has('dimensions') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-6">
              {/* 測定A */}
              <div className="border rounded-lg p-4">
                <h4 className="font-medium mb-3">測定A (外径)</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="dimension_a_method">測定方法</Label>
                    <Select 
                      value={formData.dimension_a_method || ''} 
                      onValueChange={(value) => handleFieldChange('dimension_a_method', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="測定方法を選択" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.methods.map((method) => (
                          <SelectItem key={method.key} value={method.value}>
                            {method.value} ({method.description})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dimension_a_frequency">測定頻度</Label>
                    <Select 
                      value={formData.dimension_a_frequency || ''} 
                      onValueChange={(value) => handleFieldChange('dimension_a_frequency', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="選択してください" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.frequencies.map((freq) => (
                          <SelectItem key={freq.key} value={freq.value}>
                            {freq.value} ({freq.description})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {/* 公差テンプレート選択 */}
                <div className="mb-3">
                  <Label className="text-sm">公差テンプレート</Label>
                  <Select 
                    onValueChange={(templateKey) => {
                      const template = templates.tolerances.find(t => t.key === templateKey);
                      if (template) {
                        handleFieldChange('dimension_a_tolerance', template.value);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="テンプレートから選択（任意）" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.tolerances.map((template) => (
                        <SelectItem key={template.key} value={template.key}>
                          <div className="flex items-center gap-2">
                            <Database className="h-3 w-3" />
                            {template.description} (+{template.value.plus}/{template.value.minus})
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-4 gap-2 mt-3">
                  <div>
                    <Label htmlFor="dimension_a_range_min">最小値</Label>
                    <Input
                      id="dimension_a_range_min"
                      type="number"
                      step="0.01"
                      value={formData.dimension_a_range?.min || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_a_range', 'min', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_a_range_max">最大値</Label>
                    <Input
                      id="dimension_a_range_max"
                      type="number"
                      step="0.01"
                      value={formData.dimension_a_range?.max || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_a_range', 'max', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_a_tolerance_plus">上限公差</Label>
                    <Input
                      id="dimension_a_tolerance_plus"
                      type="number"
                      step="0.01"
                      value={formData.dimension_a_tolerance?.plus || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_a_tolerance', 'plus', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_a_tolerance_minus">下限公差</Label>
                    <Input
                      id="dimension_a_tolerance_minus"
                      type="number"
                      step="0.01"
                      value={formData.dimension_a_tolerance?.minus || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_a_tolerance', 'minus', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </div>

              {/* 測定B */}
              <div className="border rounded-lg p-4">
                <h4 className="font-medium mb-3">測定B (内径)</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="dimension_b_method">測定方法</Label>
                    <Select 
                      value={formData.dimension_b_method || ''} 
                      onValueChange={(value) => handleFieldChange('dimension_b_method', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="測定方法を選択" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.methods.map((method) => (
                          <SelectItem key={method.key} value={method.value}>
                            {method.value} ({method.description})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dimension_b_frequency">測定頻度</Label>
                    <Select 
                      value={formData.dimension_b_frequency || ''} 
                      onValueChange={(value) => handleFieldChange('dimension_b_frequency', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="選択してください" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.frequencies.map((freq) => (
                          <SelectItem key={freq.key} value={freq.value}>
                            {freq.value} ({freq.description})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* 公差テンプレート選択 */}
                <div className="mb-3">
                  <Label className="text-sm">公差テンプレート</Label>
                  <Select 
                    onValueChange={(templateKey) => {
                      const template = templates.tolerances.find(t => t.key === templateKey);
                      if (template) {
                        handleFieldChange('dimension_b_tolerance', template.value);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="テンプレートから選択（任意）" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.tolerances.map((template) => (
                        <SelectItem key={template.key} value={template.key}>
                          <div className="flex items-center gap-2">
                            <Database className="h-3 w-3" />
                            {template.description} (+{template.value.plus}/{template.value.minus})
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-4 gap-2 mt-3">
                  <div>
                    <Label htmlFor="dimension_b_range_min">最小値</Label>
                    <Input
                      id="dimension_b_range_min"
                      type="number"
                      step="0.01"
                      value={formData.dimension_b_range?.min || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_b_range', 'min', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_b_range_max">最大値</Label>
                    <Input
                      id="dimension_b_range_max"
                      type="number"
                      step="0.01"
                      value={formData.dimension_b_range?.max || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_b_range', 'max', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_b_tolerance_plus">上限公差</Label>
                    <Input
                      id="dimension_b_tolerance_plus"
                      type="number"
                      step="0.01"
                      value={formData.dimension_b_tolerance?.plus || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_b_tolerance', 'plus', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dimension_b_tolerance_minus">下限公差</Label>
                    <Input
                      id="dimension_b_tolerance_minus"
                      type="number"
                      step="0.01"
                      value={formData.dimension_b_tolerance?.minus || ''}
                      onChange={(e) => handleNestedFieldChange('dimension_b_tolerance', 'minus', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </div>

              {/* C～J寸法の動的生成 */}
              {['c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((dimension) => (
                <div key={dimension} className="border rounded-lg p-4">
                  <h4 className="font-medium mb-3">測定{dimension.toUpperCase()}</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor={`dimension_${dimension}_method`}>測定方法</Label>
                      <Select 
                        value={formData[`dimension_${dimension}_method` as keyof AcceptanceStandard] as string || ''} 
                        onValueChange={(value) => handleFieldChange(`dimension_${dimension}_method`, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="測定方法を選択" />
                        </SelectTrigger>
                        <SelectContent>
                          {templates.methods.map((method) => (
                            <SelectItem key={method.key} value={method.value}>
                              {method.value} ({method.description})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={`dimension_${dimension}_frequency`}>測定頻度</Label>
                      <Select 
                        value={formData[`dimension_${dimension}_frequency` as keyof AcceptanceStandard] as string || ''} 
                        onValueChange={(value) => handleFieldChange(`dimension_${dimension}_frequency`, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="選択してください" />
                        </SelectTrigger>
                        <SelectContent>
                          {templates.frequencies.map((freq) => (
                            <SelectItem key={freq.key} value={freq.value}>
                              {freq.value} ({freq.description})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  {/* 公差テンプレート選択 */}
                  <div className="mb-3 mt-3">
                    <Label className="text-sm">公差テンプレート</Label>
                    <Select 
                      onValueChange={(templateKey) => {
                        const template = templates.tolerances.find(t => t.key === templateKey);
                        if (template) {
                          handleFieldChange(`dimension_${dimension}_tolerance`, template.value);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="テンプレートから選択（任意）" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.tolerances.map((template) => (
                          <SelectItem key={template.key} value={template.key}>
                            <div className="flex items-center gap-2">
                              <Database className="h-3 w-3" />
                              {template.description} (+{template.value.plus}/{template.value.minus})
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-4 gap-2 mt-3">
                    <div>
                      <Label htmlFor={`dimension_${dimension}_range_min`}>最小値</Label>
                      <Input
                        id={`dimension_${dimension}_range_min`}
                        type="number"
                        step="0.01"
                        value={(formData[`dimension_${dimension}_range` as keyof AcceptanceStandard] as any)?.min || ''}
                        onChange={(e) => handleNestedFieldChange(`dimension_${dimension}_range`, 'min', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`dimension_${dimension}_range_max`}>最大値</Label>
                      <Input
                        id={`dimension_${dimension}_range_max`}
                        type="number"
                        step="0.01"
                        value={(formData[`dimension_${dimension}_range` as keyof AcceptanceStandard] as any)?.max || ''}
                        onChange={(e) => handleNestedFieldChange(`dimension_${dimension}_range`, 'max', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`dimension_${dimension}_tolerance_plus`}>上限公差</Label>
                      <Input
                        id={`dimension_${dimension}_tolerance_plus`}
                        type="number"
                        step="0.01"
                        value={(formData[`dimension_${dimension}_tolerance` as keyof AcceptanceStandard] as any)?.plus || ''}
                        onChange={(e) => handleNestedFieldChange(`dimension_${dimension}_tolerance`, 'plus', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`dimension_${dimension}_tolerance_minus`}>下限公差</Label>
                      <Input
                        id={`dimension_${dimension}_tolerance_minus`}
                        type="number"
                        step="0.01"
                        value={(formData[`dimension_${dimension}_tolerance` as keyof AcceptanceStandard] as any)?.minus || ''}
                        onChange={(e) => handleNestedFieldChange(`dimension_${dimension}_tolerance`, 'minus', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* 検査項目区分 */}
      <Card>
        <Collapsible 
          open={expandedSections.has('inspection')} 
          onOpenChange={() => toggleSection('inspection')}
        >
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">検査項目区分</CardTitle>
                {expandedSections.has('inspection') ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 照合対象項目 */}
                <div className="space-y-3">
                  <h4 className="font-medium text-blue-700 flex items-center gap-1">
                    <Target className="h-4 w-4" />
                    照合対象項目
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="p-3 bg-blue-50 rounded border border-blue-200">
                      <div className="font-medium">① グレード</div>
                      <div className="text-xs text-blue-700 mt-1">OCR抽出値とマスタ値を照合</div>
                    </div>
                    <div className="p-3 bg-blue-50 rounded border border-blue-200">
                      <div className="font-medium">② 寸法測定箇所指定図</div>
                      <div className="text-xs text-blue-700 mt-1">図面番号の一致確認</div>
                    </div>
                    <div className="p-3 bg-blue-50 rounded border border-blue-200">
                      <div className="font-medium">③ 組立・部品図番号</div>
                      <div className="text-xs text-blue-700 mt-1">図面番号の一致確認</div>
                    </div>
                    <div className="p-3 bg-blue-50 rounded border border-blue-200">
                      <div className="font-medium">④ 容器寸法測定結果</div>
                      <div className="text-xs text-blue-700 mt-1">公差範囲内かどうかを判定</div>
                    </div>
                    <div className="p-3 bg-blue-50 rounded border border-blue-200">
                      <div className="font-medium">⑤ 各種検査結果</div>
                      <div className="text-xs text-blue-700 mt-1">非破壊・外観・色調検査の合否判定</div>
                    </div>
                  </div>
                </div>

                {/* 転記対象項目 */}
                <div className="space-y-3">
                  <h4 className="font-medium text-green-700 flex items-center gap-1">
                    <Clipboard className="h-4 w-4" />
                    転記対象項目
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="p-3 bg-green-50 rounded border border-green-200">
                      <div className="font-medium">シリアルNo</div>
                      <div className="text-xs text-green-700 mt-1">OCRで抽出した容器番号をそのまま転記</div>
                    </div>
                    <div className="p-3 bg-green-50 rounded border border-green-200">
                      <div className="font-medium">ミルシート製造番号</div>
                      <div className="text-xs text-green-700 mt-1">OCRで抽出した製造番号をそのまま転記</div>
                    </div>
                    <div className="p-3 bg-green-50 rounded border border-green-200">
                      <div className="font-medium">材質</div>
                      <div className="text-xs text-green-700 mt-1">OCRで抽出した材質情報をそのまま転記</div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
        
        {/* 項目分類設定セクション */}
        <Collapsible 
          open={expandedSections.has('field-classification')} 
          onOpenChange={() => toggleSection('field-classification')}
        >
          <CollapsibleTrigger asChild>
            <Card className="cursor-pointer hover:bg-gray-50 transition-colors">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    項目分類設定
                  </div>
                  {expandedSections.has('field-classification') ? 
                    <ChevronDown className="h-4 w-4" /> : 
                    <ChevronRight className="h-4 w-4" />
                  }
                </CardTitle>
                <CardDescription>
                  受入検査記録表の各項目を照合・転記・手動入力に分類
                </CardDescription>
              </CardHeader>
            </Card>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Card>
              <CardContent className="pt-6">
                {formData?.field_classification && (
                  <FieldClassificationManager
                    currentClassification={formData.field_classification}
                    onClassificationChange={handleFieldClassificationChange}
                    disabled={loading}
                  />
                )}
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}
