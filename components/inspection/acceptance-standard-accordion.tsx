"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ChevronDown, 
  ChevronRight, 
  FileText, 
  Ruler, 
  Settings,
  Database,
  Loader2
} from 'lucide-react';

interface AcceptanceStandardAccordionProps {
  productGrade: string;
  className?: string;
}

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
  
  // A～J寸法データ
  dimension_a_method: string | null;
  dimension_a_tolerance: any;
  dimension_a_range: any;
  dimension_a_frequency: string | null;
  dimension_b_method: string | null;
  dimension_b_tolerance: any;
  dimension_b_range: any;
  dimension_b_frequency: string | null;
  dimension_c_method: string | null;
  dimension_c_tolerance: any;
  dimension_c_range: any;
  dimension_c_frequency: string | null;
  dimension_d_method: string | null;
  dimension_d_tolerance: any;
  dimension_d_range: any;
  dimension_d_frequency: string | null;
  dimension_e_method: string | null;
  dimension_e_tolerance: any;
  dimension_e_range: any;
  dimension_e_frequency: string | null;
  dimension_f_method: string | null;
  dimension_f_tolerance: any;
  dimension_f_range: any;
  dimension_f_frequency: string | null;
  dimension_g_method: string | null;
  dimension_g_tolerance: any;
  dimension_g_range: any;
  dimension_g_frequency: string | null;
  dimension_h_method: string | null;
  dimension_h_tolerance: any;
  dimension_h_range: any;
  dimension_h_frequency: string | null;
  dimension_i_method: string | null;
  dimension_i_tolerance: any;
  dimension_i_range: any;
  dimension_i_frequency: string | null;
  dimension_j_method: string | null;
  dimension_j_tolerance: any;
  dimension_j_range: any;
  dimension_j_frequency: string | null;
  
  version: number;
  updated_at: string;
}

export function AcceptanceStandardAccordion({ productGrade, className = "" }: AcceptanceStandardAccordionProps) {
  const [standard, setStandard] = useState<AcceptanceStandard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // 受入規格標準書の取得
  useEffect(() => {
    const fetchStandard = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const { supabase } = await import('@/lib/supabase/client');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          throw new Error('認証が必要です');
        }

        console.log('受入規格標準書取得開始:', productGrade);
        
        const { data, error: fetchError } = await supabase
          .from('acceptance_standards')
          .select('*')
          .eq('product_grade', productGrade)
          .eq('is_active', true)
          .single();

        if (fetchError) {
          throw new Error(`受入規格標準書の取得に失敗しました: ${fetchError.message}`);
        }

        if (!data) {
          throw new Error(`製品グレード「${productGrade}」の受入規格標準書が見つかりません`);
        }

        console.log('受入規格標準書取得成功:', data.product_grade, 'v' + data.version);
        setStandard(data);

      } catch (err: any) {
        console.error('受入規格標準書取得エラー:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (productGrade) {
      fetchStandard();
    }
  }, [productGrade]);

  // 寸法データの表示用フォーマット
  const formatTolerance = (tolerance: any) => {
    if (!tolerance) return '-';
    return `+${tolerance.plus || 0}/${tolerance.minus || 0}`;
  };

  const formatRange = (range: any) => {
    if (!range) return '-';
    return `${range.min}～${range.max}mm`;
  };

  const formatNominalValue = (range: any) => {
    if (!range) return '-';
    const nominal = (range.min + range.max) / 2;
    return `${nominal}mm`;
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="p-6 text-center">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">受入規格標準書を読み込み中...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-6 text-center">
          <p className="text-sm text-red-600">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (!standard) {
    return (
      <Card className={className}>
        <CardContent className="p-6 text-center">
          <p className="text-sm text-muted-foreground">受入規格標準書が設定されていません</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Database className="h-4 w-4 text-blue-500" />
                受入規格標準書詳細
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline">v{standard.version}</Badge>
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <CardContent className="space-y-6">
            {/* 基本情報 */}
            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3 flex items-center gap-1">
                <FileText className="h-4 w-4" />
                基本情報
              </h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">寸法図面番号:</span>
                  <span className="ml-2 font-medium">{standard.standard_dimension_drawing || '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">組立図面番号:</span>
                  <span className="ml-2 font-medium">{standard.standard_assembly_drawing || '-'}</span>
                </div>
              </div>
            </div>

            {/* 寸法検査基準 */}
            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3 flex items-center gap-1">
                <Ruler className="h-4 w-4" />
                寸法検査基準
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((dimension) => {
                  const method = standard[`dimension_${dimension}_method` as keyof AcceptanceStandard];
                  const tolerance = standard[`dimension_${dimension}_tolerance` as keyof AcceptanceStandard];
                  const frequency = standard[`dimension_${dimension}_frequency` as keyof AcceptanceStandard];
                  const range = standard[`dimension_${dimension}_range` as keyof AcceptanceStandard];
                  
                  // データが存在しない場合はスキップ
                  if (!method && !tolerance && !frequency && !range) return null;
                  
                  return (
                    <div key={dimension} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <div className="font-medium text-blue-700 mb-2">
                        {dimension.toUpperCase()}寸法: {method || '未設定'}
                      </div>
                      <div className="text-xs text-blue-600 space-y-1">
                        <div>公差: {formatTolerance(tolerance)}</div>
                        <div>頻度: {frequency || '未設定'}</div>
                        <div>範囲: {formatRange(range)}</div>
                        {range && (
                          <div>公称値: {formatNominalValue(range)}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 材質情報 */}
            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3 flex items-center gap-1">
                <Settings className="h-4 w-4" />
                材質情報
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="p-2 bg-gray-50 rounded">
                  <span className="text-muted-foreground">シェル:</span>
                  <span className="ml-2 font-medium">{standard.shell_standard_material || '未設定'}</span>
                </div>
                <div className="p-2 bg-gray-50 rounded">
                  <span className="text-muted-foreground">フランジ:</span>
                  <span className="ml-2 font-medium">{standard.shell_flange_standard_material || '未設定'}</span>
                </div>
                <div className="p-2 bg-gray-50 rounded">
                  <span className="text-muted-foreground">カバーリング:</span>
                  <span className="ml-2 font-medium">{standard.cover_ring_standard_material || '未設定'}</span>
                </div>
              </div>
            </div>

            {/* 検査項目区分（画像に合わせて） */}
            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3">検査項目区分</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 bg-blue-50 rounded">
                  <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                  <span className="text-sm font-medium text-blue-700">照合対象項目</span>
                </div>
                <div className="text-xs text-blue-600 ml-5 space-y-1">
                  <div>① グレード: {productGrade}</div>
                  <div>② 寸法測定箇所指定図: {standard.standard_dimension_drawing || '-'}</div>
                  <div>③ 組立・部品図番号: {standard.standard_assembly_drawing || '-'}</div>
                  <div>④ 容器寸法測定結果: 公差範囲内確認</div>
                  <div>⑤ 各種検査結果: 合否判定</div>
                </div>
                
                <div className="flex items-center gap-2 p-2 bg-green-50 rounded">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium text-green-700">転記対象項目</span>
                </div>
                <div className="text-xs text-green-600 ml-5 space-y-1">
                  <div>シリアルNo: OCR転記</div>
                  <div>ミルシート製造番号: OCR転記</div>
                  <div>材質: {standard.shell_standard_material || '-'}</div>
                </div>
              </div>
            </div>

            {/* 更新情報 */}
            <div className="pt-3 border-t">
              <div className="text-xs text-muted-foreground">
                最終更新: {new Date(standard.updated_at).toLocaleString('ja-JP')} (v{standard.version})
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
