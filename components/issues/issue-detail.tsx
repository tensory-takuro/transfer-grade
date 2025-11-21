'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { IssueStatusBadge, IssuePriorityBadge, IssueCategoryBadge } from './issue-status-badge';
import { IssueComments } from './issue-comments';
import { Issue, UpdateIssueRequest } from '@/lib/types/issues';
import { 
  Calendar, 
  User, 
  Edit, 
  Trash2, 
  ArrowLeft, 
  ExternalLink,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import Link from 'next/link';

interface IssueDetailProps {
  issue: Issue;
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
}

export function IssueDetail({ issue, currentUserId, canEdit, canDelete }: IssueDetailProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [currentIssue, setCurrentIssue] = useState(issue);

  const handleStatusChange = async (newStatus: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/issues/${issue.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error('Failed to update status');
      }

      const data = await response.json();
      setCurrentIssue(data.issue);
    } catch (error) {
      console.error('Error updating status:', error);
      alert('ステータスの更新に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('このIssueを削除してもよろしいですか？')) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/issues/${issue.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete issue');
      }

      router.push('/issues');
    } catch (error) {
      console.error('Error deleting issue:', error);
      alert('Issueの削除に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* ヘッダー */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/issues">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                一覧に戻る
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{currentIssue.title}</h1>
              <p className="text-sm text-gray-500">
                ID: {currentIssue.id.slice(0, 8)}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            {/* ステータス変更ボタン */}
            {currentIssue.status !== 'resolved' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStatusChange('resolved')}
                disabled={loading}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                解決済みにする
              </Button>
            )}
            
            {currentIssue.status === 'resolved' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStatusChange('closed')}
                disabled={loading}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                完了にする
              </Button>
            )}

            {canEdit && (
              <Link href={`/issues/${currentIssue.id}/edit`}>
                <Button variant="outline" size="sm">
                  <Edit className="h-4 w-4 mr-2" />
                  編集
                </Button>
              </Link>
            )}
            
            {canDelete && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={loading}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                削除
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* メインコンテンツ */}
          <div className="lg:col-span-2 space-y-6">
            {/* Issue詳細 */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Issue詳細</CardTitle>
                  <div className="flex gap-2">
                    <IssueStatusBadge status={currentIssue.status} />
                    <IssuePriorityBadge priority={currentIssue.priority} />
                    <IssueCategoryBadge category={currentIssue.category} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {currentIssue.description ? (
                  <div>
                    <h3 className="font-medium mb-2">説明</h3>
                    <p className="text-gray-700 whitespace-pre-wrap">
                      {currentIssue.description}
                    </p>
                  </div>
                ) : (
                  <p className="text-gray-500 italic">説明が入力されていません</p>
                )}
              </CardContent>
            </Card>

            {/* コメント */}
            <IssueComments 
              issueId={currentIssue.id} 
              currentUserId={currentUserId}
              initialComments={currentIssue.comments || []}
            />
          </div>

          {/* サイドバー */}
          <div className="space-y-6">
            {/* 基本情報 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">基本情報</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 作成者 */}
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                    <User className="h-3 w-3" />
                    <span>作成者</span>
                  </div>
                  <p className="font-medium">
                    {currentIssue.created_by_profile?.display_name || 
                     currentIssue.created_by_profile?.email || 
                     '不明'}
                  </p>
                </div>

                {/* 担当者 */}
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                    <User className="h-3 w-3" />
                    <span>担当者</span>
                  </div>
                  <p className="font-medium">
                    {currentIssue.assigned_to_profile?.display_name || 
                     currentIssue.assigned_to_profile?.email || 
                     '未割り当て'}
                  </p>
                </div>

                <Separator />

                {/* 作成日時 */}
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                    <Calendar className="h-3 w-3" />
                    <span>作成日時</span>
                  </div>
                  <p className="font-medium">
                    {format(new Date(currentIssue.created_at), 'yyyy/MM/dd HH:mm', { locale: ja })}
                  </p>
                </div>

                {/* 更新日時 */}
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                    <Calendar className="h-3 w-3" />
                    <span>更新日時</span>
                  </div>
                  <p className="font-medium">
                    {format(new Date(currentIssue.updated_at), 'yyyy/MM/dd HH:mm', { locale: ja })}
                  </p>
                </div>

                {/* 期限 */}
                {currentIssue.due_date && (
                  <div>
                    <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                      <Calendar className="h-3 w-3" />
                      <span>期限</span>
                    </div>
                    <p className={`font-medium ${
                      new Date(currentIssue.due_date) < new Date() 
                        ? 'text-red-600' 
                        : 'text-gray-900'
                    }`}>
                      {format(new Date(currentIssue.due_date), 'yyyy/MM/dd', { locale: ja })}
                    </p>
                  </div>
                )}

                {/* 解決日時 */}
                {currentIssue.resolved_at && (
                  <div>
                    <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                      <CheckCircle className="h-3 w-3" />
                      <span>解決日時</span>
                    </div>
                    <p className="font-medium">
                      {format(new Date(currentIssue.resolved_at), 'yyyy/MM/dd HH:mm', { locale: ja })}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 関連検査記録 */}
            {currentIssue.inspection_record && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">関連検査記録</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="font-medium">
                      {currentIssue.inspection_record.record_title || 
                       `検査記録 ${currentIssue.inspection_record_id?.slice(0, 8)}`}
                    </p>
                    <div className="flex gap-2">
                      <Badge variant="outline">
                        {currentIssue.inspection_record.status || '不明'}
                      </Badge>
                      <Link href={`/inspection-records/${currentIssue.inspection_record_id}`}>
                        <Button variant="ghost" size="sm">
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}








