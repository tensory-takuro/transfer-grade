"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { 
  Shield, 
  Mail, 
  Search,
  UserCheck,
  UserX,
  Clock,
  CheckCircle,
  AlertTriangle,
  Edit,
  Save,
  X
} from 'lucide-react';
import { 
  UserAuth, 
  Staff,
  PermissionLevel,
  PERMISSION_LEVEL_CONFIG
} from '@/lib/types/staff-management';

interface UserAuthManagementProps {
  onBack?: () => void;
}

export function UserAuthManagement({ onBack }: UserAuthManagementProps) {
  const [userAuthList, setUserAuthList] = useState<UserAuth[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserAuth | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // データ取得
  const fetchData = async () => {
    try {
      setLoading(true);
      
      // ユーザー認証情報の取得（実装予定）
      // const userResponse = await fetch('/api/user-auth');
      // const userData = await userResponse.json();
      // setUserAuthList(userData);
      
      // 職員一覧の取得（実装予定）
      // const staffResponse = await fetch('/api/staff');
      // const staffData = await staffResponse.json();
      // setStaffList(staffData);
      
      // 仮データ
      setUserAuthList([
        {
          id: 'auth-1',
          email: 'admin@company.com',
          email_confirmed: true,
          last_sign_in_at: '2024-01-15T10:30:00Z',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-15T10:30:00Z',
          staff_id: 'staff-1',
          permission_level: 'admin',
          is_active: true
        },
        {
          id: 'auth-2',
          email: 'inspector@company.com',
          email_confirmed: true,
          last_sign_in_at: '2024-01-14T15:20:00Z',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-14T15:20:00Z',
          staff_id: 'staff-2',
          permission_level: 'inspector',
          is_active: true
        }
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

  // 権限変更
  const handlePermissionChange = async (userId: string, newPermission: PermissionLevel) => {
    try {
      // API実装予定
      console.log('権限変更:', userId, newPermission);
      
      setUserAuthList(prev => 
        prev.map(user => 
          user.id === userId 
            ? { ...user, permission_level: newPermission }
            : user
        )
      );
      
      toast.success('権限が更新されました');
    } catch (error) {
      console.error('権限変更エラー:', error);
      toast.error('権限の変更に失敗しました');
    }
  };

  // ユーザー状態変更
  const handleUserStatusChange = async (userId: string, isActive: boolean) => {
    try {
      // API実装予定
      console.log('ユーザー状態変更:', userId, isActive);
      
      setUserAuthList(prev => 
        prev.map(user => 
          user.id === userId 
            ? { ...user, is_active: isActive }
            : user
        )
      );
      
      toast.success(`ユーザーを${isActive ? '有効' : '無効'}にしました`);
    } catch (error) {
      console.error('ユーザー状態変更エラー:', error);
      toast.error('ユーザー状態の変更に失敗しました');
    }
  };

  // 権限レベルバッジの取得
  const getPermissionBadge = (level?: PermissionLevel) => {
    if (!level) return <Badge variant="outline">未設定</Badge>;
    
    const config = PERMISSION_LEVEL_CONFIG[level];
    return (
      <Badge className={config.color}>
        <Shield className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  // ユーザー状態バッジの取得
  const getUserStatusBadge = (user: UserAuth) => {
    if (!user.is_active) {
      return (
        <Badge className="bg-red-100 text-red-800 border-red-200">
          <UserX className="h-3 w-3 mr-1" />
          無効
        </Badge>
      );
    }
    
    if (!user.email_confirmed) {
      return (
        <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
          <Clock className="h-3 w-3 mr-1" />
          未確認
        </Badge>
      );
    }
    
    return (
      <Badge className="bg-green-100 text-green-800 border-green-200">
        <CheckCircle className="h-3 w-3 mr-1" />
        有効
      </Badge>
    );
  };

  // フィルタリング済みユーザーリスト
  const filteredUsers = userAuthList.filter(user => 
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1 className="text-2xl font-bold text-gray-900">ユーザー認証管理</h1>
          <p className="text-gray-600">メールアドレス基準の権限管理</p>
        </div>
      </div>

      {/* 検索バー */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="メールアドレスで検索..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Badge variant="outline">
              {filteredUsers.length}件
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* ユーザー一覧 */}
      <div className="grid gap-4">
        {filteredUsers.map((user) => (
          <Card key={user.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <Shield className="h-6 w-6 text-purple-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-gray-500" />
                      <span className="font-medium text-gray-900">{user.email}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {getUserStatusBadge(user)}
                      {getPermissionBadge(user.permission_level)}
                    </div>
                    {user.last_sign_in_at && (
                      <div className="text-xs text-gray-500 mt-1">
                        最終ログイン: {new Date(user.last_sign_in_at).toLocaleString('ja-JP')}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {/* 権限変更 */}
                  <Select
                    value={user.permission_level || 'viewer'}
                    onValueChange={(value: PermissionLevel) => 
                      handlePermissionChange(user.id, value)
                    }
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PERMISSION_LEVEL_CONFIG).map(([level, config]) => (
                        <SelectItem key={level} value={level}>
                          {config.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  {/* 有効/無効切り替え */}
                  <Button
                    variant={user.is_active ? "outline" : "default"}
                    size="sm"
                    onClick={() => handleUserStatusChange(user.id, !user.is_active)}
                  >
                    {user.is_active ? (
                      <>
                        <UserX className="h-3 w-3 mr-1" />
                        無効化
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3 w-3 mr-1" />
                        有効化
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        
        {filteredUsers.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Shield className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600">ユーザーが見つかりませんでした</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
