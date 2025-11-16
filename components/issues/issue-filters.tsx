'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IssueFilters, IssueStatus, IssuePriority, IssueCategory } from '@/lib/types/issues';
import { Search, X } from 'lucide-react';

interface IssueFiltersProps {
  filters: IssueFilters;
  onFiltersChange: (filters: IssueFilters) => void;
  onClearFilters: () => void;
}

export function IssueFiltersComponent({ filters, onFiltersChange, onClearFilters }: IssueFiltersProps) {
  const handleFilterChange = (key: keyof IssueFilters, value: string | undefined) => {
    // "all" や特殊な値は undefined に変換
    const filterValue = value === 'all' || value === 'unassigned' || value === 'none' ? undefined : value;
    onFiltersChange({
      ...filters,
      [key]: filterValue,
    });
  };

  const hasActiveFilters = Object.values(filters).some(value => value !== undefined && value !== '');

  return (
    <div className="bg-white p-4 rounded-lg border space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">フィルター</h3>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClearFilters}>
            <X className="h-4 w-4 mr-1" />
            クリア
          </Button>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 検索 */}
        <div className="space-y-2">
          <Label htmlFor="search">検索</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              id="search"
              placeholder="タイトルや説明で検索"
              value={filters.search || ''}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* ステータス */}
        <div className="space-y-2">
          <Label>ステータス</Label>
          <Select
            value={filters.status || ''}
            onValueChange={(value) => handleFilterChange('status', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="全て" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全て</SelectItem>
              <SelectItem value="open">未対応</SelectItem>
              <SelectItem value="in_progress">対応中</SelectItem>
              <SelectItem value="resolved">解決済み</SelectItem>
              <SelectItem value="closed">完了</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 優先度 */}
        <div className="space-y-2">
          <Label>優先度</Label>
          <Select
            value={filters.priority || ''}
            onValueChange={(value) => handleFilterChange('priority', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="全て" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全て</SelectItem>
              <SelectItem value="low">低</SelectItem>
              <SelectItem value="medium">中</SelectItem>
              <SelectItem value="high">高</SelectItem>
              <SelectItem value="critical">緊急</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* カテゴリ */}
        <div className="space-y-2">
          <Label>カテゴリ</Label>
          <Select
            value={filters.category || ''}
            onValueChange={(value) => handleFilterChange('category', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="全て" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全て</SelectItem>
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
    </div>
  );
}
