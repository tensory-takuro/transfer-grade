"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { 
  Upload, 
  Scan, 
  Eye, 
  FileText,
  Image,
  ArrowRight,
  CheckCircle,
  XCircle,
  Loader2,
  AlertTriangle,
  Target,
  Clipboard
} from 'lucide-react';
import { OCRResultModal } from '../ocr/ocr-result-modal';

interface OCRTransferPanelProps {
  recordId: string;
  onDataTransfer: (extractedData: any) => void;
}

interface UploadedFile {
  id: string;
  filename: string;
  file_type: string;
  storage_path?: string; // モーダルで画像表示に必要
  ocr_processing_status?: string;
  ocr_confidence_score?: number;
  ocr_extracted_data?: any;
}

// ファイル種別の定義
const FILE_TYPE_OPTIONS = [
  { value: 'inspection_report', label: '検査成績表' },
  { value: 'mill_sheet_list', label: 'ミルシート一覧' },
  { value: 'material_inspection_report', label: '材料検査成績表' },
];

export function OCRTransferPanel({ recordId, onDataTransfer }: OCRTransferPanelProps) {
  const [activeTab, setActiveTab] = useState('upload');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null);
  const [ocrResults, setOcrResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [showOCRModal, setShowOCRModal] = useState(false);
  const [modalFile, setModalFile] = useState<UploadedFile | null>(null);
  const [selectedFileType, setSelectedFileType] = useState<string>('inspection_report');
  const [uploadingFiles, setUploadingFiles] = useState<File[]>([]);
  const [updatingFileType, setUpdatingFileType] = useState<string | null>(null);

  // ファイル種別更新機能
  const handleFileTypeUpdate = async (fileId: string, newFileType: string) => {
    try {
      setUpdatingFileType(fileId);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      // データベースのファイル種別を更新
      const { data, error } = await supabase
        .from('uploaded_files')
        .update({ file_type: newFileType })
        .eq('id', fileId)
        .eq('uploaded_by', session.user.id) // セキュリティ確保
        .select()
        .single();

      if (error) {
        console.error('ファイル種別更新エラー:', error);
        throw error;
      }

      // ローカル状態を更新
      setUploadedFiles(prev => 
        prev.map(file => 
          file.id === fileId 
            ? { ...file, file_type: newFileType }
            : file
        )
      );

      toast.success(`ファイル種別を「${FILE_TYPE_OPTIONS.find(opt => opt.value === newFileType)?.label}」に更新しました`);

    } catch (error) {
      console.error('ファイル種別更新失敗:', error);
      toast.error('ファイル種別の更新に失敗しました');
    } finally {
      setUpdatingFileType(null);
    }
  };

  // 既存ファイルの取得（テストAPIも使用）
  const fetchExistingFiles = async () => {
    try {
      console.log('=== 既存ファイル取得開始 ===');
      console.log('recordId:', recordId);
      console.log('recordId type:', typeof recordId);
      console.log('recordId valid:', !!recordId);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('セッションがありません');
        return;
      }
      
      // テストAPIでも確認
      try {
        const testResponse = await fetch(`/api/test/files-by-record?recordId=${recordId}`);
        if (testResponse.ok) {
                  const testData = await testResponse.json();
        console.log('=== テストAPI結果 ===');
        console.log('filesCount:', testData.filesCount);
        console.log('files:', testData.files);
        if (testData.files && testData.files.length > 0) {
          testData.files.forEach((file: any, index: number) => {
            console.log(`テストAPIファイル ${index}:`);
            console.log('  id:', file.id);
            console.log('  filename:', file.filename);
            console.log('  hasId:', file.hasId);
            console.log('  ocr_processing_status:', file.ocr_processing_status);
          });
        }
        }
      } catch (testError) {
        console.log('テストAPIエラー:', testError);
      }
      
      // 直接Supabaseクエリ（全ファイル種別を取得、未設定も含む）
      const { data: files, error } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('related_record_id', recordId)
        .in('file_type', ['inspection_report', 'mill_sheet_list', 'material_inspection_report', 'unassigned'])
        .order('created_at', { ascending: false });

      console.log('=== Supabaseクエリ結果 ===');
      console.log('error:', error);
      console.log('files count:', files?.length || 0);
      console.log('recordId used:', recordId);
      if (files && files.length > 0) {
        files.forEach((file, index) => {
          console.log(`DBファイル ${index}:`);
          console.log('  id:', file.id);
          console.log('  filename:', file.filename);
          console.log('  related_record_id:', file.related_record_id);
          console.log('  ocr_processing_status:', file.ocr_processing_status);
        });
      }

      if (error) {
        console.error('既存ファイル取得エラー:', error);
        return;
      }

      if (files && files.length > 0) {
        console.log('=== 既存ファイル取得成功 ===');
        console.log('files count:', files.length);
        
        const validFiles = files
          .filter(file => {
            const hasId = !!(file.id && typeof file.id === 'string' && file.id.trim() !== '');
            console.log(`ファイルフィルタ:`, {
              filename: file.filename,
              id: file.id,
              hasId,
              idType: typeof file.id
            });
            return hasId;
          })
          .map((file, index) => {
            const convertedFile = {
              id: file.id,
              filename: file.filename,
              file_type: file.file_type,
              storage_path: file.storage_path, // モーダルで画像表示に必要
              ocr_processing_status: file.ocr_processing_status || 'pending',
              ocr_confidence_score: file.ocr_confidence_score || undefined,
              ocr_extracted_data: file.ocr_extracted_data || undefined
            };
            
            console.log(`既存ファイル ${index} 変換:`, {
              original: { id: file.id, filename: file.filename },
              converted: { id: convertedFile.id, filename: convertedFile.filename },
              hasId: !!convertedFile.id
            });
            
            return convertedFile;
          });
        
        console.log('=== 既存ファイル最終結果 ===');
        console.log('validFiles count:', validFiles.length);
        validFiles.forEach((file, index) => {
          console.log(`最終ファイル ${index}:`);
          console.log('  id:', file.id);
          console.log('  filename:', file.filename);
          console.log('  hasId:', !!file.id);
        });
        setUploadedFiles(validFiles);
        
        // 自動タブ遷移は行わない（ユーザーが手動でタブを選択）
        console.log('ファイル取得完了。タブ遷移は行いません。');
      } else {
        console.log('既存ファイルはありません');
      }
    } catch (error) {
      console.error('既存ファイル取得エラー:', error);
    }
  };

  // 初期化時に既存ファイルを取得
  useEffect(() => {
    if (recordId) {
      fetchExistingFiles();
    }
  }, [recordId]);

  // ファイルアップロード処理（既存の安定したAPIを使用）
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    try {
      setLoading(true);
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      console.log('=== 既存APIを使用したアップロード開始 ===');
      
      const uploadResults: UploadedFile[] = [];
      
      // ファイルを1つずつ処理（安定性向上）
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        console.log(`ファイル ${i + 1}/${files.length} アップロード開始:`, file.name);
        
        try {
          console.log(`=== ファイル ${i + 1} APIアップロード開始 ===`, {
            filename: file.name,
            size: file.size,
            type: file.type
          });
          
          const formData = new FormData();
          formData.append('file', file);
          formData.append('file_type', 'unassigned'); // 未設定として保存
          formData.append('filename', file.name);
          
          console.log('FormData作成完了:', {
            hasFile: formData.has('file'),
            hasFileType: formData.has('file_type'),
            hasFilename: formData.has('filename'),
            fileType: formData.get('file_type'),
            filename: formData.get('filename')
          });
          
          const response = await fetch('/api/files/upload', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
            },
            body: formData,
          });
          
          console.log('APIレスポンス状態:', {
            ok: response.ok,
            status: response.status,
            statusText: response.statusText
          });

          if (!response.ok) {
            const errorData = await response.json();
            console.error(`アップロードAPI失敗 (${file.name}):`, errorData);
            throw new Error(errorData.error || 'アップロードに失敗しました');
          }

          const result = await response.json();
          console.log(`=== アップロードAPI成功 (${file.name}) ===`);
          console.log('result id:', result.id);
          console.log('result filename:', result.filename);
          console.log('result file_type:', result.file_type);
          console.log('result hasId:', !!result.id);
          console.log('result keys:', Object.keys(result));
          console.log('full result:', JSON.stringify(result, null, 2));
          
          // related_record_idを更新
          if (result.id) {
            console.log(`related_record_id更新開始 (${file.name}):`, { fileId: result.id, recordId });
            
            const { data: updateData, error: updateError } = await supabase
              .from('uploaded_files')
              .update({ related_record_id: recordId })
              .eq('id', result.id)
              .select()
              .single();
              
            if (updateError) {
              console.error(`related_record_id更新エラー (${file.name}):`, updateError);
            } else {
              console.log(`=== related_record_id更新成功 (${file.name}) ===`);
              console.log('updateData id:', updateData?.id);
              console.log('updateData related_record_id:', updateData?.related_record_id);
              console.log('updateData hasId:', !!updateData?.id);
              console.log('full updateData:', JSON.stringify(updateData, null, 2));
            }
          } else {
            console.error(`アップロード結果にIDがありません (${file.name}):`, result);
          }

          // UploadedFileインターフェースに変換（厳密なバリデーション）
          if (!result.id || typeof result.id !== 'string' || result.id.trim() === '') {
            console.error(`アップロード結果にIDがありません (${file.name}):`, result);
            throw new Error(`ファイルIDが取得できませんでした`);
          }
          
          const uploadedFile: UploadedFile & { storage_path?: string } = {
            id: result.id,
            filename: result.filename || file.name,
            file_type: result.file_type || 'inspection_report',
            storage_path: result.storage_path, // モーダルで画像表示に必要
            ocr_processing_status: 'pending',
            ocr_confidence_score: undefined,
            ocr_extracted_data: undefined
          };
          
          // 最終バリデーション
          if (!uploadedFile.id) {
            console.error(`UploadedFile変換後にIDがない (${file.name}):`, uploadedFile);
            throw new Error(`ファイルオブジェクトのIDが無効です`);
          }
          
          uploadResults.push(uploadedFile);
          console.log(`=== 最終UploadedFile (${file.name}) ===`);
          console.log('uploadedFile id:', uploadedFile.id);
          console.log('uploadedFile filename:', uploadedFile.filename);
          console.log('uploadedFile hasId:', !!uploadedFile.id);
          console.log('uploadedFile id type:', typeof uploadedFile.id);
          console.log('uploadedFile id valid:', !!(uploadedFile.id && typeof uploadedFile.id === 'string' && uploadedFile.id.trim() !== ''));
          console.log('full uploadedFile:', JSON.stringify(uploadedFile, null, 2));
          
        } catch (fileError: any) {
          console.error(`ファイル ${file.name} 処理エラー:`, fileError);
          toast.error(`${file.name}: ${fileError.message}`);
        }
      }

      if (uploadResults.length > 0) {
        setUploadedFiles(prev => {
          const updated = [...prev, ...uploadResults];
                  console.log('=== ファイル一覧更新 ===');
        console.log('before count:', prev.length);
        console.log('added count:', uploadResults.length);
        console.log('after count:', updated.length);
        console.log('uploadResults:');
        uploadResults.forEach((file, index) => {
          console.log(`  uploadResult ${index}:`);
          console.log('    id:', file.id);
          console.log('    filename:', file.filename);
          console.log('    hasId:', !!file.id);
        });
        console.log('updated files:');
        updated.forEach((file, index) => {
          console.log(`  updated ${index}:`);
          console.log('    id:', file.id);
          console.log('    filename:', file.filename);
          console.log('    hasId:', !!file.id);
        });
          return updated;
        });
        toast.success(`${uploadResults.length}件のファイルをアップロードしました。OCRタブでOCR処理を実行してください。`);
      }

    } catch (error: any) {
      console.error('アップロード処理エラー:', error);
      toast.error(`アップロードエラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // OCR処理実行
  const handleOCRProcess = async (file: UploadedFile) => {
    try {
      // ファイル種別が未設定の場合は警告
      if (file.file_type === 'unassigned') {
        toast.error('ファイル種別を選択してからOCR処理を実行してください', {
          description: 'アップロード済みファイル一覧でファイル種別を選択してください'
        });
        return;
      }

      setLoading(true);
      setSelectedFile(file);
      
      console.log('=== OCR処理開始 ===');
      console.log('file object:', file);
      console.log('file.id:', file.id);
      console.log('file.filename:', file.filename);
      console.log('file.file_type:', file.file_type);
      console.log('file hasId:', !!file.id);
      console.log('file id type:', typeof file.id);
      console.log('file keys:', Object.keys(file));
      console.log('full file object:', JSON.stringify(file, null, 2));
      
      // ファイルIDの最終確認
      console.log('=== ファイルIDバリデーション ===');
      console.log('file.id exists:', !!file.id);
      console.log('file.id value:', file.id);
      console.log('file.id type:', typeof file.id);
      console.log('file.id is string:', typeof file.id === 'string');
      console.log('file.id not empty:', file.id !== '');
      console.log('file.id trimmed:', file.id ? file.id.trim() : 'N/A');
      console.log('file.id trim not empty:', file.id ? file.id.trim() !== '' : false);
      
      const isValidId = !!(file.id && typeof file.id === 'string' && file.id.trim() !== '');
      console.log('final validation result:', isValidId);
      
      if (!isValidId) {
        console.error('=== ファイルIDエラー ===');
        console.error('invalid file object:', file);
        console.error('all uploadedFiles:', uploadedFiles);
        throw new Error(`ファイルIDが無効です (ファイル: ${file.filename})`);
      }
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      // OCR API呼び出し
      const requestBody = {
        fileId: file.id,
        fileType: file.file_type
      };
      
      console.log('=== OCR APIリクエスト送信 ===');
      console.log('request body:', requestBody);
      console.log('request body JSON:', JSON.stringify(requestBody, null, 2));
      console.log('fileId in request:', requestBody.fileId);
      console.log('fileType in request:', requestBody.fileType);
      
      const response = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestBody),
      });
      
      console.log('=== OCR APIレスポンス ===');
      console.log('response ok:', response.ok);
      console.log('response status:', response.status);
      console.log('response statusText:', response.statusText);

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (parseError) {
          console.error('OCR APIエラーレスポンス解析エラー:', parseError);
          errorData = { error: 'APIレスポンスの解析に失敗しました' };
        }
        
        console.error('=== OCR API エラー ===');
        console.error('error data:', errorData);
        console.error('sent fileId:', requestBody.fileId);
        console.error('sent fileType:', requestBody.fileType);
        console.error('sent request body:', JSON.stringify(requestBody, null, 2));
        
        throw new Error(errorData.error || 'OCR処理に失敗しました');
      }

      const result = await response.json();
      console.log('OCR処理成功:', result);
      
      // ファイル種別の確実な取得
      const fileType = result.file_type || file.file_type || 'unassigned';
      console.log('ファイル種別確認:', {
        result_file_type: result.file_type,
        file_file_type: file.file_type,
        final_file_type: fileType
      });
      
      // OCRResultModal用の形式に変換
      const modalData = {
        extractedText: result.ocr_result?.extractedText || '',
        structuredData: result.structured_data || {}, // ← キー名を変換
        confidence: result.ocr_result?.confidence || 0,
        processingStatus: result.processing_status || 'completed',
        file_type: fileType // ← ファイル種別を確実に設定
      };
      
      console.log('モーダル用に変換したデータ:', modalData);
      console.log('変換前のstructured_data:', result.structured_data);
      console.log('変換後のstructuredData:', modalData.structuredData);
      
      setOcrResults(modalData);
      setModalFile(file);
      setShowOCRModal(true); // モーダルを表示
      
      // ファイル一覧の更新
      setUploadedFiles(prev => 
        prev.map(f => 
          f.id === file.id 
            ? { 
                ...f, 
                file_type: fileType, // ← ファイル種別も更新
                ocr_processing_status: result.processing_status || 'completed', 
                ocr_extracted_data: result.structured_data,
                ocr_confidence_score: result.confidence
              }
            : f
        )
      );

      toast.success('OCR処理が完了しました');

    } catch (error: any) {
      console.error('OCR処理エラー:', error);
      toast.error(`OCR処理エラー: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // モーダルからのデータ転記処理
  const handleModalDataTransfer = (editedData: any) => {
    console.log('モーダルからのデータ転記:', editedData);
    onDataTransfer(editedData);
    setShowOCRModal(false);
  };

  // OCR処理状況の表示
  const getOCRStatusBadge = (status?: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline">処理待ち</Badge>;
      case 'processing':
        return <Badge className="bg-yellow-100 text-yellow-800">処理中</Badge>;
      case 'completed':
      case 'success':
        return <Badge className="bg-green-100 text-green-800">完了</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800">失敗</Badge>;
      default:
        return <Badge variant="secondary">未処理</Badge>;
    }
  };

  return (
    <div className="h-full">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upload">
            <Upload className="h-4 w-4 mr-1" />
            ファイル選択
          </TabsTrigger>
          <TabsTrigger value="ocr">
            <Scan className="h-4 w-4 mr-1" />
            OCR実行
          </TabsTrigger>
          <TabsTrigger value="results">
            <Eye className="h-4 w-4 mr-1" />
            結果確認
          </TabsTrigger>
        </TabsList>
        
        <div className="flex-1 overflow-y-auto">
          <TabsContent value="upload" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">検査文書アップロード</CardTitle>
                <CardDescription>
                  OCR処理する検査関連文書をアップロードしてください
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                
                {/* ファイルアップロードエリア */}
                <div className="text-center p-8 border-2 border-dashed border-muted-foreground/25 rounded-lg">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-4">
                    PDF、PNG、JPEGファイルを一括アップロード
                  </p>
                  <div className="relative">
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      disabled={loading}
                    />
                    <Button disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          アップロード中...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-1" />
                          ファイル選択
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    アップロード後に各ファイルの種別を選択してください
                  </p>
                </div>

                {/* アップロード済みファイル一覧 */}
                {uploadedFiles.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-medium mb-2">アップロード済みファイル</h4>
                    <p className="text-xs text-muted-foreground mb-2">
                      各ファイルの種別を選択してからOCR処理を実行してください
                    </p>
                    <div className="space-y-2">
                      {uploadedFiles.map((file, index) => (
                        <div key={file.id} className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center gap-2 flex-1">
                            <FileText className="h-4 w-4" />
                            <div className="flex-1">
                              <span className="text-sm font-medium">{file.filename}</span>
                              <div className="text-xs text-muted-foreground">
                                ID: {file.id}
                              </div>
                            </div>
                          </div>
                          
                          {/* ファイル種別選択 */}
                          <div className="flex items-center gap-2">
                            <div className="min-w-[140px]">
                              <Select 
                                value={file.file_type === 'unassigned' ? '' : file.file_type} 
                                onValueChange={(value) => handleFileTypeUpdate(file.id, value)}
                                disabled={updatingFileType === file.id}
                              >
                                <SelectTrigger className={`h-8 text-xs ${
                                  file.file_type === 'unassigned' 
                                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-950' 
                                    : ''
                                }`}>
                                  {updatingFileType === file.id ? (
                                    <div className="flex items-center gap-1">
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      <span>更新中...</span>
                                    </div>
                                  ) : (
                                    <SelectValue placeholder="⚠️ 種別を選択" />
                                  )}
                                </SelectTrigger>
                                <SelectContent>
                                  {FILE_TYPE_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value} className="text-xs">
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            {getOCRStatusBadge(file.ocr_processing_status)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="ocr" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">OCR処理実行</CardTitle>
                <CardDescription>
                  アップロードしたファイルからデータを抽出します
                </CardDescription>
              </CardHeader>
              <CardContent>
                {uploadedFiles.length === 0 ? (
                  <div className="text-center p-8">
                    <AlertTriangle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      まずファイルをアップロードしてください
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {uploadedFiles.map((file, index) => (
                      <div key={file.id} className={`flex items-center justify-between p-3 border rounded ${
                        file.file_type === 'unassigned' ? 'border-orange-500 bg-orange-50 dark:bg-orange-950' : ''
                      }`}>
                        <div className="flex items-center gap-3">
                          <Image className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="font-medium text-sm">{file.filename}</p>
                            <p className="text-xs text-muted-foreground">
                              {file.file_type === 'unassigned' 
                                ? '⚠️ ファイル種別未設定' 
                                : FILE_TYPE_OPTIONS.find(opt => opt.value === file.file_type)?.label || file.file_type
                              } | ID: {file.id} | {getOCRStatusBadge(file.ocr_processing_status)}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            console.log('=== OCRボタンクリック ===');
                            console.log('clicked file object:', file);
                            console.log('clicked file.id:', file.id);
                            console.log('clicked file.filename:', file.filename);
                            console.log('clicked file hasId:', !!file.id);
                            console.log('clicked file keys:', Object.keys(file));
                            console.log('current uploadedFiles state:');
                            uploadedFiles.forEach((f, idx) => {
                              console.log(`  state file ${idx}:`);
                              console.log('    id:', f.id);
                              console.log('    filename:', f.filename);
                              console.log('    hasId:', !!f.id);
                            });
                            
                            handleOCRProcess(file);
                          }}
                          disabled={loading || file.ocr_processing_status === 'completed' || file.file_type === 'unassigned'}
                        >
                          {loading && selectedFile?.id === file.id ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                              処理中...
                            </>
                          ) : file.ocr_processing_status === 'completed' ? (
                            <>
                              <CheckCircle className="h-4 w-4 mr-1" />
                              完了
                            </>
                          ) : file.file_type === 'unassigned' ? (
                            <>
                              <AlertTriangle className="h-4 w-4 mr-1" />
                              種別選択必要
                            </>
                          ) : (
                            <>
                              <Scan className="h-4 w-4 mr-1" />
                              OCR実行
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="results" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">OCR結果確認</CardTitle>
                <CardDescription>
                  OCR処理が完了したファイルの結果を確認できます
                </CardDescription>
              </CardHeader>
              <CardContent>
                {uploadedFiles.filter(f => f.ocr_processing_status === 'completed' || f.ocr_processing_status === 'success').length === 0 ? (
                  <div className="text-center p-8">
                    <Eye className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      OCR処理が完了したファイルがありません
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {uploadedFiles
                      .filter(f => f.ocr_processing_status === 'completed' || f.ocr_processing_status === 'success')
                      .map((file) => (
                        <div key={file.id} className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="font-medium text-sm">{file.filename}</p>
                              <p className="text-xs text-muted-foreground">
                                {FILE_TYPE_OPTIONS.find(opt => opt.value === file.file_type)?.label || file.file_type} | OCR処理完了 | 信頼度: {file.ocr_confidence_score ? Math.round(file.ocr_confidence_score * 100) : '--'}%
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => {
                              console.log('結果確認ボタンクリック:', file);
                              console.log('ファイルのOCR抽出データ:', file.ocr_extracted_data);
                              
                              // ファイルのOCR結果を取得してモーダル表示
                              const ocrData = {
                                extractedText: file.ocr_extracted_data?.extracted_text || file.ocr_extracted_data?.raw_extracted_text || '',
                                structuredData: file.ocr_extracted_data || {},
                                confidence: file.ocr_confidence_score || 0,
                                processingStatus: file.ocr_processing_status || 'completed',
                                file_type: file.file_type || 'unassigned' // ← ファイル種別を追加
                              };
                              
                              console.log('モーダルに渡すOCRデータ:', ocrData);
                              
                              setOcrResults(ocrData);
                              setModalFile(file);
                              setShowOCRModal(true);
                            }}
                            className="bg-blue-600 hover:bg-blue-700"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            結果確認・編集
                          </Button>
                        </div>
                      ))
                    }
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
      
      {/* OCR結果モーダル */}
      {showOCRModal && modalFile && ocrResults && (
        <OCRResultModal
          isOpen={showOCRModal}
          onClose={() => {
            setShowOCRModal(false);
            setModalFile(null);
          }}
          file={{
            id: modalFile.id,
            filename: modalFile.filename,
            storage_path: uploadedFiles.find(f => f.id === modalFile.id)?.storage_path
          }}
          ocrResult={ocrResults}
          onTransferData={handleModalDataTransfer}
        />
      )}
    </div>
  );
}
