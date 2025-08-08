"use client";

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Upload, FileText, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { UploadManager } from '@/components/file-upload/upload-manager';
import { OCRProcessor } from '@/components/ocr/ocr-processor';
import { LLMValidator } from '@/components/llm/llm-validator';
import { useState } from 'react';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [recentUploads, setRecentUploads] = useState<any[]>([]);
  const [ocrResults, setOcrResults] = useState<any[]>([]);
  const [llmResults, setLlmResults] = useState<any[]>([]);

  // ファイルアップロード完了時のコールバック
  const handleUploadComplete = (results: any[]) => {
    console.log('Upload completed:', results);
    setRecentUploads(prev => [...results, ...prev].slice(0, 5)); // 最新5件を保持
  };

  // OCR処理完了時のコールバック
  const handleOCRComplete = (results: any[]) => {
    console.log('OCR completed:', results);
    setOcrResults(results);
    // OCR完了後、アップロード済みファイルのデータを更新
    setRecentUploads(prev => 
      prev.map(file => {
        const ocrResult = results.find(r => r.file_id === file.id);
        return ocrResult ? { ...file, ...ocrResult } : file;
      })
    );
  };

  // LLM検証完了時のコールバック
  const handleLLMComplete = (results: any[]) => {
    console.log('LLM validation completed:', results);
    setLlmResults(results);
  };

  return (
    <div className="p-4">
      {/* ヘッダー */}
      <header className="flex justify-between items-center mb-4 pb-2 border-b">
        <div>
          <h1 className="text-lg-dense">受入れ検査自動化システム</h1>
          <p className="text-xs-dense text-muted-foreground">
            ようこそ、{user?.email}さん
          </p>
        </div>
        <Button variant="outline" onClick={signOut} size="sm">
          ログアウト
        </Button>
      </header>

      {/* ダッシュボード内容 */}
      <div className="full-width-grid">
        {/* メインコンテンツエリア */}
        <div className="col-span-wide">
          {/* 統計カード */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            <Card className="info-dense">
              <CardContent className="pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs-dense text-muted-foreground">今日の処理数</p>
                    <p className="text-lg-dense">12</p>
                  </div>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="info-dense">
              <CardContent className="pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs-dense text-muted-foreground">合格数</p>
                    <p className="text-lg-dense text-green-600">9</p>
                  </div>
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="info-dense">
              <CardContent className="pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs-dense text-muted-foreground">不合格数</p>
                    <p className="text-lg-dense text-red-600">2</p>
                  </div>
                  <XCircle className="h-4 w-4 text-red-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="info-dense">
              <CardContent className="pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs-dense text-muted-foreground">処理中</p>
                    <p className="text-lg-dense text-yellow-600">1</p>
                  </div>
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ファイルアップロードセクション */}
          <div className="mb-4">
            <UploadManager 
              onUploadComplete={handleUploadComplete}
              maxFiles={10}
            />
          </div>

          {/* OCR処理セクション */}
          {recentUploads.length > 0 && (
            <div className="mb-4">
              <OCRProcessor
                uploadedFiles={recentUploads}
                onProcessingComplete={handleOCRComplete}
              />
            </div>
          )}

          {/* LLM検証セクション */}
          {ocrResults.length > 0 && (
            <div className="mb-4">
              <LLMValidator
                uploadedFiles={recentUploads}
                onValidationComplete={handleLLMComplete}
              />
            </div>
          )}

          {/* 最近の処理履歴 */}
          <Card>
            <CardHeader className="info-dense">
              <CardTitle className="text-lg-dense">最近の処理履歴</CardTitle>
            </CardHeader>
            <CardContent className="info-dense">
              <div className="space-y-2">
                {[
                  { id: 'R-2025-001', date: '2025-01-16', status: 'completed', result: 'pass' },
                  { id: 'R-2025-002', date: '2025-01-16', status: 'completed', result: 'fail' },
                  { id: 'R-2025-003', date: '2025-01-16', status: 'processing', result: null },
                ].map((record) => (
                  <div key={record.id} className="flex items-center justify-between p-2 border rounded">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{record.id}</span>
                      <span className="text-xs-dense text-muted-foreground">{record.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {record.status === 'processing' ? (
                        <Badge variant="secondary">処理中</Badge>
                      ) : record.result === 'pass' ? (
                        <Badge className="bg-green-100 text-green-800">合格</Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-800">不合格</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* サイドバー */}
        <div className="col-span-narrow">
          <Card className="info-dense">
            <CardHeader>
              <CardTitle className="text-lg-dense">クイックアクション</CardTitle>
            </CardHeader>
            <CardContent className="dense-layout">
              <Button className="w-full mb-2" size="sm">新規検査開始</Button>
              <Button className="w-full mb-2" variant="outline" size="sm">履歴検索</Button>
              <Button className="w-full mb-2" variant="outline" size="sm">レポート出力</Button>
              <Button className="w-full" variant="outline" size="sm">設定</Button>
            </CardContent>
          </Card>

          <Card className="info-dense mt-4">
            <CardHeader>
              <CardTitle className="text-lg-dense">システム状態</CardTitle>
            </CardHeader>
            <CardContent className="dense-layout">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs-dense">AI-OCR</span>
                  <Badge className="bg-green-100 text-green-800">正常</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs-dense">LLM</span>
                  <Badge className="bg-green-100 text-green-800">正常</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs-dense">データベース</span>
                  <Badge className="bg-green-100 text-green-800">正常</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
