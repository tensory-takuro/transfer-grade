"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { EmailConfirmationHelper } from './email-confirmation-helper';

interface AuthFormProps {
  mode: 'signin' | 'signup';
  onModeChange: (mode: 'signin' | 'signup') => void;
}

export function AuthForm({ mode, onModeChange }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showEmailHelper, setShowEmailHelper] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success('ログインしました');
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        toast.success('アカウントを作成しました。確認メールをご確認ください。');
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'エラーが発生しました';
      
      // メール確認エラーの場合はヘルパーを表示
      if (errorMessage.includes('email') && errorMessage.includes('confirm')) {
        setShowEmailHelper(true);
        toast.error('メールアドレスの確認が必要です');
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-full max-w-md space-y-4">
        <Card className="w-full">
        <CardHeader className="info-dense">
          <CardTitle className="text-lg-dense">
            {mode === 'signin' ? 'ログイン' : 'アカウント作成'}
          </CardTitle>
          <CardDescription>
            {mode === 'signin' 
              ? '受入れ検査自動化システムにアクセス'
              : '新しいアカウントを作成してください'
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="info-dense">
          <form onSubmit={handleSubmit} className="dense-layout">
            <div>
              <Label htmlFor="email">メールアドレス</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="password">パスワード</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading 
                ? '処理中...' 
                : mode === 'signin' 
                  ? 'ログイン' 
                  : 'アカウント作成'
              }
            </Button>
            <div className="text-center">
              <Button
                type="button"
                variant="link"
                onClick={() => onModeChange(mode === 'signin' ? 'signup' : 'signin')}
                className="text-xs-dense"
              >
                {mode === 'signin' 
                  ? 'アカウントをお持ちでない方はこちら' 
                  : 'すでにアカウントをお持ちの方はこちら'
                }
              </Button>
            </div>
          </form>
        </CardContent>
        </Card>
        
        {/* メール確認ヘルパー */}
        {showEmailHelper && (
          <EmailConfirmationHelper email={email} />
        )}
      </div>
    </div>
  );
}
