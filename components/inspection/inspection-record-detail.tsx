"use client";

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Eye, FileText, Loader2, ArrowLeft } from 'lucide-react';

interface InspectionRecordDetailProps {
  recordId: string;
  onBack: () => void;
}

export function InspectionRecordDetail({ recordId, onBack }: InspectionRecordDetailProps) {
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<any | null>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);
        const { supabase } = await import('@/lib/supabase/client');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('認証が必要です');

        console.log('Fetching inspection record detail for ID:', recordId);
        const res = await fetch(`/api/inspection-records/${recordId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        console.log('Response status:', res.status);
        
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          console.error('API Error Response:', err);
          throw new Error(err.error || '検査記録の取得に失敗しました');
        }
        const data = await res.json();
        setRecord(data.record);
      } catch (e: any) {
        console.error('Record detail fetch error:', e);
        toast.error(e.message || '詳細の取得に失敗しました');
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [recordId]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack} size="sm">
          <ArrowLeft className="h-4 w-4 mr-1" /> 戻る
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">検査記録 詳細</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="p-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
              <p className="text-muted-foreground">読み込み中...</p>
            </div>
          ) : !record ? (
            <div className="p-8 text-center text-muted-foreground">記録が見つかりません</div>
          ) : (
            <div className="space-y-6">
              {/* 基本情報 */}
              <div>
                <h3 className="text-lg font-semibold mb-3">基本情報</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">記録番号</div>
                    <div className="font-medium">{record.record_no}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">受入日</div>
                    <div className="font-medium">{record.receipt_date || '-'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">製品名</div>
                    <div className="font-medium">{record.product_name || '-'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">検査数量</div>
                    <div className="font-medium">{record.quantity_inspected || '-'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">標準グレード</div>
                    <div className="font-medium">{record.standard_grade || '-'}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">検査グレード</div>
                    <div className="font-medium">{record.inspected_grade || '-'}</div>
                  </div>
                </div>
              </div>

              {/* 総合判定 */}
              <div>
                <h3 className="text-lg font-semibold mb-3">総合判定</h3>
                <div className="flex items-center gap-4">
                  <div>
                    {record.overall_pass_fail === null ? (
                      <Badge variant="secondary">処理中</Badge>
                    ) : record.overall_pass_fail ? (
                      <Badge className="bg-green-100 text-green-800 text-lg px-4 py-2">合格</Badge>
                    ) : (
                      <Badge className="bg-red-100 text-red-800 text-lg px-4 py-2">不合格</Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {record.grade_match !== null && (
                      <span className="mr-4">
                        グレード照合: {record.grade_match ? '✓' : '✗'}
                      </span>
                    )}
                    {record.drawing_no_match !== null && (
                      <span>
                        図面番号照合: {record.drawing_no_match ? '✓' : '✗'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 検査結果詳細 */}
              <div>
                <h3 className="text-lg font-semibold mb-3">検査結果</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">非破壊検査</div>
                    <div className="font-medium">
                      {record.nondestructive_inspection_ok === null ? '-' : 
                       record.nondestructive_inspection_ok ? 
                       <Badge className="bg-green-100 text-green-800">合格</Badge> : 
                       <Badge className="bg-red-100 text-red-800">不合格</Badge>}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">外観検査</div>
                    <div className="font-medium">
                      {record.appearance_ok === null ? '-' : 
                       record.appearance_ok ? 
                       <Badge className="bg-green-100 text-green-800">合格</Badge> : 
                       <Badge className="bg-red-100 text-red-800">不合格</Badge>}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">色調検査</div>
                    <div className="font-medium">
                      {record.color_tone_ok === null ? '-' : 
                       record.color_tone_ok ? 
                       <Badge className="bg-green-100 text-green-800">合格</Badge> : 
                       <Badge className="bg-red-100 text-red-800">不合格</Badge>}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">寸法検査</div>
                    <div className="font-medium">
                      {record.dimension_results_pass === null ? '-' : 
                       record.dimension_results_pass ? 
                       <Badge className="bg-green-100 text-green-800">合格</Badge> : 
                       <Badge className="bg-red-100 text-red-800">不合格</Badge>}
                    </div>
                  </div>
                </div>
              </div>

              {/* 容器番号 */}
              {(record.container_no_start || record.container_no_end) && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">容器番号</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">開始番号</div>
                      <div className="font-medium">{record.container_no_start || '-'}</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">終了番号</div>
                      <div className="font-medium">{record.container_no_end || '-'}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* 図面番号 */}
              {(record.drawing_no_dimension || record.drawing_no_assembly_part) && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">図面番号</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">寸法図面番号</div>
                      <div className="font-medium">{record.drawing_no_dimension || '-'}</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">組立部品図面番号</div>
                      <div className="font-medium">{record.drawing_no_assembly_part || '-'}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* 関連ファイル */}
              <div>
                <h3 className="text-lg font-semibold mb-3">関連ファイル</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="font-medium">検査成績表:</span>
                    <span>{record.inspection_report?.filename || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="font-medium">ミルシート:</span>
                    <span>{record.mill_sheet?.filename || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="font-medium">材料検査成績表:</span>
                    <span>{record.material_report?.filename || '-'}</span>
                  </div>
                </div>
              </div>

              {/* コメント */}
              {record.comments && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">コメント</h3>
                  <div className="bg-gray-50 p-3 rounded text-sm">
                    {record.comments}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


