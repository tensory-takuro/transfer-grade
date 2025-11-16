'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  CreateIssueRequest, 
  UpdateIssueRequest, 
  Issue, 
  IssuePriority, 
  IssueCategory 
} from '@/lib/types/issues';
import { Save, ArrowLeft } from 'lucide-react';

interface IssueFormProps {
  issue?: Issue;
  mode: 'create' | 'edit';
  currentUserId: string;
}

export function IssueForm({ issue, mode, currentUserId }: IssueFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<Array<{ id: string; display_name: string | null; email: string }>>([]);
  const [inspectionRecords, setInspectionRecords] = useState<Array<{ id: string; record_title: string | null }>>([]);
  
  const [formData, setFormData] = useState({
    title: issue?.title || '',
    description: issue?.description || '',
    priority: issue?.priority || 'medium' as IssuePriority,
    category: issue?.category || 'quality' as IssueCategory,
    assigned_to: issue?.assigned_to || '',
    inspection_record_id: issue?.inspection_record_id || '',
    due_date: issue?.due_date ? new Date(issue.due_date).toISOString().split('T')[0] : '',
  });

  // ユーザー一覧取得
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        console.log('Fetching users...');
        const response = await fetch('/api/admin/users');
        console.log('Users API response status:', response.status);
        if (response.ok) {
          const data = await response.json();
          console.log('Users data:', data);
          setUsers(data.users || []);
        } else {
          console.error('Failed to fetch users, status:', response.status);
        }
      } catch (error) {
        console.error('Error fetching users:', error);
      }
    };

    fetchUsers();
  }, []);

  // 検査記録一覧取得
  useEffect(() => {
    const fetchInspectionRecords = async () => {
      try {
        console.log('Fetching inspection records...');
        const response = await fetch('/api/inspection-records?limit=100');
        console.log('Inspection records API response status:', response.status);
        if (response.ok) {
          const data = await response.json();
          console.log('Inspection records data:', data);
          setInspectionRecords(data.records || []);
        } else {
          console.error('Failed to fetch inspection records, status:', response.status);
        }
      } catch (error) {
        console.error('Error fetching inspection records:', error);
      }
    };

    fetchInspectionRecords();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let response;
      
      if (mode === 'create') {
        const requestData: CreateIssueRequest = {
          ...formData,
          created_by: currentUserId,
          due_date: formData.due_date || undefined,
          assigned_to: formData.assigned_to === 'unassigned' ? undefined : formData.assigned_to || undefined,
          inspection_record_id: formData.inspection_record_id === 'none' ? undefined : formData.inspection_record_id || undefined,
        };
        
        response = await fetch('/api/issues', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestData),
        });
      } else {
        const requestData: UpdateIssueRequest = {
          ...formData,
          due_date: formData.due_date || undefined,
          assigned_to: formData.assigned_to === 'unassigned' ? undefined : formData.assigned_to || undefined,
        };
        
        response = await fetch(`/api/issues/${issue!.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestData),
        });
      }

      if (!response.ok) {
        throw new Error('Failed to save issue');
      }

      const data = await response.json();
      console.log('Issue created successfully:', data);
      router.push(`/`);
    } catch (error) {
      console.error('Error saving issue:', error);
      alert('Issueの保存に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* ヘッダー */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" size="sm" onClick={() => router.push('/')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            戻る
          </Button>
          <h1 className="text-2xl font-bold">
            {mode === 'create' ? '新規Issue作成' : 'Issue編集'}
          </h1>
        </div>

        {/* フォーム */}
        <Card>
          <CardHeader>
            <CardTitle>Issue詳細</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* タイトル */}
              <div className="space-y-2">
                <Label htmlFor="title">タイトル *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  placeholder="Issue のタイトルを入力してください"
                  required
                />
              </div>

              {/* 説明 */}
              <div className="space-y-2">
                <Label htmlFor="description">説明</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  placeholder="Issue の詳細説明を入力してください"
                  rows={4}
                />
              </div>

              {/* 優先度・カテゴリ */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>優先度</Label>
                  <Select
                    value={formData.priority}
                    onValueChange={(value: IssuePriority) => handleChange('priority', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">低</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                      <SelectItem value="critical">緊急</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>カテゴリ</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value: IssueCategory) => handleChange('category', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quality">品質</SelectItem>
                      <SelectItem value="process">プロセス</SelectItem>
                      <SelectItem value="equipment">設備</SelectItem>
                      <SelectItem value="documentation">文書</SelectItem>
                      <SelectItem value="safety">安全</SelectItem>
                      <SelectItem value="other">その他</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* 担当者 */}
              <div className="space-y-2">
                <Label>担当者</Label>
                <Select
                  value={formData.assigned_to}
                  onValueChange={(value) => handleChange('assigned_to', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="担当者を選択してください" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">未割り当て</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.display_name || user.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 期限 */}
              <div className="space-y-2">
                <Label htmlFor="due_date">期限</Label>
                <Input
                  id="due_date"
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => handleChange('due_date', e.target.value)}
                />
              </div>

              {/* 関連検査記録 */}
              <div className="space-y-2">
                <Label>関連検査記録</Label>
                <Select
                  value={formData.inspection_record_id}
                  onValueChange={(value) => handleChange('inspection_record_id', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="関連する検査記録を選択してください" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">関連なし</SelectItem>
                    {inspectionRecords.map((record) => (
                      <SelectItem key={record.id} value={record.id}>
                        {record.record_title || `検査記録 ${record.id.slice(0, 8)}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 保存ボタン */}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" disabled={loading} onClick={() => router.push('/')}>
                  キャンセル
                </Button>
                <Button type="submit" disabled={loading}>
                  <Save className="h-4 w-4 mr-2" />
                  {loading ? '保存中...' : '保存'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
