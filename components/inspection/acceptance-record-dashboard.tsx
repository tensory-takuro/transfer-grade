"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { 
  Search, 
  Filter, 
  Plus, 
  Eye, 
  FileText,
  Calendar,
  User,
  Loader2,
  RefreshCw
} from 'lucide-react';

interface AcceptanceRecord {
  id: string;
  record_title: string;
  record_description: string | null;
  product_grade: string | null;
  inspection_date: string | null;
  inspector_name: string | null;
  status: string;
  ocr_status: string;
  approval_status: string;
  created_at: string;
  updated_at: string;
}

interface AcceptanceRecordDashboardProps {
  onSelectRecord: (record: AcceptanceRecord) => void;
  onNewRecord: () => void;
}

export function AcceptanceRecordDashboard({ onSelectRecord, onNewRecord }: AcceptanceRecordDashboardProps) {
  const [records, setRecords] = useState<AcceptanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);

  // 受入検査記録表の取得
  const fetchRecords = async () => {
    try {
      setLoading(true);
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      let query = supabase
        .from('acceptance_inspection_records')
        .select('*')
        .order('updated_at', { ascending: false });

      // ステータスフィルタ
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Records fetch error:', error);
        throw new Error('受入検査記録の取得に失敗しました');
      }

      setRecords((data as any) || []);

    } catch (error: any) {
      console.error('Records fetch error:', error);
      toast.error(`受入検査記録取得エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 初回ロード・フィルタ変更時の記録取得
  useEffect(() => {
    fetchRecords();
  }, [statusFilter]);

  // 手動リフレッシュ
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRecords();
    setRefreshing(false);
    toast.success('受入検査記録を更新しました');
  };

  // フィルタリング済み記録
  const filteredRecords = records.filter(record => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      record.record_title?.toLowerCase().includes(searchLower) ||
      record.product_grade?.toLowerCase().includes(searchLower) ||
      record.inspector_name?.toLowerCase().includes(searchLower)
    );
  });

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

  // OCRステータス表示（修正版）
  const getOCRStatusBadge = (ocrStatus: string) => {
    switch (ocrStatus) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800 border border-green-200">OCR完了</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800 border border-red-200">OCR失敗</Badge>;
      default:
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">OCR未完了</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">受入検査記録表 管理</h1>
          <p className="text-muted-foreground">
            検査成績表のOCR処理と受入検査記録表の管理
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
          <Button onClick={onNewRecord}>
            <Plus className="h-4 w-4 mr-1" />
            新規記録表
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
                  placeholder="記録表名、グレード、検査員名で検索..."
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
                  <SelectItem value="draft">下書き</SelectItem>
                  <SelectItem value="in_progress">進行中</SelectItem>
                  <SelectItem value="completed">完了</SelectItem>
                  <SelectItem value="archived">アーカイブ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 記録表一覧 */}
      <div className="grid gap-4">
        {loading ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">受入検査記録表を読み込み中...</p>
            </CardContent>
          </Card>
        ) : filteredRecords.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">
                {searchTerm ? '検索条件に一致する記録表が見つかりません' : '受入検査記録表がありません'}
              </p>
              {!searchTerm && (
                <Button onClick={onNewRecord} variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  最初の記録表を作成
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredRecords.map((record) => (
            <Card key={record.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => onSelectRecord(record)}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{record.record_title}</CardTitle>
                    {record.record_description && (
                      <CardDescription>{record.record_description}</CardDescription>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    {getStatusBadge(record.status)}
                    {getOCRStatusBadge(record.ocr_status)}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">グレード:</span>
                    <span>{record.product_grade || '未設定'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">検査日:</span>
                    <span>{record.inspection_date ? new Date(record.inspection_date).toLocaleDateString('ja-JP') : '未設定'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">検査員:</span>
                    <span>{record.inspector_name || '未設定'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">更新日:</span>
                    <span>{new Date(record.updated_at).toLocaleDateString('ja-JP')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
