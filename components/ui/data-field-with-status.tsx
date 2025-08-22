"use client";

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Upload, AlertTriangle, Eye } from 'lucide-react';
import { DataItemType, DataItemStatus } from '@/lib/types/inspection-state';

interface DataFieldWithStatusProps {
  label: string;
  value: string | number | null;
  onChange?: (value: string) => void;
  type: DataItemType;                    // 'transfer' | 'comparison'
  status: DataItemStatus;                // 'pending' | 'completed' | 'failed'
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  confidence?: number;                   // OCR信頼度
  sourceData?: string;                   // 元データ（照合時の比較用）
  allowEditInNonEditMode?: boolean;      // 編集画面以外での編集許可
  isEditMode?: boolean;                  // 現在が編集モードかどうか
}

export function DataFieldWithStatus({
  label,
  value,
  onChange,
  type,
  status,
  disabled = false,
  placeholder,
  className = "",
  confidence,
  sourceData,
  allowEditInNonEditMode = false,
  isEditMode = false
}: DataFieldWithStatusProps) {
  
  // 編集可否の判定（照合項目の編集制限を考慮）
  const isEditable = () => {
    // 転記項目は常に編集可能
    if (type === 'transfer') return true;
    
    // 照合項目の場合
    if (type === 'comparison') {
      // 編集モードの場合は編集可能
      if (isEditMode) return true;
      
      // 編集画面以外での編集許可がある場合のみ編集可能
      if (allowEditInNonEditMode) return true;
      
      // それ以外は編集不可
      return false;
    }
    
    return true;
  };
  
  const isReadOnly = disabled || !isEditable();
  
  // ステータス別のスタイル（修正版）
  const getStatusStyle = () => {
    const baseStyle = "transition-all duration-200 ";
    
    // 照合対象項目は常に薄い灰色背景
    if (type === 'comparison') {
      switch (status) {
        case 'completed':
          return baseStyle + "bg-green-50 border-green-200 text-green-900"; // 照合完了：緑色
        case 'failed':
          return baseStyle + "bg-red-50 border-red-200 text-red-900"; // 失敗：赤色
        default:
          return baseStyle + "bg-gray-50 border-gray-300 text-gray-700"; // 照合対象：薄い灰色
      }
    }
    
    // 転記対象項目のスタイル
    switch (status) {
      case 'completed':
        return baseStyle + "bg-green-50 border-green-600 text-green-900"; // 転記完了：濃い緑
      case 'failed':
        return baseStyle + "bg-red-50 border-red-200 text-red-900"; // 失敗：赤色
      default:
        return baseStyle + "bg-white border-gray-300 text-gray-900"; // 転記対象未完了：白色
    }
  };
  
  // ステータスバッジ（修正版）
  const getStatusBadge = () => {
    switch (status) {
      case 'completed':
        return (
          <Badge className={type === 'transfer' ? 'bg-green-600 text-white border border-green-600' : 'bg-green-100 text-green-800 border border-green-200'}>
            <CheckCircle className="h-3 w-3 mr-1" />
            {type === 'transfer' ? '転記完了' : '照合完了'}
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="bg-red-100 text-red-800 border border-red-200">
            <AlertTriangle className="h-3 w-3 mr-1" />
            {type === 'transfer' ? '転記失敗' : '照合失敗'}
          </Badge>
        );
      default:
        // pending や未完了は表示しない（着色なし）
        return (
          <Badge className="bg-transparent text-gray-600 border border-gray-300">
            {type === 'transfer' ? '転記未完了' : '照合未完了'}
          </Badge>
        );
    }
  };
  
  // 信頼度バッジ
  const getConfidenceBadge = () => {
    if (confidence === undefined) return null;
    
    const confidencePercent = Math.round(confidence * 100);
    const badgeClass = confidence >= 0.8 ? 'bg-green-100 text-green-800' :
                      confidence >= 0.6 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800';
    
    return (
      <Badge className={badgeClass}>
        {confidencePercent}%
      </Badge>
    );
  };
  
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={`field-${label}`} className="text-sm font-medium">
          {label}
          {type === 'comparison' && (
            <Eye className="h-3 w-3 ml-1 inline text-blue-500" />
          )}
          {type === 'transfer' && (
            <Upload className="h-3 w-3 ml-1 inline text-green-500" />
          )}
        </Label>
        <div className="flex items-center gap-1">
          {getConfidenceBadge()}
          {getStatusBadge()}
        </div>
      </div>
      
      <div className="relative">
        <Input
          id={`field-${label}`}
          value={value?.toString() || ''}
          onChange={(e) => onChange?.(e.target.value)}
          readOnly={isReadOnly}
          disabled={disabled}
          placeholder={placeholder}
          className={`h-9 ${className} ${getStatusStyle()}`}
        />
        
        {/* 照合時の元データ表示 */}
        {type === 'comparison' && sourceData && sourceData !== value?.toString() && (
          <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
            <Badge variant="outline" className="text-xs">
              元: {sourceData}
            </Badge>
          </div>
        )}
      </div>
      

      
    </div>
  );
}
