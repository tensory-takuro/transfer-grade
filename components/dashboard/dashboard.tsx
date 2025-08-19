"use client";

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Upload, FileText, CheckCircle, XCircle, AlertCircle, Eye } from 'lucide-react';
import { UploadManager } from '@/components/file-upload/upload-manager';
import { OCRProcessor } from '@/components/ocr/ocr-processor';
import { OCRResultsViewer } from '@/components/ocr/ocr-results-viewer';
import { OCRResultsStatus } from '@/components/ocr/ocr-results-status';
import { LLMValidator } from '@/components/llm/llm-validator';
import { NewInspectionWizard } from '@/components/inspection/new-inspection-wizard';
import { InspectionRecordsList } from '@/components/inspection/inspection-records-list';
import { ProcessingStatus, ProcessingFile } from '@/components/workflow/processing-status';
import { InspectionRecordDetail } from '@/components/inspection/inspection-record-detail';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { useState } from 'react';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [recentUploads, setRecentUploads] = useState<any[]>([]);
  const [ocrResults, setOcrResults] = useState<any[]>([]);
  const [llmResults, setLlmResults] = useState<any[]>([]);
  const [processingFiles, setProcessingFiles] = useState<ProcessingFile[]>([]);
  const [currentView, setCurrentView] = useState<'dashboard' | 'new-inspection' | 'inspection-list' | 'admin' | 'ocr-results' | string>('dashboard');

  // ファイルアップロード完了時のコールバック
  const handleUploadComplete = (results: any[]) => {
    console.log('Upload completed:', results);
    setRecentUploads(prev => [...results, ...prev].slice(0, 5)); // 最新5件を保持
    
    // 処理ファイルリストに追加（進行状況追跡用）
    const newProcessingFiles: ProcessingFile[] = results.map(result => ({
      id: result.id || result.file_id,
      filename: result.filename,
      file_type: result.file_type,
      upload_status: 'completed',
      ocr_status: 'processing', // OCR処理が自動開始される
      llm_status: 'pending',
      record_status: 'pending',
      overall_progress: 25, // アップロード完了で25%
    }));
    
    setProcessingFiles(prev => [...newProcessingFiles, ...prev]);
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

  // OCR編集完了・LLM処理開始時のコールバック
  const handleOCREditComplete = (results: any[]) => {
    console.log('OCR editing completed, starting LLM:', results);
    setOcrResults(results);
    // 編集済みデータでLLM処理を自動開始
    // この部分は実際のLLMコンポーネントとの連携で実装
  };

  // LLM検証完了時のコールバック
  const handleLLMComplete = (results: any[]) => {
    console.log('LLM validation completed:', results);
    setLlmResults(results);
  };

  // 検査記録作成完了時のコールバック
  const handleInspectionCreated = (record: any) => {
    console.log('Inspection record created:', record);
    setCurrentView('dashboard');
    // TODO: 統計データの更新
  };

  // 検査記録表示コールバック
  const handleViewRecord = (record: any) => {
    setCurrentView(`record-${record.id}` as any);
    // 仮のビューキーで詳細表示へ
    (window as any).__selectedRecordId = record.id;
  };

  const handleEditRecord = (record: any) => {
    console.log('Edit record:', record);
    // TODO: 編集画面の実装
  };

  // ビュー切り替えに応じたコンテンツ表示
  if (currentView === 'new-inspection') {
    return (
      <div className="p-4">
        <NewInspectionWizard
          onInspectionCreated={handleInspectionCreated}
          onCancel={() => setCurrentView('dashboard')}
        />
      </div>
    );
  }

  if (currentView === 'inspection-list') {
    return (
      <div className="p-4">
        <InspectionRecordsList
          onViewRecord={handleViewRecord}
          onEditRecord={handleEditRecord}
          onNewInspection={() => setCurrentView('new-inspection')}
        />
        <div className="mt-4">
          <Button 
            variant="outline" 
            onClick={() => setCurrentView('dashboard')}
          >
            ダッシュボードに戻る
          </Button>
        </div>
      </div>
    );
  }

  // OCR結果確認画面
  if (currentView === 'ocr-results') {
    return (
      <div className="min-h-screen bg-background">
        {/* ヘッダー */}
        <header className="border-b bg-white">
          <div className="px-4 py-3 flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold">OCR結果確認</h1>
              <p className="text-sm text-muted-foreground">処理済みファイルのOCR結果を確認</p>
            </div>
            <Button 
              variant="outline" 
              onClick={() => setCurrentView('dashboard')}
            >
              ダッシュボードに戻る
            </Button>
          </div>
        </header>
        
        <div className="p-4">
          <OCRResultsStatus />
        </div>
      </div>
    );
  }

  // 管理画面
  if (currentView === 'admin') {
    return (
      <div className="p-4">
        <AdminDashboard onBack={() => setCurrentView('dashboard')} />
      </div>
    );
  }

  // 詳細ビュー（簡易実装）
  if (typeof currentView === 'string' && currentView.startsWith('record-')) {
    const recordId = (window as any).__selectedRecordId as string;
    return (
      <div className="p-4">
        <InspectionRecordDetail
          recordId={recordId}
          onBack={() => setCurrentView('inspection-list')}
        />
      </div>
    );
  }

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
        <div className="flex gap-2">
                    <Button 
            onClick={() => setCurrentView('ocr-results')}
            variant="outline" 
            size="sm"
          >
            OCR結果確認
          </Button>
          <Button 
            onClick={() => setCurrentView('admin')}
            variant="outline" 
            size="sm"
          >
            管理画面
          </Button>
          <Button variant="outline" onClick={signOut} size="sm">
            ログアウト
          </Button>
        </div>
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

          {/* 操作ガイド */}
          {(processingFiles.length > 0 || ocrResults.length > 0) && (
            <Card className="mb-4 border-blue-200 bg-blue-50">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <Eye className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="font-medium text-blue-900 mb-1">OCR結果の閲覧方法</h4>
                    <p className="text-sm text-blue-800">
                      OCR処理が完了したファイルには <strong>目のボタン（👁️）</strong> が表示されます。
                      このボタンをクリックすると、原本書類と抽出されたデータを並べて確認できます。
                    </p>
                    <p className="text-xs text-blue-700 mt-1">
                      右側のデータ項目をクリックすると、左側の原本でその箇所がハイライト表示されます。
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 処理状況表示 */}
          {processingFiles.length > 0 && (
            <div className="mb-4">
              <ProcessingStatus
                files={processingFiles}
                onRefresh={() => {
                  // TODO: 実際の状況更新ロジック
                  console.log('Refresh processing status');
                }}
                showDetailedProgress={true}
              />
            </div>
          )}

          {/* OCR処理セクション */}
          {recentUploads.length > 0 && (
            <div className="mb-4">
              <OCRProcessor
                uploadedFiles={recentUploads}
                onProcessingComplete={handleOCRComplete}
              />
            </div>
          )}

          {/* OCR結果表示セクション */}
          {ocrResults.length > 0 && (
            <div className="mb-4">
              <Card>
                <CardHeader className="info-dense bg-blue-50">
                  <CardTitle className="text-lg-dense flex items-center gap-2">
                    <Eye className="h-5 w-5 text-blue-600" />
                    OCR処理結果 - 文書閲覧可能
                  </CardTitle>
                  <CardDescription>
                    目のボタン（👁️）をクリックして、原本書類と抽出データを確認できます
                  </CardDescription>
                </CardHeader>
                <CardContent className="info-dense">
                  <OCRResultsViewer 
                    results={ocrResults} 
                    onResultUpdate={() => {}} 
                  />
                </CardContent>
              </Card>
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
              <Button 
                className="w-full mb-2" 
                size="sm"
                onClick={() => setCurrentView('new-inspection')}
              >
                新規検査開始
              </Button>
              <Button 
                className="w-full mb-2" 
                variant="outline" 
                size="sm"
                onClick={() => setCurrentView('ocr-results')}
              >
                <Eye className="h-4 w-4 mr-2" />
                OCR結果確認
              </Button>
              <Button 
                className="w-full mb-2" 
                variant="outline" 
                size="sm"
                onClick={() => setCurrentView('inspection-list')}
              >
                履歴検索
              </Button>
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
