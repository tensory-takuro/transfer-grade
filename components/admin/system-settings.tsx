"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
// import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  Settings, 
  Save, 
  RefreshCw, 
  Shield, 
  Database, 
  Bot, 
  Mail, 
  FileText,
  CheckCircle,
  AlertTriangle,
  Info,
  Loader2
} from 'lucide-react';

interface SystemConfig {
  id: string;
  category: string;
  key: string;
  value: string;
  data_type: 'string' | 'number' | 'boolean' | 'json';
  description: string;
  is_sensitive: boolean;
  updated_at: string;
}

interface ValidationRule {
  id: string;
  rule_name: string;
  rule_type: 'dimensional' | 'container_number' | 'grade_matching' | 'tolerance';
  conditions: any;
  actions: any;
  is_active: boolean;
  priority: number;
  description: string;
}

export function SystemSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configs, setConfigs] = useState<Record<string, SystemConfig[]>>({});
  const [validationRules, setValidationRules] = useState<ValidationRule[]>([]);
  const [activeTab, setActiveTab] = useState('general');

  // システム設定の取得
  const fetchSystemConfigs = async () => {
    try {
      setLoading(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const response = await fetch('/api/admin/system-config', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '設定の取得に失敗しました');
      }

      const data = await response.json();
      setConfigs(data.configs || {});

    } catch (error: any) {
      console.error('Config fetch error:', error);
      toast.error(`設定取得エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 検証ルールの取得
  const fetchValidationRules = async () => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const response = await fetch('/api/admin/validation-rules', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setValidationRules(data.rules || []);
      }

    } catch (error: any) {
      console.error('Validation rules fetch error:', error);
    }
  };

  useEffect(() => {
    fetchSystemConfigs();
    fetchValidationRules();
  }, []);

  // 設定値の更新
  const updateConfig = async (config: SystemConfig, newValue: string) => {
    try {
      setSaving(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('認証が必要です');

      const response = await fetch('/api/admin/system-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          id: config.id,
          value: newValue,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '設定の更新に失敗しました');
      }

      toast.success('設定が更新されました');
      fetchSystemConfigs(); // 最新データを再取得

    } catch (error: any) {
      console.error('Config update error:', error);
      toast.error(`設定更新エラー: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  // 設定値表示コンポーネント
  const ConfigField = ({ config }: { config: SystemConfig }) => {
    const [localValue, setLocalValue] = useState(config.value);
    const [hasChanges, setHasChanges] = useState(false);

    const handleValueChange = (newValue: string) => {
      setLocalValue(newValue);
      setHasChanges(newValue !== config.value);
    };

    const handleSave = () => {
      updateConfig(config, localValue);
      setHasChanges(false);
    };

    const getValueInput = () => {
      switch (config.data_type) {
        case 'boolean':
          return (
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={localValue === 'true'}
                onChange={(e) => handleValueChange(e.target.checked.toString())}
                className="rounded border border-input"
              />
              <span className="text-sm">{localValue === 'true' ? '有効' : '無効'}</span>
            </div>
          );
        
        case 'number':
          return (
            <Input
              type="number"
              value={localValue}
              onChange={(e) => handleValueChange(e.target.value)}
              className="max-w-xs"
            />
          );
        
        case 'json':
          return (
            <Textarea
              value={localValue}
              onChange={(e) => handleValueChange(e.target.value)}
              className="font-mono text-sm"
              rows={4}
            />
          );
        
        default:
          return (
            <Input
              type={config.is_sensitive ? 'password' : 'text'}
              value={localValue}
              onChange={(e) => handleValueChange(e.target.value)}
              className="max-w-md"
            />
          );
      }
    };

    return (
      <div className="space-y-2 p-4 border rounded">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">{config.key}</Label>
            {config.is_sensitive && (
              <Badge variant="secondary" className="ml-2 text-xs">機密</Badge>
            )}
          </div>
          {hasChanges && (
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Save className="h-3 w-3 mr-1" />
              )}
              保存
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{config.description}</p>
        {getValueInput()}
        <div className="text-xs text-muted-foreground">
          最終更新: {new Date(config.updated_at).toLocaleString()}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <Card className="info-dense">
        <CardContent className="info-dense p-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-3" />
          <p className="text-muted-foreground">設定を読み込み中...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="info-dense">
        <CardHeader className="info-dense">
          <CardTitle className="text-lg-dense flex items-center gap-2">
            <Settings className="h-5 w-5" />
            システム設定管理
          </CardTitle>
          <CardDescription className="text-xs-dense">
            システム全体の設定と検証ルールを管理できます
          </CardDescription>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="general" className="text-xs">
            <Settings className="h-3 w-3 mr-1" />
            一般
          </TabsTrigger>
          <TabsTrigger value="security" className="text-xs">
            <Shield className="h-3 w-3 mr-1" />
            セキュリティ
          </TabsTrigger>
          <TabsTrigger value="database" className="text-xs">
            <Database className="h-3 w-3 mr-1" />
            データベース
          </TabsTrigger>
          <TabsTrigger value="ai" className="text-xs">
            <Bot className="h-3 w-3 mr-1" />
            AI/LLM
          </TabsTrigger>
          <TabsTrigger value="notification" className="text-xs">
            <Mail className="h-3 w-3 mr-1" />
            通知
          </TabsTrigger>
          <TabsTrigger value="validation" className="text-xs">
            <FileText className="h-3 w-3 mr-1" />
            検証ルール
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">一般設定</CardTitle>
              <CardDescription className="text-xs-dense">
                システム全体の基本設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {configs.general?.map(config => (
                <ConfigField key={config.id} config={config} />
              ))}
              {(!configs.general || configs.general.length === 0) && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    一般設定がありません。システム管理者に確認してください。
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">セキュリティ設定</CardTitle>
              <CardDescription className="text-xs-dense">
                認証・認可・セキュリティ関連の設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {configs.security?.map(config => (
                <ConfigField key={config.id} config={config} />
              ))}
              {(!configs.security || configs.security.length === 0) && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    セキュリティ設定がありません。セキュリティポリシーを確認してください。
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="database" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">データベース設定</CardTitle>
              <CardDescription className="text-xs-dense">
                データベース接続・性能関連の設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {configs.database?.map(config => (
                <ConfigField key={config.id} config={config} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">AI/LLM設定</CardTitle>
              <CardDescription className="text-xs-dense">
                OCR・LLM検証関連の設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {configs.ai?.map(config => (
                <ConfigField key={config.id} config={config} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notification" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">通知設定</CardTitle>
              <CardDescription className="text-xs-dense">
                メール・アラート関連の設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {configs.notification?.map(config => (
                <ConfigField key={config.id} config={config} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="validation" className="space-y-4">
          <Card className="info-dense">
            <CardHeader className="info-dense">
              <CardTitle className="text-md-dense">検証ルール設定</CardTitle>
              <CardDescription className="text-xs-dense">
                AI検証・データ検証のルール設定
              </CardDescription>
            </CardHeader>
            <CardContent className="info-dense space-y-4">
              {validationRules.map(rule => (
                <div key={rule.id} className="p-4 border rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">{rule.rule_name}</h4>
                      <Badge variant={rule.is_active ? 'default' : 'secondary'}>
                        {rule.is_active ? '有効' : '無効'}
                      </Badge>
                    </div>
                    <Badge variant="outline">{rule.rule_type}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{rule.description}</p>
                  <div className="text-xs text-muted-foreground">
                    優先度: {rule.priority}
                  </div>
                </div>
              ))}
              {validationRules.length === 0 && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    検証ルールがありません。新しいルールを作成してください。
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
