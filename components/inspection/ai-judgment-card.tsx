"use client";

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertTriangle, Clock } from 'lucide-react';

interface AIJudgmentResult {
  status: 'pass' | 'fail' | 'incomplete';
  hasAbnormal: boolean;
  missingFields: string[];
  abnormalFields: string[];
  message: string;
  canExportPDF: boolean;
  timestamp: string;
}

interface AIJudgmentCardProps {
  judgment: AIJudgmentResult;
  onDismiss?: () => void;
}

// フィールドラベルマッピング
const FIELD_LABELS: Record<string, string> = {
  'receipt_date': '受入日',
  'product_name': '品名',
  'standard_grade': '規格グレード',
  'inspected_grade': '検査グレード',
  'inspector_name': '検査員',
  'inspection_date': '検査日',
  'quantity': '数量',
  'dimension_result_abnormal': '寸法検査',
  'ndt_result_abnormal': '非破壊検査',
  'appearance_result_abnormal': '外観検査',
  'color_tone_result_abnormal': '色調検査'
};

function getFieldLabel(field: string): string {
  return FIELD_LABELS[field] || field;
}

export function AIJudgmentCard({ judgment, onDismiss }: AIJudgmentCardProps) {
  const getStatusConfig = () => {
    switch (judgment.status) {
      case 'pass':
        return {
          icon: CheckCircle,
          color: 'text-green-600',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-500',
          badgeVariant: 'default' as const,
          badgeColor: 'bg-green-100 text-green-800',
          title: '合格'
        };
      case 'fail':
        return {
          icon: XCircle,
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-500',
          badgeVariant: 'destructive' as const,
          badgeColor: 'bg-red-100 text-red-800',
          title: '不合格'
        };
      case 'incomplete':
        return {
          icon: AlertTriangle,
          color: 'text-yellow-600',
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-500',
          badgeVariant: 'secondary' as const,
          badgeColor: 'bg-yellow-100 text-yellow-800',
          title: '要修正'
        };
      default:
        return {
          icon: Clock,
          color: 'text-gray-600',
          bgColor: 'bg-gray-50',
          borderColor: 'border-gray-500',
          badgeVariant: 'outline' as const,
          badgeColor: 'bg-gray-100 text-gray-800',
          title: '未判定'
        };
    }
  };

  const config = getStatusConfig();
  const StatusIcon = config.icon;

  return (
    <Card className={`mb-4 ${config.borderColor} ${config.bgColor} border-2`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <StatusIcon className={`h-5 w-5 ${config.color}`} />
            AI判定結果
            <Badge className={config.badgeColor}>
              {config.title}
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {new Date(judgment.timestamp).toLocaleString('ja-JP')}
            </span>
            {onDismiss && (
              <button
                onClick={onDismiss}
                className="text-muted-foreground hover:text-foreground"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* メインメッセージ */}
          <p className={`font-medium ${config.color}`}>
            {judgment.message}
          </p>

          {/* 異常項目の表示 */}
          {judgment.abnormalFields.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-red-700 flex items-center gap-1">
                <XCircle className="h-4 w-4" />
                異常項目
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {judgment.abnormalFields.map(field => (
                  <Badge 
                    key={field} 
                    variant="destructive" 
                    className="justify-start"
                  >
                    {getFieldLabel(field)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* 入力漏れ項目の表示 */}
          {judgment.missingFields.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-yellow-700 flex items-center gap-1">
                <AlertTriangle className="h-4 w-4" />
                入力漏れ項目
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {judgment.missingFields.map(field => (
                  <Badge 
                    key={field} 
                    variant="secondary"
                    className="justify-start bg-yellow-100 text-yellow-800"
                  >
                    {getFieldLabel(field)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* 合格時の詳細情報 */}
          {judgment.status === 'pass' && (
            <div className="space-y-2">
              <h4 className="font-semibold text-green-700 flex items-center gap-1">
                <CheckCircle className="h-4 w-4" />
                検査完了項目
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {['寸法検査', '非破壊検査', '外観検査', '色調検査'].map(item => (
                  <Badge 
                    key={item} 
                    className="justify-start bg-green-100 text-green-800"
                  >
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* PDF出力可否の表示 */}
          <div className="pt-2 border-t">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">PDF出力:</span>
              {judgment.canExportPDF ? (
                <Badge className="bg-blue-100 text-blue-800">
                  出力可能
                </Badge>
              ) : (
                <Badge variant="outline" className="text-gray-600">
                  出力不可
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
