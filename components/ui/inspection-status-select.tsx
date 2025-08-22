"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock } from 'lucide-react';

interface InspectionStatusSelectProps {
  value: 'uninspected' | 'normal' | 'abnormal' | null;
  onValueChange: (value: 'uninspected' | 'normal' | 'abnormal') => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

const INSPECTION_STATUS_OPTIONS = [
  { 
    value: 'uninspected', 
    label: '未検査', 
    icon: <Clock className="h-3 w-3" />,
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-200',
    selectClass: 'text-gray-700'
  },
  { 
    value: 'normal', 
    label: '正常', 
    icon: <CheckCircle className="h-3 w-3" />,
    badgeClass: 'bg-green-100 text-green-800 border-green-200',
    selectClass: 'text-green-700 bg-green-50'
  },
  { 
    value: 'abnormal', 
    label: '異常', 
    icon: <XCircle className="h-3 w-3" />,
    badgeClass: 'bg-red-100 text-red-800 border-red-200',
    selectClass: 'text-red-700 bg-red-50'
  }
];

export function InspectionStatusSelect({ 
  value, 
  onValueChange, 
  disabled = false, 
  placeholder = "検査結果を選択",
  className = ""
}: InspectionStatusSelectProps) {
  
  const currentOption = INSPECTION_STATUS_OPTIONS.find(option => option.value === value);
  
  // スタイリッシュなトリガースタイルを生成
  const getTriggerStyle = () => {
    const baseStyle = "h-9 transition-all duration-200 border-2";
    const disabledStyle = disabled ? 'opacity-50 cursor-not-allowed' : '';
    
    if (currentOption) {
      return `${baseStyle} ${currentOption.selectClass} ${disabledStyle} ${className}`;
    }
    
    return `${baseStyle} ${disabledStyle} ${className}`;
  };
  
  return (
    <Select 
      value={value || 'uninspected'} 
      onValueChange={onValueChange}
      disabled={disabled}
    >
      <SelectTrigger className={getTriggerStyle()}>
        <SelectValue placeholder={placeholder}>
          {currentOption && (
            <div className="flex items-center gap-2">
              {currentOption.icon}
              <span className="font-medium">{currentOption.label}</span>
            </div>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {INSPECTION_STATUS_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <div className="flex items-center gap-2">
              {option.icon}
              <span>{option.label}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// 検査結果バッジ表示用コンポーネント
interface InspectionStatusBadgeProps {
  status: 'uninspected' | 'normal' | 'abnormal' | null;
  showIcon?: boolean;
}

export function InspectionStatusBadge({ status, showIcon = true }: InspectionStatusBadgeProps) {
  const option = INSPECTION_STATUS_OPTIONS.find(opt => opt.value === status);
  
  if (!option) {
    return (
      <Badge variant="secondary" className="flex items-center gap-1">
        {showIcon && <Clock className="h-3 w-3" />}
        未設定
      </Badge>
    );
  }
  
  return (
    <Badge className={`${option.badgeClass} flex items-center gap-1`}>
      {showIcon && option.icon}
      {option.label}
    </Badge>
  );
}
