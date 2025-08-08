"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { Mail, AlertCircle, CheckCircle } from 'lucide-react';

interface EmailConfirmationHelperProps {
  email?: string;
}

export function EmailConfirmationHelper({ email }: EmailConfirmationHelperProps) {
  const [loading, setLoading] = useState(false);
  const [userInfo, setUserInfo] = useState<any>(null);

  useEffect(() => {
    checkUserStatus();
  }, [email]);

  const checkUserStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setUserInfo(user);
    } catch (error) {
      console.error('ユーザー情報の取得エラー:', error);
    }
  };

  const resendConfirmation = async () => {
    if (!email) {
      toast.error('メールアドレスが指定されていません');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email
      });

      if (error) {
        throw error;
      }

      toast.success('確認メールを再送信しました。メールボックスをご確認ください。');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'エラーが発生しました';
      toast.error(`確認メール送信エラー: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleManualConfirmation = async () => {
    // 開発環境用：管理者が手動でユーザーを確認済みにする
    setLoading(true);
    try {
      toast.info('開発環境では、Supabaseダッシュボードから手動で確認済みにしてください');
    } finally {
      setLoading(false);
    }
  };

  if (!email) return null;

  return (
    <Card className="w-full max-w-md mx-auto mt-4">
      <CardHeader className="info-dense">
        <CardTitle className="text-lg-dense flex items-center gap-2">
          <Mail className="h-4 w-4" />
          メール確認が必要です
        </CardTitle>
        <CardDescription>
          アカウント「{email}」の確認が完了していません
        </CardDescription>
      </CardHeader>
      <CardContent className="info-dense space-y-3">
        {userInfo && (
          <div className="p-2 bg-muted rounded text-xs-dense">
            <p><strong>ユーザー状態:</strong></p>
            <p>確認済み: {userInfo.email_confirmed_at ? 
              <CheckCircle className="inline h-3 w-3 text-green-600" /> : 
              <AlertCircle className="inline h-3 w-3 text-red-600" />
            }</p>
            <p>作成日: {new Date(userInfo.created_at).toLocaleString('ja-JP')}</p>
          </div>
        )}
        
        <div className="space-y-2">
          <Button
            onClick={resendConfirmation}
            disabled={loading}
            className="w-full"
            size="sm"
          >
            {loading ? '送信中...' : '確認メールを再送信'}
          </Button>
          
          <Button
            onClick={handleManualConfirmation}
            variant="outline"
            className="w-full"
            size="sm"
          >
            開発環境用: 手動確認方法を表示
          </Button>
        </div>

        <div className="text-xs-dense text-muted-foreground space-y-1">
          <p><strong>解決方法:</strong></p>
          <p>1. 確認メールのリンクをクリック</p>
          <p>2. Supabaseダッシュボードで手動確認</p>
          <p>3. メール確認機能を無効化（開発用）</p>
        </div>
      </CardContent>
    </Card>
  );
}
