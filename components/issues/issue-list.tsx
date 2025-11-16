'use client';

import { useState, useEffect } from 'react';
import { IssueFiltersComponent } from './issue-filters';
import { IssueStatusBadge, IssuePriorityBadge, IssueCategoryBadge } from './issue-status-badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Issue, IssueFilters, IssuesResponse } from '@/lib/types/issues';
import { Plus, RefreshCw, Edit, Eye, Calendar, User } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface IssueListProps {
  initialIssues?: Issue[];
  initialPagination?: any;
}

export function IssueList({ initialIssues = [], initialPagination }: IssueListProps) {
  const router = useRouter();
  const [issues, setIssues] = useState<Issue[]>(initialIssues);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<IssueFilters>({});
  const [pagination, setPagination] = useState(initialPagination);

  const fetchIssues = async (newFilters?: IssueFilters, page = 1) => {
    setLoading(true);
    try {
      const searchParams = new URLSearchParams();
      const filtersToUse = newFilters || filters;
      
      // フィルターをクエリパラメータに変換
      Object.entries(filtersToUse).forEach(([key, value]) => {
        if (value) {
          searchParams.append(key, value);
        }
      });
      
      searchParams.append('page', page.toString());
      searchParams.append('limit', '20');

      const response = await fetch(`/api/issues?${searchParams.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch issues');
      }

      const data: IssuesResponse = await response.json();
      setIssues(data.issues);
      setPagination(data.pagination);
    } catch (error) {
      console.error('Error fetching issues:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFiltersChange = (newFilters: IssueFilters) => {
    setFilters(newFilters);
    fetchIssues(newFilters, 1);
  };

  const handleClearFilters = () => {
    const emptyFilters = {};
    setFilters(emptyFilters);
    fetchIssues(emptyFilters, 1);
  };

  const handleRefresh = () => {
    fetchIssues(filters, pagination?.page || 1);
  };

  const handlePageChange = (page: number) => {
    fetchIssues(filters, page);
  };

  const handleNewIssue = () => {
    router.push('/issues/new');
  };

  const handleViewIssue = (issueId: string) => {
    router.push(`/issues/${issueId}`);
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getAssigneeDisplay = (issue: Issue) => {
    // プロファイル情報があれば使用、なければUUID短縮版
    if (issue.assigned_to_profile?.display_name) {
      return issue.assigned_to_profile.display_name;
    }
    if (issue.assigned_to_profile?.email) {
      return issue.assigned_to_profile.email;
    }
    if (issue.assigned_to) {
      return `User-${issue.assigned_to.slice(0, 8)}`;
    }
    return '未割り当て';
  };

  const getCreatorDisplay = (issue: Issue) => {
    // プロファイル情報があれば使用、なければUUID短縮版
    if (issue.created_by_profile?.display_name) {
      return issue.created_by_profile.display_name;
    }
    if (issue.created_by_profile?.email) {
      return issue.created_by_profile.email;
    }
    if (issue.created_by) {
      return `User-${issue.created_by.slice(0, 8)}`;
    }
    return '不明';
  };

  // 初期データ読み込み
  useEffect(() => {
    if (initialIssues.length === 0) {
      fetchIssues();
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Issue管理</h1>
          <p className="text-gray-600">検査過程で発生した問題や課題を管理します</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            更新
          </Button>
          <Button onClick={handleNewIssue}>
              <Plus className="h-4 w-4 mr-2" />
              新規Issue
            </Button>
        </div>
      </div>

      {/* フィルター */}
      <IssueFiltersComponent
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onClearFilters={handleClearFilters}
      />

      {/* Issue一覧 */}
      <div className="bg-white rounded-lg border shadow-sm">
        {loading && issues.length === 0 ? (
          <div className="text-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-gray-400" />
            <p className="text-gray-500">読み込み中...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">該当するIssueが見つかりませんでした</p>
            <Button onClick={handleNewIssue}>
                <Plus className="h-4 w-4 mr-2" />
                最初のIssueを作成
              </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[1400px]">
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="w-24 font-semibold">管理番号</TableHead>
                  <TableHead className="w-20 font-semibold">優先度</TableHead>
                  <TableHead className="w-20 font-semibold">作名</TableHead>
                  <TableHead className="min-w-[300px] font-semibold">内容/背景手順</TableHead>
                  <TableHead className="w-20 font-semibold">エビデンス</TableHead>
                  <TableHead className="w-24 font-semibold">起票者</TableHead>
                  <TableHead className="w-20 font-semibold">起票日</TableHead>
                  <TableHead className="w-24 font-semibold">対応者</TableHead>
                  <TableHead className="w-20 font-semibold">建判判定</TableHead>
                  <TableHead className="w-20 font-semibold">受入判断</TableHead>
                  <TableHead className="w-24 font-semibold">対応ステータス</TableHead>
                  <TableHead className="w-20 font-semibold">対応内容</TableHead>
                  <TableHead className="w-24 font-semibold">対応完了日</TableHead>
                  <TableHead className="w-20 font-semibold">アクション</TableHead>
                </TableRow>
              </TableHeader>
            <TableBody>
              {issues.map((issue, index) => (
                <TableRow key={issue.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono text-xs">
                    <div className="text-blue-600 cursor-pointer hover:underline" onClick={() => handleViewIssue(issue.id)}>
                      PROJ-{String(index + 1).padStart(3, '0')}
                    </div>
                  </TableCell>
                  <TableCell>
                    <IssuePriorityBadge priority={issue.priority} />
                  </TableCell>
                  <TableCell>
                    <IssueCategoryBadge category={issue.category} />
                  </TableCell>
                  <TableCell>
                    <div className="max-w-xs">
                      <div className="font-medium text-sm mb-1 line-clamp-2">{issue.title}</div>
                      {issue.description && (
                        <div className="text-xs text-gray-500 line-clamp-2">{issue.description}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {issue.inspection_record_id ? (
                      <Badge variant="outline" className="text-xs">関連あり</Badge>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{getCreatorDisplay(issue)}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{formatDate(issue.created_at)}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{getAssigneeDisplay(issue)}</div>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="text-gray-400">未判定</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="text-gray-400">未判定</span>
                  </TableCell>
                  <TableCell>
                    <IssueStatusBadge status={issue.status} />
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-gray-500">
                      {issue.status === 'resolved' || issue.status === 'closed' ? '完了' : '対応中'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {issue.resolved_at ? formatDate(issue.resolved_at) : '-'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 w-8 p-0"
                        onClick={() => handleViewIssue(issue.id)}
                        title="編集"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 w-8 p-0"
                        onClick={() => handleViewIssue(issue.id)}
                        title="詳細"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* ページネーション */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            disabled={pagination.page <= 1 || loading}
            onClick={() => handlePageChange(pagination.page - 1)}
          >
            前へ
          </Button>
          
          <span className="text-sm text-gray-600">
            {pagination.page} / {pagination.totalPages} ページ
            （全 {pagination.total} 件）
          </span>
          
          <Button
            variant="outline"
            disabled={pagination.page >= pagination.totalPages || loading}
            onClick={() => handlePageChange(pagination.page + 1)}
          >
            次へ
          </Button>
        </div>
      )}
    </div>
  );
}

