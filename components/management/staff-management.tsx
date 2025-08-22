"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  Users, 
  Plus, 
  Edit, 
  Trash2, 
  Search,
  Mail,
  Phone,
  Building,
  UserCheck,
  Shield,
  Eye,
  Save,
  X
} from 'lucide-react';
import { 
  Staff, 
  Department, 
  Position, 
  PermissionLevel,
  StaffPermissions,
  PERMISSION_LEVEL_CONFIG,
  DEFAULT_PERMISSIONS
} from '@/lib/types/staff-management';

interface StaffManagementProps {
  onBack?: () => void;
}

export function StaffManagement({ onBack }: StaffManagementProps) {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // 新規職員フォーム
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    department_id: '',
    position_id: '',
    phone: '',
    employee_id: '',
    permission_level: 'inspector' as PermissionLevel,
    permissions: DEFAULT_PERMISSIONS.inspector
  });

  // データ取得
  const fetchData = async () => {
    try {
      setLoading(true);
      
      // 職員一覧の取得（実装予定）
      // const staffResponse = await fetch('/api/staff');
      // const staffData = await staffResponse.json();
      // setStaffList(staffData);
      
      // 部署一覧の取得（実装予定）
      // const deptResponse = await fetch('/api/departments');
      // const deptData = await deptResponse.json();
      // setDepartments(deptData);
      
      // 役職一覧の取得（実装予定）
      // const posResponse = await fetch('/api/positions');
      // const posData = await posResponse.json();
      // setPositions(posData);
      
      // 仮データ
      setDepartments([
        { id: '1', name: '品質管理部', created_at: '', updated_at: '' },
        { id: '2', name: '製造部', created_at: '', updated_at: '' },
        { id: '3', name: '技術部', created_at: '', updated_at: '' }
      ]);
      
      setPositions([
        { id: '1', name: '部長', level: 1, created_at: '', updated_at: '' },
        { id: '2', name: '課長', level: 2, created_at: '', updated_at: '' },
        { id: '3', name: '主任', level: 3, created_at: '', updated_at: '' },
        { id: '4', name: '検査員', level: 4, created_at: '', updated_at: '' }
      ]);
      
    } catch (error) {
      console.error('データ取得エラー:', error);
      toast.error('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 職員作成
  const handleCreateStaff = async () => {
    try {
      // API実装予定
      console.log('職員作成:', newStaff);
      toast.success('職員が作成されました');
      setIsCreating(false);
      setNewStaff({
        name: '',
        email: '',
        department_id: '',
        position_id: '',
        phone: '',
        employee_id: '',
        permission_level: 'inspector',
        permissions: DEFAULT_PERMISSIONS.inspector
      });
      fetchData();
    } catch (error) {
      console.error('職員作成エラー:', error);
      toast.error('職員の作成に失敗しました');
    }
  };

  // 権限レベル変更時の処理
  const handlePermissionLevelChange = (level: PermissionLevel) => {
    setNewStaff(prev => ({
      ...prev,
      permission_level: level,
      permissions: DEFAULT_PERMISSIONS[level]
    }));
  };

  // 権限レベルバッジの取得
  const getPermissionBadge = (level: PermissionLevel) => {
    const config = PERMISSION_LEVEL_CONFIG[level];
    return (
      <Badge className={config.color}>
        <Shield className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  // フィルタリング済み職員リスト
  const filteredStaff = staffList.filter(staff => 
    staff.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    staff.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    staff.department_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">職員管理</h1>
          <p className="text-gray-600">職員情報と権限の管理</p>
        </div>
        <Button onClick={() => setIsCreating(true)}>
          <Plus className="h-4 w-4 mr-2" />
          新規職員登録
        </Button>
      </div>

      {/* 検索バー */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="職員名、メールアドレス、部署で検索..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Badge variant="outline">
              {filteredStaff.length}件
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* 職員一覧 */}
      <div className="grid gap-4">
        {filteredStaff.map((staff) => (
          <Card key={staff.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{staff.name}</h3>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Mail className="h-3 w-3" />
                      <span>{staff.email}</span>
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Building className="h-3 w-3" />
                        <span>{staff.department_name}</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <UserCheck className="h-3 w-3" />
                        <span>{staff.position_name}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getPermissionBadge(staff.permission_level)}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedStaff(staff);
                      setIsEditing(true);
                    }}
                  >
                    <Edit className="h-3 w-3 mr-1" />
                    編集
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        
        {filteredStaff.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Users className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600">職員が見つかりませんでした</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 新規職員登録モーダル */}
      {isCreating && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                新規職員登録
              </CardTitle>
              <CardDescription>
                職員情報と権限を設定してください
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              
              {/* 基本情報 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">氏名 *</Label>
                  <Input
                    id="name"
                    value={newStaff.name}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="山田太郎"
                  />
                </div>
                <div>
                  <Label htmlFor="email">メールアドレス *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={newStaff.email}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="yamada@company.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="department">部署 *</Label>
                  <Select
                    value={newStaff.department_id}
                    onValueChange={(value) => setNewStaff(prev => ({ ...prev, department_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="部署を選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="position">役職 *</Label>
                  <Select
                    value={newStaff.position_id}
                    onValueChange={(value) => setNewStaff(prev => ({ ...prev, position_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="役職を選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {positions.map((pos) => (
                        <SelectItem key={pos.id} value={pos.id}>
                          {pos.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="phone">電話番号</Label>
                  <Input
                    id="phone"
                    value={newStaff.phone}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="03-1234-5678"
                  />
                </div>
                <div>
                  <Label htmlFor="employee_id">社員番号</Label>
                  <Input
                    id="employee_id"
                    value={newStaff.employee_id}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, employee_id: e.target.value }))}
                    placeholder="EMP001"
                  />
                </div>
              </div>

              {/* 権限設定 */}
              <div>
                <Label htmlFor="permission_level">権限レベル *</Label>
                <Select
                  value={newStaff.permission_level}
                  onValueChange={handlePermissionLevelChange}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PERMISSION_LEVEL_CONFIG).map(([level, config]) => (
                      <SelectItem key={level} value={level}>
                        <div className="flex items-center gap-2">
                          <Shield className="h-3 w-3" />
                          <span>{config.label}</span>
                          <span className="text-xs text-gray-500">- {config.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 詳細権限設定 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">詳細権限設定</CardTitle>
                  <CardDescription>
                    権限レベルに基づいた設定（カスタマイズ可能）
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <h4 className="font-medium mb-2">検査記録関連</h4>
                      <div className="space-y-1">
                        <label className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={newStaff.permissions.can_create_inspection_records}
                            onChange={(e) => setNewStaff(prev => ({
                              ...prev,
                              permissions: {
                                ...prev.permissions,
                                can_create_inspection_records: e.target.checked
                              }
                            }))}
                          />
                          <span>作成</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={newStaff.permissions.can_edit_inspection_records}
                            onChange={(e) => setNewStaff(prev => ({
                              ...prev,
                              permissions: {
                                ...prev.permissions,
                                can_edit_inspection_records: e.target.checked
                              }
                            }))}
                          />
                          <span>編集</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={newStaff.permissions.can_approve_inspection_records}
                            onChange={(e) => setNewStaff(prev => ({
                              ...prev,
                              permissions: {
                                ...prev.permissions,
                                can_approve_inspection_records: e.target.checked
                              }
                            }))}
                          />
                          <span>承認</span>
                        </label>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="font-medium mb-2">マスタデータ関連</h4>
                      <div className="space-y-1">
                        <label className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={newStaff.permissions.can_create_master_data}
                            onChange={(e) => setNewStaff(prev => ({
                              ...prev,
                              permissions: {
                                ...prev.permissions,
                                can_create_master_data: e.target.checked
                              }
                            }))}
                          />
                          <span>作成</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={newStaff.permissions.can_edit_master_data}
                            onChange={(e) => setNewStaff(prev => ({
                              ...prev,
                              permissions: {
                                ...prev.permissions,
                                can_edit_master_data: e.target.checked
                              }
                            }))}
                          />
                          <span>編集</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* アクションボタン */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setIsCreating(false)}>
                  <X className="h-4 w-4 mr-1" />
                  キャンセル
                </Button>
                <Button onClick={handleCreateStaff}>
                  <Save className="h-4 w-4 mr-1" />
                  職員を登録
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
