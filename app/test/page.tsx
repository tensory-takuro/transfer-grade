"use client";

import { useState } from 'react';
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Upload, 
  TestTube, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  AlertTriangle,
  FileText
} from 'lucide-react';

export default function TestPage() {
  const { user, loading } = useAuth();
  const [testFile, setTestFile] = useState<File | null>(null);
  const [ocrResult, setOcrResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ファイル選択
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // ファイル形式チェック
      if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
        setError('PDF、PNG、JPEG形式のファイルのみ対応しています');
        return;
      }
      setTestFile(file);
      setError(null);
      setOcrResult(null);
    }
  };

  // 環境確認テスト
  const testEnvironment = async () => {
    setTesting(true);
    setError(null);
    
    try {
      const response = await fetch('/api/test/environment', {
        method: 'GET',
      });
      
      const result = await response.json();
      
      if (response.ok) {
        setOcrResult({
          type: 'environment',
          status: 'success',
          data: result
        });
      } else {
        setError(result.error || '環境テストに失敗しました');
      }
    } catch (err) {
      setError('環境テスト中にエラーが発生しました');
    } finally {
      setTesting(false);
    }
  };

  // OCRテスト（ダミーファイルで実行）
  const testOCRWithDummy = async () => {
    setTesting(true);
    setError(null);
    
    try {
      // ダミーファイルでOCRテスト
      const response = await fetch('/api/test/ocr-dummy', {
        method: 'POST',
      });
      
      const result = await response.json();
      
      if (response.ok) {
        setOcrResult({
          type: 'ocr-dummy',
          status: 'success',
          data: result
        });
      } else {
        setError(result.error || 'OCRテストに失敗しました');
      }
    } catch (err) {
      setError('OCRテスト中にエラーが発生しました');
    } finally {
      setTesting(false);
    }
  };

  // 実ファイルでのOCRテスト
  const testOCRWithFile = async () => {
    if (!testFile) {
      setError('テストファイルを選択してください');
      return;
    }

    setTesting(true);
    setError(null);

    try {
      // まずファイルをアップロード（簡易版）
      const formData = new FormData();
      formData.append('file', testFile);
      formData.append('file_type', 'inspection_report'); // テスト用固定値
      formData.append('filename', testFile.name);

      const uploadResponse = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error('ファイルアップロードに失敗しました');
      }

      const uploadResult = await uploadResponse.json();
      
      // OCR処理実行
      const ocrResponse = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ file_id: uploadResult.id }),
      });

      const ocrData = await ocrResponse.json();

      if (ocrResponse.ok) {
        setOcrResult({
          type: 'ocr-file',
          status: ocrData.processing_status,
          data: ocrData
        });
      } else {
        setError(ocrData.error || 'OCR処理に失敗しました');
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'ファイルOCRテスト中にエラーが発生しました');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card>
          <CardContent className="p-6">
            <p>テストページにアクセスするにはログインが必要です</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">🧪 システムテストページ</h1>
        <p className="text-muted-foreground">
          OCR機能と環境設定をテストできます
        </p>
      </div>

      <div className="grid gap-6">
        {/* 環境テスト */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TestTube className="h-5 w-5" />
              環境テスト
            </CardTitle>
            <CardDescription>
              APIキーの設定と基本的な環境を確認します
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={testEnvironment}
              disabled={testing}
              className="w-full"
            >
              {testing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  テスト中...
                </>
              ) : (
                <>
                  <TestTube className="mr-2 h-4 w-4" />
                  環境テスト実行
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* OCRダミーテスト */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              OCR ダミーテスト
            </CardTitle>
            <CardDescription>
              サンプルテキストでOCR機能をテストします（ファイル不要）
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={testOCRWithDummy}
              disabled={testing}
              className="w-full"
            >
              {testing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  テスト中...
                </>
              ) : (
                <>
                  <FileText className="mr-2 h-4 w-4" />
                  OCRダミーテスト実行
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* 実ファイルOCRテスト */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              実ファイルOCRテスト
            </CardTitle>
            <CardDescription>
              実際のPDF・PNG画像ファイルでOCR機能をテストします
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="test-file">テストファイル</Label>
              <Input
                id="test-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileSelect}
              />
              {testFile && (
                <p className="text-sm text-muted-foreground mt-1">
                  選択: {testFile.name} ({Math.round(testFile.size / 1024)}KB)
                </p>
              )}
            </div>
            
            <Button 
              onClick={testOCRWithFile}
              disabled={testing || !testFile}
              className="w-full"
            >
              {testing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  OCR処理中...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  ファイルOCRテスト実行
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* エラー表示 */}
        {error && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* 結果表示 */}
        {ocrResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {ocrResult.status === 'success' ? (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                ) : ocrResult.status === 'partial' ? (
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600" />
                )}
                テスト結果
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 mb-4">
                <Badge variant={ocrResult.status === 'success' ? 'default' : 'destructive'}>
                  {ocrResult.type} - {ocrResult.status}
                </Badge>
              </div>
              
              <Textarea
                value={JSON.stringify(ocrResult.data, null, 2)}
                readOnly
                className="min-h-[300px] font-mono text-sm"
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
