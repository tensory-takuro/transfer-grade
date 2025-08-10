"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  Search, 
  Filter, 
  Eye, 
  Edit, 
  CheckCircle, 
  XCircle, 
  Clock, 
  FileText,
  Plus,
  RefreshCw
} from 'lucide-react';

interface InspectionRecord {
  id: string;
  record_no: string;
  receipt_date: string | null;
  product_name: string | null;
  standard_grade: string | null;
  inspected_grade: string | null;
  overall_pass_fail: boolean | null;
  created_at: string;
  updated_at: string;
  inspection_report?: {
    filename: string;
  };
  mill_sheet?: {
    filename: string;
  };
  material_report?: {
    filename: string;
  };
}

interface InspectionRecordsListProps {
  onViewRecord: (record: InspectionRecord) => void;
  onEditRecord: (record: InspectionRecord) => void;
  onNewInspection: () => void;
}

export function InspectionRecordsList({ 
  onViewRecord, 
  onEditRecord, 
  onNewInspection 
}: InspectionRecordsListProps) {
  const [records, setRecords] = useState<InspectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  
  const recordsPerPage = 20;

  // 検査記録の取得
  const fetchRecords = async () => {
    try {
      setLoading(true);
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }
      const params = new URLSearchParams({
        limit: recordsPerPage.toString(),
        offset: (currentPage * recordsPerPage).toString(),
      });

      if (statusFilter !== 'all') {
        params.append('status', statusFilter);
      }
      const response = await fetch(`/api/inspection-records?${params}`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '検査記録の取得に失敗しました');
      }

      const result = await response.json();
      setRecords(result.records || []);
      setTotalRecords(result.total || 0);

    } catch (error: any) {
      console.error('Records fetch error:', error);
      toast.error(`検査記録取得エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 初回ロード・フィルタ変更時の記録取得
  useEffect(() => {
    fetchRecords();
  }, [currentPage, statusFilter]);

  // 手動リフレッシュ
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRecords();
    setRefreshing(false);
    toast.success('検査記録を更新しました');
  };

  // フィルタリング済み記録
  const filteredRecords = records.filter(record => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      record.record_no.toLowerCase().includes(searchLower) ||
      record.product_name?.toLowerCase().includes(searchLower) ||
      record.standard_grade?.toLowerCase().includes(searchLower) ||
      record.inspected_grade?.toLowerCase().includes(searchLower)
    );
  });

  // ステータス表示
  const getStatusBadge = (record: InspectionRecord) => {
    if (record.overall_pass_fail === null) {
      return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />処理中</Badge>;
    }
    return record.overall_pass_fail ? (
      <Badge className="bg-green-100 text-green-800"><CheckCircle className="h-3 w-3 mr-1" />合格</Badge>
    ) : (
      <Badge className="bg-red-100 text-red-800"><XCircle className="h-3 w-3 mr-1" />不合格</Badge>
    );
  };

  // 関連ファイル表示
  const getRelatedFiles = (record: InspectionRecord) => {
    const files = [];
    if (record.inspection_report) files.push('検査成績表');
    if (record.mill_sheet) files.push('ミルシート');
    if (record.material_report) files.push('材料検査成績表');
    return files.join(', ') || 'なし';
  };

  // ページネーション
  const totalPages = Math.ceil(totalRecords / recordsPerPage);
  const startRecord = currentPage * recordsPerPage + 1;
  const endRecord = Math.min((currentPage + 1) * recordsPerPage, totalRecords);

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">検査記録一覧</h2>
          <p className="text-sm text-muted-foreground">
            受入れ検査記録の一覧・検索・管理
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
            更新
          </Button>
          <Button onClick={onNewInspection}>
            <Plus className="h-4 w-4 mr-1" />
            新規検査開始
          </Button>
        </div>
      </div>

      {/* フィルタ・検索 */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            {/* 検索 */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="記録番号、製品名、グレードで検索..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* ステータスフィルタ */}
            <div className="w-full md:w-48">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="ステータス" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全て</SelectItem>
                  <SelectItem value="processing">処理中</SelectItem>
                  <SelectItem value="pass">合格</SelectItem>
                  <SelectItem value="fail">不合格</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 結果表示 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">
              検査記録 ({totalRecords}件)
            </CardTitle>
            {totalRecords > 0 && (
              <div className="text-sm text-muted-foreground">
                {startRecord}-{endRecord}件を表示
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">検査記録を読み込み中...</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-2">
                {searchTerm ? '検索条件に一致する記録が見つかりません' : '検査記録がありません'}
              </p>
              {!searchTerm && (
                <Button onClick={onNewInspection} variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  最初の検査を開始
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>記録番号</TableHead>
                    <TableHead>受入日</TableHead>
                    <TableHead>製品名</TableHead>
                    <TableHead>グレード</TableHead>
                    <TableHead>判定</TableHead>
                    <TableHead>関連ファイル</TableHead>
                    <TableHead>作成日時</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record) => (
                    <TableRow key={record.id} className="hover:bg-muted/50">
                      <TableCell className="font-medium">
                        {record.record_no}
                      </TableCell>
                      <TableCell>
                        {record.receipt_date || '-'}
                      </TableCell>
                      <TableCell>
                        {record.product_name || '-'}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {record.standard_grade && (
                            <div className="text-xs text-muted-foreground">
                              標準: {record.standard_grade}
                            </div>
                          )}
                          {record.inspected_grade && (
                            <div className="text-xs">
                              検査: {record.inspected_grade}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(record)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {getRelatedFiles(record)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(record.created_at).toLocaleDateString('ja-JP')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewRecord(record)}
                          >
                            <Eye className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEditRecord(record)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ページネーション */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {totalRecords}件中 {startRecord}-{endRecord}件を表示
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
              disabled={currentPage === 0}
            >
              前へ
            </Button>
            <span className="text-sm">
              {currentPage + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
              disabled={currentPage >= totalPages - 1}
            >
              次へ
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
