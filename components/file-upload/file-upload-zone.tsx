"use client";

import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Upload, X, FileText, AlertCircle, CheckCircle, Image } from 'lucide-react';

// ファイル種別の定義（要件定義に基づく）
export const FILE_TYPES = {
  inspection_report: '検査成績表',
  mill_sheet_list: 'ミルシート一覧',
  material_inspection_report: '材料検査成績表',
} as const;

export type FileType = keyof typeof FILE_TYPES;

export interface UploadedFileInfo {
  id: string;
  file: File;
  fileType: FileType | null;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  progress: number;
  errorMessage?: string;
  preview?: string;
}

interface FileUploadZoneProps {
  onFilesChange?: (files: UploadedFileInfo[]) => void;
  maxFiles?: number;
  acceptedFileTypes?: string[];
  maxFileSize?: number; // MB
}

export function FileUploadZone({
  onFilesChange,
  maxFiles = 10,
  acceptedFileTypes = ['.pdf', '.png', '.jpg', '.jpeg'],
  maxFileSize = 50, // 50MB
}: FileUploadZoneProps) {
  const [files, setFiles] = useState<UploadedFileInfo[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ファイル追加処理
  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const fileArray = Array.from(newFiles);
    
    // ファイル数チェック
    if (files.length + fileArray.length > maxFiles) {
      toast.error(`ファイルは最大${maxFiles}個まで追加できます`);
      return;
    }

    // ファイル検証とUploadedFileInfo配列作成
    const validFiles: UploadedFileInfo[] = [];
    
    fileArray.forEach((file) => {
      // ファイルサイズチェック
      if (file.size > maxFileSize * 1024 * 1024) {
        toast.error(`${file.name}: ファイルサイズは${maxFileSize}MB以下にしてください`);
        return;
      }

      // ファイル形式チェック
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!acceptedFileTypes.includes(fileExtension)) {
        toast.error(`${file.name}: サポートされていないファイル形式です（${acceptedFileTypes.join(', ')}のみ対応）`);
        return;
      }

      // 重複チェック
      const isDuplicate = files.some(f => f.file.name === file.name && f.file.size === file.size);
      if (isDuplicate) {
        toast.error(`${file.name}: 同じファイルが既に追加されています`);
        return;
      }

      validFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        file,
        fileType: null, // ユーザーが後で選択
        status: 'pending',
        progress: 0,
      });
    });

    if (validFiles.length > 0) {
      const updatedFiles = [...files, ...validFiles];
      setFiles(updatedFiles);
      onFilesChange?.(updatedFiles);
      toast.success(`${validFiles.length}個のファイルを追加しました`);
    }
  }, [files, maxFiles, maxFileSize, acceptedFileTypes, onFilesChange]);

  // ドラッグ&ドロップハンドラー
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      addFiles(droppedFiles);
    }
  }, [addFiles]);

  // ファイル選択ハンドラー
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      addFiles(selectedFiles);
    }
    // inputを初期化（同じファイルの再選択を可能にする）
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [addFiles]);

  // ファイル削除
  const removeFile = useCallback((fileId: string) => {
    const updatedFiles = files.filter(f => f.id !== fileId);
    setFiles(updatedFiles);
    onFilesChange?.(updatedFiles);
  }, [files, onFilesChange]);

  // ファイル種別変更
  const updateFileType = useCallback((fileId: string, fileType: FileType) => {
    const updatedFiles = files.map(f => 
      f.id === fileId ? { ...f, fileType } : f
    );
    setFiles(updatedFiles);
    onFilesChange?.(updatedFiles);
  }, [files, onFilesChange]);

  // ファイルサイズの表示用フォーマット
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // ファイル種別ごとの統計
  const getFileStats = () => {
    const stats = {
      inspection_report: 0,
      mill_sheet_list: 0,
      material_inspection_report: 0,
      unassigned: 0,
    };

    files.forEach(file => {
      if (file.fileType) {
        stats[file.fileType]++;
      } else {
        stats.unassigned++;
      }
    });

    return stats;
  };

  const fileStats = getFileStats();

  return (
    <Card className="w-full">
      <CardHeader className="info-dense">
        <CardTitle className="text-lg-dense flex items-center gap-2">
          <Upload className="h-5 w-5" />
          文書アップロード
        </CardTitle>
        <CardDescription className="text-xs-dense">
          PDF形式またはPNG画像形式の検査関連文書をアップロードしてください。複数ファイルの同時アップロードに対応しています。
        </CardDescription>
      </CardHeader>
      <CardContent className="info-dense space-y-3">
        
        {/* ドラッグ&ドロップゾーン */}
        <div
          className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
            isDragOver 
              ? 'border-primary bg-primary/5' 
              : 'border-muted-foreground/25 hover:border-muted-foreground/50'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
          <p className="text-sm font-medium mb-1">
            ファイルをドラッグ&ドロップ または
          </p>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            ファイルを選択
          </Button>
          <p className="text-xs-dense text-muted-foreground mt-2">
            対応形式: {acceptedFileTypes.join(', ')} (文書・画像) | 最大サイズ: {maxFileSize}MB | 最大件数: {maxFiles}件
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={acceptedFileTypes.join(',')}
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {/* ファイル統計表示 */}
        {files.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="text-center p-2 bg-muted rounded">
              <div className="text-lg font-bold">{fileStats.inspection_report}</div>
              <div className="text-xs-dense">検査成績表</div>
            </div>
            <div className="text-center p-2 bg-muted rounded">
              <div className="text-lg font-bold">{fileStats.mill_sheet_list}</div>
              <div className="text-xs-dense">ミルシート一覧</div>
            </div>
            <div className="text-center p-2 bg-muted rounded">
              <div className="text-lg font-bold">{fileStats.material_inspection_report}</div>
              <div className="text-xs-dense">材料検査成績表</div>
            </div>
            <div className={`text-center p-2 rounded border-2 ${
              fileStats.unassigned > 0 
                ? 'bg-orange-100 dark:bg-orange-900 border-orange-500 animate-pulse' 
                : 'bg-green-100 dark:bg-green-900 border-green-500'
            }`}>
              <div className={`text-lg font-bold ${
                fileStats.unassigned > 0 ? 'text-orange-700' : 'text-green-700'
              }`}>
                {fileStats.unassigned}
              </div>
              <div className="text-xs-dense">
                {fileStats.unassigned > 0 ? '⚠️ 種別未選択' : '✅ 全て選択済み'}
              </div>
            </div>
          </div>
        )}

        {/* ファイル一覧 */}
        {files.length > 0 && (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {files.map((fileInfo) => {
              // ファイル種別に応じたアイコンを選択
              const isPNG = fileInfo.file.type === 'image/png';
              const FileIcon = isPNG ? Image : FileText;
              
              return (
              <div key={fileInfo.id} className="flex items-center gap-3 p-2 border rounded-lg">
                <FileIcon className={`h-4 w-4 flex-shrink-0 ${isPNG ? 'text-blue-600' : 'text-muted-foreground'}`} />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-medium truncate">
                      {fileInfo.file.name}
                    </p>
                    {fileInfo.status === 'completed' && (
                      <CheckCircle className="h-3 w-3 text-green-600" />
                    )}
                    {fileInfo.status === 'error' && (
                      <AlertCircle className="h-3 w-3 text-red-600" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs-dense text-muted-foreground">
                    <span>{formatFileSize(fileInfo.file.size)}</span>
                    {fileInfo.status === 'uploading' && (
                      <Progress value={fileInfo.progress} className="w-16 h-1" />
                    )}
                  </div>
                  {fileInfo.errorMessage && (
                    <p className="text-xs-dense text-red-600 mt-1">{fileInfo.errorMessage}</p>
                  )}
                </div>

                {/* ファイル種別選択 */}
                <div className="flex-shrink-0 w-40">
                  <Select
                    value={fileInfo.fileType || ''}
                    onValueChange={(value) => updateFileType(fileInfo.id, value as FileType)}
                  >
                    <SelectTrigger className={`h-8 text-xs-dense ${
                      !fileInfo.fileType ? 'border-orange-500 bg-orange-50 text-orange-700' : ''
                    }`}>
                      <SelectValue placeholder="⚠️ 種別を選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(FILE_TYPES).map(([key, label]) => (
                        <SelectItem key={key} value={key} className="text-xs-dense">
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!fileInfo.fileType && (
                    <p className="text-xs text-orange-600 mt-1">必須</p>
                  )}
                </div>

                {/* 削除ボタン */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(fileInfo.id)}
                  className="h-8 w-8 p-0 flex-shrink-0"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            );
            })}
          </div>
        )}

        {/* 注意事項 */}
        <div className="text-xs-dense text-muted-foreground bg-muted/50 p-2 rounded">
          <p><strong>⚠️ 重要な注意事項:</strong></p>
          <ul className="list-disc list-inside space-y-1 mt-1">
            <li><strong className="text-orange-600">各ファイルの種別選択は必須です</strong>（検査成績表・ミルシート一覧・材料検査成績表）</li>
            <li>ファイル名に日付情報（YYYYMMDD形式）を含めると受入日が自動設定されます</li>
            <li>PDF内の文字またはPNG画像内の文字が明瞭であることを確認してください（OCR精度向上のため）</li>
            <li>スキャンされた画像は300dpi以上の高解像度を推奨します</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
