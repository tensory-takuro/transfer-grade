"use client";

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  Settings, 
  Shield, 
  Database, 
  Users, 
  FileText, 
  Activity, 
  BarChart3,
  ArrowLeft
} from 'lucide-react';

import { SystemSettings } from './system-settings';
import { AuditLogViewer } from './audit-log-viewer';
import { MasterDataManager } from '../master-data/master-data-manager';

interface AdminDashboardProps {
  onBack: () => void;
}

export function AdminDashboard({ onBack }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">システム管理</h1>
          <p className="text-muted-foreground">
            システム設定、ユーザー管理、監査ログなど、管理機能を統合管理できます
          </p>
        </div>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          ダッシュボードに戻る
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview" className="text-xs">
            <BarChart3 className="h-3 w-3 mr-1" />
            概要
          </TabsTrigger>
          <TabsTrigger value="system" className="text-xs">
            <Settings className="h-3 w-3 mr-1" />
            システム設定
          </TabsTrigger>
          <TabsTrigger value="master-data" className="text-xs">
            <Database className="h-3 w-3 mr-1" />
            マスタデータ
          </TabsTrigger>
          <TabsTrigger value="audit" className="text-xs">
            <Shield className="h-3 w-3 mr-1" />
            監査ログ
          </TabsTrigger>
          <TabsTrigger value="users" className="text-xs">
            <Users className="h-3 w-3 mr-1" />
            ユーザー管理
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="info-dense">
              <CardHeader className="info-dense">
                <CardTitle className="text-md-dense flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  システム設定
                </CardTitle>
                <CardDescription className="text-xs-dense">
                  システム全体の設定管理
                </CardDescription>
              </CardHeader>
              <CardContent className="info-dense">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">メンテナンスモード</span>
                    <Badge variant="secondary">無効</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">システムバージョン</span>
                    <Badge variant="outline">v1.0.0</Badge>
                  </div>
                  <Button 
                    size="sm" 
                    className="w-full mt-2"
                    onClick={() => setActiveTab('system')}
                  >
                    設定管理
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="info-dense">
              <CardHeader className="info-dense">
                <CardTitle className="text-md-dense flex items-center gap-2">
                  <Database className="h-4 w-4" />
                  マスタデータ
                </CardTitle>
                <CardDescription className="text-xs-dense">
                  検証ルール・設定データ管理
                </CardDescription>
              </CardHeader>
              <CardContent className="info-dense">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">登録カテゴリ数</span>
                    <Badge variant="outline">8</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">総データ数</span>
                    <Badge variant="outline">150+</Badge>
                  </div>
                  <Button 
                    size="sm" 
                    className="w-full mt-2"
                    onClick={() => setActiveTab('master-data')}
                  >
                    データ管理
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="info-dense">
              <CardHeader className="info-dense">
                <CardTitle className="text-md-dense flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  監査ログ
                </CardTitle>
                <CardDescription className="text-xs-dense">
                  操作履歴・セキュリティ監査
                </CardDescription>
              </CardHeader>
              <CardContent className="info-dense">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">本日のアクティビティ</span>
                    <Badge variant="outline">25</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">セキュリティ状態</span>
                    <Badge className="bg-green-100 text-green-800">正常</Badge>
                  </div>
                  <Button 
                    size="sm" 
                    className="w-full mt-2"
                    onClick={() => setActiveTab('audit')}
                  >
                    ログ確認
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="info-dense">
              <CardHeader className="info-dense">
                <CardTitle className="text-md-dense flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  ユーザー管理
                </CardTitle>
                <CardDescription className="text-xs-dense">
                  ユーザー・権限管理
                </CardDescription>
              </CardHeader>
              <CardContent className="info-dense">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">アクティブユーザー</span>
                    <Badge variant="outline">5</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">管理者権限</span>
                    <Badge variant="outline">2</Badge>
                  </div>
                  <Button 
                    size="sm" 
                    className="w-full mt-2"
                    onClick={() => setActiveTab('users')}
                  >
                    ユーザー管理
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* システム状態監視 */}
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense flex items-center gap-2">
                <Activity className="h-4 w-4" />
                システム状態監視
              </CardTitle>
              <CardDescription className="text-xs-dense">
                システムのリアルタイム状態を表示
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">99.9%</div>
                  <div className="text-sm text-muted-foreground">システム稼働率</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">125ms</div>
                  <div className="text-sm text-muted-foreground">平均応答時間</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">1,247</div>
                  <div className="text-sm text-muted-foreground">本日の処理数</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">0</div>
                  <div className="text-sm text-muted-foreground">エラー数</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="system">
          <SystemSettings />
        </TabsContent>

        <TabsContent value="master-data">
          <MasterDataManager 
            onDataUpdated={() => {
              // マスタデータ更新時の処理
              console.log('Master data updated');
            }}
          />
        </TabsContent>

        <TabsContent value="audit">
          <AuditLogViewer />
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense flex items-center gap-2">
                <Users className="h-4 w-4" />
                ユーザー管理
              </CardTitle>
              <CardDescription className="text-xs-dense">
                システムユーザーとロール管理（実装予定）
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense">
              <div className="text-center py-8">
                <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">ユーザー管理機能</h3>
                <p className="text-muted-foreground mb-4">
                  ユーザー管理機能は次のフェーズで実装予定です
                </p>
                <div className="space-y-2 text-sm text-left max-w-md mx-auto">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>ユーザー一覧・検索</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>ロール・権限管理</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>アカウント有効化・無効化</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>ユーザー招待機能</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

