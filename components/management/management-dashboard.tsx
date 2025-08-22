"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  Shield, 
  Building,
  UserCheck,
  Settings,
  ArrowLeft
} from 'lucide-react';
import { StaffManagement } from './staff-management';
import { UserAuthManagement } from './user-auth-management';

interface ManagementDashboardProps {
  onBack?: () => void;
}

export function ManagementDashboard({ onBack }: ManagementDashboardProps) {
  const [activeTab, setActiveTab] = useState('staff');

  return (
    <div className="p-6 space-y-6">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">管理</h1>
          <p className="text-gray-600 mt-1">職員管理・ユーザー権限管理</p>
        </div>
        {onBack && (
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            戻る
          </Button>
        )}
      </div>

      {/* 概要カード */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900">職員管理</h3>
                <p className="text-sm text-gray-600">部署・役職・権限の管理</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <Shield className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900">ユーザー認証</h3>
                <p className="text-sm text-gray-600">メール基準の権限管理</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <Settings className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900">システム設定</h3>
                <p className="text-sm text-gray-600">システム全般の設定</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* タブ切り替え */}
      <Card>
        <CardHeader>
          <CardTitle>管理機能</CardTitle>
          <CardDescription>
            職員管理とユーザー認証管理を切り替えてご利用ください
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="staff" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                職員管理
              </TabsTrigger>
              <TabsTrigger value="auth" className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                ユーザー認証管理
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="staff" className="mt-6">
              <StaffManagement />
            </TabsContent>
            
            <TabsContent value="auth" className="mt-6">
              <UserAuthManagement />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
