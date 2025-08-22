"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Settings,
  Eye,
  Upload,
  Edit,
  Info,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { 
  FieldClassificationConfig,
  DEFAULT_FIELD_CLASSIFICATION,
  FIELD_CLASSIFICATION_LABELS,
  FIELD_CLASSIFICATION_DESCRIPTIONS,
  FIELD_CLASSIFICATION_COLORS,
  FIELD_DISPLAY_NAMES,
  FieldClassification
} from '@/lib/types/field-classification';

interface FieldClassificationManagerProps {
  currentClassification: FieldClassificationConfig;
  onClassificationChange: (newClassification: FieldClassificationConfig) => void;
  disabled?: boolean;
}

export function FieldClassificationManager({ 
  currentClassification, 
  onClassificationChange,
  disabled = false 
}: FieldClassificationManagerProps) {
  
  const [hasChanges, setHasChanges] = useState(false);
  
  // 項目分類の変更
  const handleFieldClassificationChange = (
    fieldName: keyof FieldClassificationConfig, 
    classification: FieldClassification
  ) => {
    const newClassification = {
      ...currentClassification,
      [fieldName]: classification
    };
    
    onClassificationChange(newClassification);
    setHasChanges(true);
  };
  
  // デフォルト設定にリセット
  const handleResetToDefault = () => {
    onClassificationChange(DEFAULT_FIELD_CLASSIFICATION);
    setHasChanges(true);
  };
  
  // 分類アイコンの取得
  const getClassificationIcon = (classification: FieldClassification) => {
    switch (classification) {
      case 'comparison':
        return <Eye className="h-3 w-3" />;
      case 'transfer':
        return <Upload className="h-3 w-3" />;
      case 'manual':
        return <Edit className="h-3 w-3" />;
    }
  };
  
  // 分類バッジの取得
  const getClassificationBadge = (classification: FieldClassification) => {
    const colorClass = FIELD_CLASSIFICATION_COLORS[classification];
    const icon = getClassificationIcon(classification);
    const label = FIELD_CLASSIFICATION_LABELS[classification];
    
    return (
      <Badge className={`${colorClass} border`}>
        {icon}
        <span className="ml-1">{label}</span>
      </Badge>
    );
  };
  
  // フィールドグループの定義
  const fieldGroups = [
    {
      title: '基本情報',
      fields: [
        'product_grade',
        'container_serial_no', 
        'quantity',
        'dimension_drawing_no',
        'assembly_drawing_no',
        'inspection_date',
        'inspector_name'
      ] as (keyof FieldClassificationConfig)[]
    },
    {
      title: '材質情報',
      fields: [
        'shell_material_spec',
        'shell_flange_a_material_spec',
        'shell_flange_b_material_spec',
        'cover_ring_material_spec'
      ] as (keyof FieldClassificationConfig)[]
    },
    {
      title: '製造番号',
      fields: [
        'shell_manufacturing_no',
        'shell_flange_a_manufacturing_no',
        'shell_flange_b_manufacturing_no',
        'cover_ring_manufacturing_no'
      ] as (keyof FieldClassificationConfig)[]
    },
    {
      title: '検査結果',
      fields: [
        'dimension_result_abnormal',
        'ndt_result_abnormal',
        'appearance_result_abnormal',
        'color_tone_result_abnormal'
      ] as (keyof FieldClassificationConfig)[]
    }
  ];
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          項目分類設定
        </CardTitle>
        <CardDescription>
          受入検査記録表の各項目を照合・転記・手動入力に分類します
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* 分類説明 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.entries(FIELD_CLASSIFICATION_LABELS).map(([key, label]) => {
            const classification = key as FieldClassification;
            const description = FIELD_CLASSIFICATION_DESCRIPTIONS[classification];
            const colorClass = FIELD_CLASSIFICATION_COLORS[classification];
            const icon = getClassificationIcon(classification);
            
            return (
              <div key={key} className={`p-3 rounded-lg border ${colorClass}`}>
                <div className="flex items-center gap-2 mb-1">
                  {icon}
                  <span className="font-medium text-sm">{label}</span>
                </div>
                <p className="text-xs opacity-80">{description}</p>
              </div>
            );
          })}
        </div>
        
        {/* 項目分類設定 */}
        <div className="space-y-4">
          {fieldGroups.map((group) => (
            <div key={group.title}>
              <h4 className="font-medium text-sm text-gray-700 mb-3">{group.title}</h4>
              <div className="grid grid-cols-1 gap-3">
                {group.fields.map((fieldName) => {
                  const currentValue = currentClassification[fieldName];
                  const displayName = FIELD_DISPLAY_NAMES[fieldName];
                  
                  return (
                    <div key={fieldName} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium min-w-32">{displayName}</span>
                        {getClassificationBadge(currentValue)}
                      </div>
                      <Select
                        value={currentValue}
                        onValueChange={(value: FieldClassification) => 
                          handleFieldClassificationChange(fieldName, value)
                        }
                        disabled={disabled}
                      >
                        <SelectTrigger className="w-32 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(FIELD_CLASSIFICATION_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              <div className="flex items-center gap-2">
                                {getClassificationIcon(value as FieldClassification)}
                                <span>{label}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        
        {/* 警告メッセージ */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <strong>照合項目</strong>は編集画面以外では修正できません。
            転記項目はOCRから自動で値が設定されます。
          </AlertDescription>
        </Alert>
        
        {/* アクションボタン */}
        <div className="flex items-center justify-between pt-4 border-t">
          <Button 
            variant="outline" 
            onClick={handleResetToDefault}
            disabled={disabled}
          >
            デフォルトに戻す
          </Button>
          
          {hasChanges && (
            <Badge variant="outline" className="text-yellow-700 bg-yellow-50">
              <AlertTriangle className="h-3 w-3 mr-1" />
              未保存の変更あり
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
