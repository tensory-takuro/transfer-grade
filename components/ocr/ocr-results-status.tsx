"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { OCRResultsViewer } from './ocr-results-viewer';
import { supabase } from '@/lib/supabase/client';
import { 
  Eye, 
  FileText, 
  RefreshCw, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  Database,
  Search
} from 'lucide-react';

interface OCRResultData {
  file_id: string;
  filename: string;
  file_type: string;
  ocr_result: any;
  structured_data: any;
  processing_status: string;
  storage_path?: string;
  created_at: string;
  updated_at: string;
}

export function OCRResultsStatus() {
  const { user } = useAuth();
  const [results, setResults] = useState<OCRResultData[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const fetchOCRResults = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証セッションが見つかりません');
      }

      const response = await fetch('/api/ocr/results', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        throw new Error('OCR結果の取得に失敗しました');
      }

      const data = await response.json();
      setResults(data.results || []);
      setLastUpdated(new Date().toLocaleString('ja-JP'));
      
      if (data.results?.length > 0) {
        toast.success(`${data.results.length}件のOCR結果を取得しました`);
      } else {
        toast.info('OCR処理済みのファイルがありません');
      }

    } catch (error) {
      console.error('OCR結果取得エラー:', error);
      toast.error('OCR結果の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOCRResults();
  }, [user]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'partial':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />;
      default:
        return <FileText className="h-4 w-4 text-gray-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800">成功</Badge>;
      case 'partial':
        return <Badge className="bg-yellow-100 text-yellow-800">部分成功</Badge>;
      case 'failed':
        return <Badge variant="destructive">失敗</Badge>;
      default:
        return <Badge variant="secondary">不明</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* ヘッダー */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                OCR処理結果の確認
              </CardTitle>
              <CardDescription>
                データベースに保存されているOCR結果を表示します
              </CardDescription>
            </div>
            <Button
              onClick={fetchOCRResults}
              disabled={loading}
              size="sm"
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Search className="h-4 w-4 mr-2" />
              )}
              再取得
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {lastUpdated && (
            <p className="text-sm text-muted-foreground">
              最終更新: {lastUpdated}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 結果表示 */}
      {loading && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-center">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              OCR結果を取得中...
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && results.length === 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            OCR処理済みのファイルがありません。まずファイルをアップロードしてOCR処理を実行してください。
          </AlertDescription>
        </Alert>
      )}

      {!loading && results.length > 0 && (
        <Tabs defaultValue="viewer" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="viewer">結果表示</TabsTrigger>
            <TabsTrigger value="list">一覧表示</TabsTrigger>
          </TabsList>

          <TabsContent value="viewer" className="space-y-4">
            <OCRResultsViewer 
              results={results.map(r => ({
                file_id: r.file_id,
                filename: r.filename,
                file_type: r.file_type as 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report',
                ocr_result: r.ocr_result,
                structured_data: r.structured_data,
                processing_status: r.processing_status as 'success' | 'partial' | 'failed',
                storage_path: r.storage_path,
              }))}
              onResultUpdate={() => {}}
            />
          </TabsContent>

          <TabsContent value="list" className="space-y-3">
            {results.map((result) => (
              <Card key={result.file_id}>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-blue-600" />
                      <div>
                        <h4 className="font-medium">{result.filename}</h4>
                        <p className="text-sm text-muted-foreground">
                          {result.file_type === 'inspection_report' ? '検査成績表' :
                           result.file_type === 'mill_sheet_list' ? 'ミルシート一覧' : '材料検査成績表'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          処理日時: {new Date(result.updated_at).toLocaleString('ja-JP')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(result.processing_status)}
                      {getStatusBadge(result.processing_status)}
                    </div>
                  </div>
                  
                  {result.structured_data && (
                    <div className="mt-3 p-3 bg-gray-50 rounded">
                      <h5 className="font-medium text-sm mb-2">抽出データ（例）</h5>
                      <div className="text-xs space-y-1">
                        {result.structured_data.grade && (
                          <div><strong>グレード:</strong> {result.structured_data.grade}</div>
                        )}
                        {result.structured_data.product_name && (
                          <div><strong>製品名:</strong> {result.structured_data.product_name}</div>
                        )}
                        {result.structured_data.material && (
                          <div><strong>材質:</strong> {result.structured_data.material}</div>
                        )}
                        <div><strong>信頼度:</strong> {Math.round((result.structured_data.confidence_score || 0) * 100)}%</div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      )}

      {/* 使用方法ガイド */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-4">
          <div className="flex items-start gap-3">
            <Eye className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-medium text-blue-900 mb-2">OCR結果の確認方法</h4>
              <div className="text-sm text-blue-800 space-y-1">
                <p>1. 上記の「結果表示」タブで、各ファイルの <strong>目のボタン（👁️）</strong> をクリック</p>
                <p>2. 左側に原本書類、右側に抽出データが表示されます</p>
                <p>3. 右側のデータ項目をクリックすると、左側でハイライト表示</p>
                <p>4. 「一覧表示」タブで、全OCR結果の概要を確認可能</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
