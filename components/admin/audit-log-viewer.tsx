"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Shield, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Calendar,
  User,
  Database,
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Edit,
  Trash2,
  Plus,
  RefreshCw,
  Loader2
} from 'lucide-react';

interface AuditLog {
  id: string;
  user_id: string;
  user_email: string;
  action: string;
  table_name: string;
  record_id: string;
  old_values: any;
  new_values: any;
  ip_address: string;
  user_agent: string;
  created_at: string;
}

interface AuditLogFilters {
  user_id?: string;
  action?: string;
  table_name?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}

export function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(50);
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  // 監査ログの取得
  const fetchAuditLogs = async (page = 1, currentFilters = filters) => {
    try {
      setLoading(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
        ...currentFilters,
      });

      const response = await fetch(`/api/admin/audit-logs?${params}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '監査ログの取得に失敗しました');
      }

      const data = await response.json();
      setLogs(data.logs || []);
      setTotalCount(data.total || 0);
      setCurrentPage(page);

    } catch (error: any) {
      console.error('Audit logs fetch error:', error);
      toast.error(`監査ログ取得エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  // フィルター適用
  const applyFilters = () => {
    setCurrentPage(1);
    fetchAuditLogs(1, filters);
  };

  // フィルターリセット
  const resetFilters = () => {
    setFilters({});
    setCurrentPage(1);
    fetchAuditLogs(1, {});
  };

  // CSV エクスポート
  const exportToCsv = async () => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const params = new URLSearchParams({
        export: 'csv',
        ...filters,
      });

      const response = await fetch(`/api/admin/audit-logs/export?${params}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!response.ok) {
        throw new Error('エクスポートに失敗しました');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success('監査ログをエクスポートしました');

    } catch (error: any) {
      console.error('Export error:', error);
      toast.error(`エクスポートエラー: ${error.message}`);
    }
  };

  // アクションアイコンの取得
  const getActionIcon = (action: string) => {
    switch (action) {
      case 'create':
      case 'insert': return <Plus className="h-4 w-4 text-green-600" />;
      case 'update': return <Edit className="h-4 w-4 text-blue-600" />;
      case 'delete': return <Trash2 className="h-4 w-4 text-red-600" />;
      case 'approve': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'reject': return <XCircle className="h-4 w-4 text-red-600" />;
      case 'login': return <User className="h-4 w-4 text-blue-600" />;
      default: return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  // アクションバッジの取得
  const getActionBadge = (action: string) => {
    switch (action) {
      case 'create':
      case 'insert': return <Badge className="bg-green-100 text-green-800">作成</Badge>;
      case 'update': return <Badge className="bg-blue-100 text-blue-800">更新</Badge>;
      case 'delete': return <Badge className="bg-red-100 text-red-800">削除</Badge>;
      case 'approve': return <Badge className="bg-green-100 text-green-800">承認</Badge>;
      case 'reject': return <Badge className="bg-red-100 text-red-800">差し戻し</Badge>;
      case 'login': return <Badge className="bg-blue-100 text-blue-800">ログイン</Badge>;
      default: return <Badge variant="outline">{action}</Badge>;
    }
  };

  // テーブル名の表示名取得
  const getTableDisplayName = (tableName: string) => {
    const names: { [key: string]: string } = {
      receipt_inspection_records: '検査記録',
      uploaded_files: 'アップロードファイル',
      master_data: 'マスタデータ',
      user_profiles: 'ユーザープロファイル',
      system_config: 'システム設定',
      validation_rules: '検証ルール',
    };
    return names[tableName] || tableName;
  };

  // 詳細表示
  const showLogDetails = (log: AuditLog) => {
    setSelectedLog(log);
    setShowDetails(true);
  };

  return (
    <div className="space-y-4">
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <Shield className="h-5 w-5" />
            監査ログ・操作履歴
          </CardTitle>
          <CardDescription className="text-xs-dense">
            システム内で実行された全操作の詳細履歴を表示します
          </CardDescription>
        </CardHeader>
      </Card>

      {/* フィルター */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-md-dense flex items-center gap-2">
            <Filter className="h-4 w-4" />
            フィルター
          </CardTitle>
        </CardHeader>
        <CardContent className="info-dense space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="action_filter" className="text-sm">アクション</Label>
              <Select
                value={filters.action || ''}
                onValueChange={(value) => setFilters(prev => ({ ...prev, action: value || undefined }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="全て" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">全て</SelectItem>
                  <SelectItem value="create">作成</SelectItem>
                  <SelectItem value="update">更新</SelectItem>
                  <SelectItem value="delete">削除</SelectItem>
                  <SelectItem value="approve">承認</SelectItem>
                  <SelectItem value="reject">差し戻し</SelectItem>
                  <SelectItem value="login">ログイン</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="table_filter" className="text-sm">テーブル</Label>
              <Select
                value={filters.table_name || ''}
                onValueChange={(value) => setFilters(prev => ({ ...prev, table_name: value || undefined }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="全て" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">全て</SelectItem>
                  <SelectItem value="receipt_inspection_records">検査記録</SelectItem>
                  <SelectItem value="uploaded_files">アップロードファイル</SelectItem>
                  <SelectItem value="master_data">マスタデータ</SelectItem>
                  <SelectItem value="user_profiles">ユーザープロファイル</SelectItem>
                  <SelectItem value="system_config">システム設定</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="date_from" className="text-sm">開始日</Label>
              <Input
                id="date_from"
                type="date"
                value={filters.date_from || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value || undefined }))}
                className="text-sm"
              />
            </div>

            <div>
              <Label htmlFor="date_to" className="text-sm">終了日</Label>
              <Input
                id="date_to"
                type="date"
                value={filters.date_to || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value || undefined }))}
                className="text-sm"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="search" className="text-sm">検索</Label>
            <Input
              id="search"
              placeholder="ユーザー名、レコードID、IPアドレスなど"
              value={filters.search || ''}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value || undefined }))}
              className="text-sm"
            />
          </div>

          <div className="flex gap-2">
            <Button size="sm" onClick={applyFilters} disabled={loading}>
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Search className="h-3 w-3 mr-1" />
              )}
              検索
            </Button>
            <Button size="sm" variant="outline" onClick={resetFilters}>
              <RefreshCw className="h-3 w-3 mr-1" />
              リセット
            </Button>
            <Button size="sm" variant="outline" onClick={exportToCsv}>
              <Download className="h-3 w-3 mr-1" />
              CSV出力
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ログ一覧 */}
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <div className="flex items-center justify-between">
            <CardTitle className="text-md-dense">監査ログ一覧</CardTitle>
            <div className="text-sm text-muted-foreground">
              全 {totalCount.toLocaleString()} 件中 {Math.min((currentPage - 1) * pageSize + 1, totalCount)} - {Math.min(currentPage * pageSize, totalCount)} 件表示
            </div>
          </div>
        </CardHeader>
        <CardContent className="info-dense p-0">
          {loading ? (
            <div className="p-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
              <p className="text-muted-foreground">ログを読み込み中...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              監査ログがありません
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">日時</TableHead>
                  <TableHead className="w-[100px]">アクション</TableHead>
                  <TableHead className="w-[120px]">テーブル</TableHead>
                  <TableHead className="w-[150px]">ユーザー</TableHead>
                  <TableHead className="w-[120px]">レコードID</TableHead>
                  <TableHead className="w-[100px]">IPアドレス</TableHead>
                  <TableHead className="w-[80px]">詳細</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs">
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {getActionIcon(log.action)}
                        {getActionBadge(log.action)}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {getTableDisplayName(log.table_name)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.user_email}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {log.record_id?.substring(0, 8)}...
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.ip_address}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => showLogDetails(log)}
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ページネーション */}
      {totalCount > pageSize && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage === 1 || loading}
            onClick={() => fetchAuditLogs(currentPage - 1)}
          >
            前のページ
          </Button>
          <span className="text-sm text-muted-foreground">
            ページ {currentPage} / {Math.ceil(totalCount / pageSize)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= Math.ceil(totalCount / pageSize) || loading}
            onClick={() => fetchAuditLogs(currentPage + 1)}
          >
            次のページ
          </Button>
        </div>
      )}

      {/* 詳細ダイアログ */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              監査ログ詳細
            </DialogTitle>
            <DialogDescription>
              操作の詳細情報と変更内容を表示します
            </DialogDescription>
          </DialogHeader>
          
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">実行日時</Label>
                  <p className="text-sm">{new Date(selectedLog.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">アクション</Label>
                  <p className="text-sm">{getActionBadge(selectedLog.action)}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">ユーザー</Label>
                  <p className="text-sm">{selectedLog.user_email}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">IPアドレス</Label>
                  <p className="text-sm">{selectedLog.ip_address}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">テーブル</Label>
                  <p className="text-sm">{getTableDisplayName(selectedLog.table_name)}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">レコードID</Label>
                  <p className="text-sm font-mono">{selectedLog.record_id}</p>
                </div>
              </div>

              {selectedLog.user_agent && (
                <div>
                  <Label className="text-sm font-medium">ユーザーエージェント</Label>
                  <p className="text-xs text-muted-foreground break-all">{selectedLog.user_agent}</p>
                </div>
              )}

              {selectedLog.old_values && Object.keys(selectedLog.old_values).length > 0 && (
                <div>
                  <Label className="text-sm font-medium">変更前の値</Label>
                  <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                    {JSON.stringify(selectedLog.old_values, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.new_values && Object.keys(selectedLog.new_values).length > 0 && (
                <div>
                  <Label className="text-sm font-medium">変更後の値</Label>
                  <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                    {JSON.stringify(selectedLog.new_values, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

