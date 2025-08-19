"use client";

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Eye, FileText, Loader2, ArrowLeft, Edit3, CheckCircle, XCircle } from 'lucide-react';
import { InspectionDataEditor } from './inspection-data-editor';
import { ValidationResultsDisplay } from './validation-results-display';

interface InspectionRecordDetailProps {
  recordId: string;
  onBack: () => void;
}

export function InspectionRecordDetail({ recordId, onBack }: InspectionRecordDetailProps) {
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<any | null>(null);
  const [validationResults, setValidationResults] = useState<any[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [approving, setApproving] = useState(false);

  // 検査記録と検証結果の取得
  const fetchDetail = async () => {
    try {
      setLoading(true);
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      console.log('Fetching inspection record detail for ID:', recordId);
      
      // 検査記録の取得
      const recordRes = await fetch(`/api/inspection-records/${recordId}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      
      if (!recordRes.ok) {
        let errorMessage = '検査記録の取得に失敗しました';
        try {
          const err = await recordRes.json();
          errorMessage = err.error || `HTTP ${recordRes.status}: ${recordRes.statusText}`;
          console.error('API Error Response:', err);
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
          errorMessage = `HTTP ${recordRes.status}: ${recordRes.statusText}`;
        }
        throw new Error(errorMessage);
      }
      const recordData = await recordRes.json();
      setRecord(recordData.record);

      // 関連ファイルと検証結果の取得
      const filesRes = await fetch(`/api/inspection-records/${recordId}/files`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      
      if (filesRes.ok) {
        const filesData = await filesRes.json();
        // LLM検証結果があるファイルから検証結果を抽出
        const validationResults = filesData.files
          .filter((file: any) => file.llm_validation_result)
          .map((file: any) => file.llm_validation_result);
        setValidationResults(validationResults);
      }

    } catch (e: any) {
      console.error('Record detail fetch error:', e);
      toast.error(e.message || '詳細の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [recordId]);

  // 承認処理
  const handleApprove = async () => {
    try {
      setApproving(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const response = await fetch(`/api/inspection-records/${recordId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: 'approve' }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '承認に失敗しました');
      }

      toast.success('検査記録が承認されました');
      fetchDetail(); // 最新データを再取得

    } catch (error: any) {
      console.error('Approval error:', error);
      toast.error(`承認中にエラーが発生しました: ${error.message}`);
    } finally {
      setApproving(false);
    }
  };

  // 差し戻し処理
  const handleReject = async () => {
    try {
      setApproving(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const response = await fetch(`/api/inspection-records/${recordId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ 
          action: 'reject',
          comments: '要修正項目があります'
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '差し戻しに失敗しました');
      }

      toast.success('検査記録が差し戻されました');
      fetchDetail(); // 最新データを再取得

    } catch (error: any) {
      console.error('Rejection error:', error);
      toast.error(`差し戻し中にエラーが発生しました: ${error.message}`);
    } finally {
      setApproving(false);
    }
  };

  // 編集完了時のコールバック
  const handleEditComplete = () => {
    setIsEditing(false);
    fetchDetail(); // 最新データを再取得
  };

  // 編集モードの場合は編集コンポーネントを表示
  if (isEditing && record) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={onBack} size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" /> 戻る
          </Button>
        </div>
        <InspectionDataEditor
          recordId={recordId}
          record={record}
          onSave={handleEditComplete}
          onCancel={() => setIsEditing(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack} size="sm">
          <ArrowLeft className="h-4 w-4 mr-1" /> 戻る
        </Button>
        <div className="flex gap-2">
          {record && record.approval_status !== 'approved' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              disabled={loading}
            >
              <Edit3 className="h-4 w-4 mr-1" />
              編集
            </Button>
          )}
          {record && record.approval_status === 'pending' && (
            <>
              <Button
                size="sm"
                onClick={handleApprove}
                disabled={approving}
                className="bg-green-600 hover:bg-green-700"
              >
                {approving ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-1" />
                )}
                承認
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleReject}
                disabled={approving}
              >
                <XCircle className="h-4 w-4 mr-1" />
                差し戻し
              </Button>
            </>
          )}
        </div>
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

              {/* 承認状態 */}
              {record.approval_status && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">承認状態</h3>
                  <div className="flex items-center gap-4">
                    <div>
                      {record.approval_status === 'approved' && (
                        <Badge className="bg-green-100 text-green-800 text-lg px-4 py-2">承認済み</Badge>
                      )}
                      {record.approval_status === 'rejected' && (
                        <Badge className="bg-red-100 text-red-800 text-lg px-4 py-2">差し戻し</Badge>
                      )}
                      {record.approval_status === 'pending' && (
                        <Badge className="bg-yellow-100 text-yellow-800 text-lg px-4 py-2">承認待ち</Badge>
                      )}
                    </div>
                    {record.approved_at && (
                      <div className="text-sm text-muted-foreground">
                        承認日時: {new Date(record.approved_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                  {record.rejection_reason && (
                    <div className="mt-2 p-2 bg-red-50 rounded text-sm text-red-600">
                      差し戻し理由: {record.rejection_reason}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 検証結果表示 */}
      {validationResults.length > 0 && (
        <ValidationResultsDisplay
          validationResults={validationResults}
          recordId={recordId}
          canApprove={record?.approval_status === 'pending'}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}


