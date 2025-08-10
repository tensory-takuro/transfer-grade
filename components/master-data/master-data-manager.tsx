"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Save, 
  X, 
  Search, 
  Filter,
  Database,
  Settings,
  CheckCircle,
  AlertTriangle,
  Info
} from 'lucide-react';

interface MasterDataItem {
  id: string;
  category: string;
  key: string;
  value: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface MasterDataCategories {
  [key: string]: string;
}

interface MasterDataManagerProps {
  onDataUpdated?: () => void;
  onBack?: () => void;
}

export function MasterDataManager({ onDataUpdated, onBack }: MasterDataManagerProps) {
  const [data, setData] = useState<Record<string, MasterDataItem[]>>({});
  const [categories, setCategories] = useState<MasterDataCategories>({});
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingItem, setEditingItem] = useState<MasterDataItem | null>(null);
  const [creatingItem, setCreatingItem] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // 新規作成フォーム
  const [newItem, setNewItem] = useState({
    category: '',
    key: '',
    value: '',
    description: '',
  });

  // マスタデータの取得
  const fetchMasterData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/master-data');
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'マスタデータの取得に失敗しました');
      }

      const result = await response.json();
      setData(result.data || {});
      setCategories(result.categories || {});

    } catch (error: any) {
      console.error('Master data fetch error:', error);
      toast.error(`マスタデータ取得エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 新規作成
  const handleCreate = async () => {
    try {
      if (!newItem.category || !newItem.key || !newItem.value) {
        toast.error('カテゴリ、キー、値は必須項目です');
        return;
      }

      const response = await fetch('/api/master-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newItem),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'マスタデータの作成に失敗しました');
      }

      toast.success('マスタデータが作成されました');
      setCreatingItem(false);
      setNewItem({ category: '', key: '', value: '', description: '' });
      fetchMasterData();
      onDataUpdated?.();

    } catch (error: any) {
      console.error('Create error:', error);
      toast.error(`作成エラー: ${error.message}`);
    }
  };

  // 更新
  const handleUpdate = async () => {
    if (!editingItem) return;

    try {
      const response = await fetch('/api/master-data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editingItem),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'マスタデータの更新に失敗しました');
      }

      toast.success('マスタデータが更新されました');
      setEditingItem(null);
      fetchMasterData();
      onDataUpdated?.();

    } catch (error: any) {
      console.error('Update error:', error);
      toast.error(`更新エラー: ${error.message}`);
    }
  };

  // 削除
  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/master-data?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'マスタデータの削除に失敗しました');
      }

      toast.success('マスタデータが削除されました');
      setDeleteConfirm(null);
      fetchMasterData();
      onDataUpdated?.();

    } catch (error: any) {
      console.error('Delete error:', error);
      toast.error(`削除エラー: ${error.message}`);
    }
  };

  // 初回ロード
  useEffect(() => {
    fetchMasterData();
  }, []);

  // フィルタリング済みデータ
  const getFilteredData = () => {
    const allItems = Object.values(data).flat();
    
    return allItems.filter(item => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch = !searchTerm || 
        item.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.value.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchesCategory && matchesSearch;
    });
  };

  const filteredData = getFilteredData();

  // カテゴリ別統計
  const getCategoryStats = () => {
    const stats: Record<string, number> = {};
    Object.entries(data).forEach(([category, items]) => {
      stats[category] = items.length;
    });
    return stats;
  };

  const categoryStats = getCategoryStats();

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Database className="h-6 w-6" />
            マスタデータ管理
          </h2>
          <p className="text-muted-foreground">
            システムで使用する基準データの管理・設定
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="outline" onClick={onBack}>
              ダッシュボードに戻る
            </Button>
          )}
          <Dialog open={creatingItem} onOpenChange={setCreatingItem}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-1" />
                新規作成
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新規マスタデータ作成</DialogTitle>
                <DialogDescription>
                  新しいマスタデータ項目を作成します
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="category">カテゴリ</Label>
                  <Select value={newItem.category} onValueChange={(value) => setNewItem(prev => ({ ...prev, category: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="カテゴリを選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(categories).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="key">キー</Label>
                  <Input
                    id="key"
                    value={newItem.key}
                    onChange={(e) => setNewItem(prev => ({ ...prev, key: e.target.value }))}
                    placeholder="例: grade_a, standard_tolerance"
                  />
                </div>
                
                <div>
                  <Label htmlFor="value">値</Label>
                  <Input
                    id="value"
                    value={newItem.value}
                    onChange={(e) => setNewItem(prev => ({ ...prev, value: e.target.value }))}
                    placeholder="実際の値"
                  />
                </div>
                
                <div>
                  <Label htmlFor="description">説明（任意）</Label>
                  <Textarea
                    id="description"
                    value={newItem.description}
                    onChange={(e) => setNewItem(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="この項目の説明や用途"
                    rows={3}
                  />
                </div>
              </div>
              
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreatingItem(false)}>
                  キャンセル
                </Button>
                <Button onClick={handleCreate}>
                  <Save className="h-4 w-4 mr-1" />
                  作成
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 統計カード */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">総項目数</p>
                <p className="text-2xl font-bold">{Object.values(data).flat().length}</p>
              </div>
              <Database className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">カテゴリ数</p>
                <p className="text-2xl font-bold">{Object.keys(categories).length}</p>
              </div>
              <Settings className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">最大カテゴリ</p>
                <p className="text-lg font-bold">
                  {Object.entries(categoryStats).length > 0 
                    ? Object.entries(categoryStats).reduce((a, b) => categoryStats[a[0]] > categoryStats[b[0]] ? a : b)[0]
                    : '-'
                  }
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">検索結果</p>
                <p className="text-2xl font-bold">{filteredData.length}</p>
              </div>
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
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
                  placeholder="キー、値、説明で検索..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* カテゴリフィルタ */}
            <div className="w-full md:w-48">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger>
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="カテゴリ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全カテゴリ</SelectItem>
                  {Object.entries(categories).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label} ({categoryStats[key] || 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* データテーブル */}
      <Card>
        <CardHeader>
          <CardTitle>マスタデータ一覧</CardTitle>
          <CardDescription>
            {filteredData.length}件のデータを表示中
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">マスタデータを読み込み中...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="p-8 text-center">
              <Database className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-2">
                {searchTerm ? '検索条件に一致するデータが見つかりません' : 'マスタデータがありません'}
              </p>
              <Button onClick={() => setCreatingItem(true)} variant="outline">
                <Plus className="h-4 w-4 mr-1" />
                最初のデータを作成
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>カテゴリ</TableHead>
                    <TableHead>キー</TableHead>
                    <TableHead>値</TableHead>
                    <TableHead>説明</TableHead>
                    <TableHead>更新日時</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant="outline">
                          {categories[item.category] || item.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {item.key}
                      </TableCell>
                      <TableCell>
                        {item.value}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={item.description || ''}>
                          {item.description || '-'}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(item.updated_at).toLocaleDateString('ja-JP')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingItem(item)}
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>マスタデータ編集</DialogTitle>
                                <DialogDescription>
                                  データ項目を編集します
                                </DialogDescription>
                              </DialogHeader>
                              
                              {editingItem && (
                                <div className="space-y-4">
                                  <div>
                                    <Label>カテゴリ</Label>
                                    <Select 
                                      value={editingItem.category} 
                                      onValueChange={(value) => setEditingItem(prev => prev ? ({ ...prev, category: value }) : null)}
                                    >
                                      <SelectTrigger>
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {Object.entries(categories).map(([key, label]) => (
                                          <SelectItem key={key} value={key}>{label}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  
                                  <div>
                                    <Label>キー</Label>
                                    <Input
                                      value={editingItem.key}
                                      onChange={(e) => setEditingItem(prev => prev ? ({ ...prev, key: e.target.value }) : null)}
                                    />
                                  </div>
                                  
                                  <div>
                                    <Label>値</Label>
                                    <Input
                                      value={editingItem.value}
                                      onChange={(e) => setEditingItem(prev => prev ? ({ ...prev, value: e.target.value }) : null)}
                                    />
                                  </div>
                                  
                                  <div>
                                    <Label>説明</Label>
                                    <Textarea
                                      value={editingItem.description || ''}
                                      onChange={(e) => setEditingItem(prev => prev ? ({ ...prev, description: e.target.value }) : null)}
                                      rows={3}
                                    />
                                  </div>
                                </div>
                              )}
                              
                              <DialogFooter>
                                <Button variant="outline" onClick={() => setEditingItem(null)}>
                                  キャンセル
                                </Button>
                                <Button onClick={handleUpdate}>
                                  <Save className="h-4 w-4 mr-1" />
                                  更新
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                          
                          <Dialog open={deleteConfirm === item.id} onOpenChange={(open) => setDeleteConfirm(open ? item.id : null)}>
                            <DialogTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>削除確認</DialogTitle>
                                <DialogDescription>
                                  このマスタデータを削除しますか？この操作は取り消せません。
                                </DialogDescription>
                              </DialogHeader>
                              
                              <Alert>
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                  <strong>{item.key}: {item.value}</strong> を削除します
                                </AlertDescription>
                              </Alert>
                              
                              <DialogFooter>
                                <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
                                  キャンセル
                                </Button>
                                <Button variant="destructive" onClick={() => handleDelete(item.id)}>
                                  <Trash2 className="h-4 w-4 mr-1" />
                                  削除
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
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
    </div>
  );
}
