import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { Database } from '@/lib/types/supabase';

// ファイル種別の定義
const VALID_FILE_TYPES = ['inspection_report', 'mill_sheet_list', 'material_inspection_report'] as const;
type FileType = typeof VALID_FILE_TYPES[number];

// アップロード結果の型定義
interface UploadResult {
  id: string;
  filename: string;
  storage_path: string;
  file_type: FileType;
  file_size: number;
  success: boolean;
  error?: string;
}

// リクエストボディの型定義
interface UploadRequest {
  file_type: FileType;
  filename: string;
}

export async function POST(request: NextRequest) {
  try {
    // Supabaseクライアントの作成
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    // FormDataからファイルとメタデータを取得
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const fileType = formData.get('file_type') as FileType;
    const originalFilename = formData.get('filename') as string;

    // バリデーション
    if (!file) {
      return NextResponse.json(
        { error: 'ファイルが指定されていません' },
        { status: 400 }
      );
    }

    if (!fileType || !VALID_FILE_TYPES.includes(fileType)) {
      return NextResponse.json(
        { error: '有効なファイル種別を指定してください' },
        { status: 400 }
      );
    }

    // ファイル形式チェック（PDFとPNG許可）
    const allowedTypes = ['application/pdf', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'PDFファイルまたはPNG画像ファイルのみアップロード可能です' },
        { status: 400 }
      );
    }

    // ファイルサイズチェック（50MB制限）
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'ファイルサイズは50MB以下にしてください' },
        { status: 400 }
      );
    }

    // ユニークなファイル名を生成（タイムスタンプ + UUID）
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const randomId = crypto.randomUUID().slice(0, 8);
    const filename = originalFilename || file.name;
    const fileExtension = filename.split('.').pop();
    const uniqueFilename = `${timestamp}_${randomId}.${fileExtension}`;

    // Supabase Storageのパス構成: files/{user_id}/{file_type}/{unique_filename}
    const storagePath = `files/${user.id}/${fileType}/${uniqueFilename}`;

    // Supabase Storageにファイルをアップロード
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('documents') // バケット名
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false, // 上書き禁止
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return NextResponse.json(
        { error: 'ファイルのアップロードに失敗しました' },
        { status: 500 }
      );
    }

    // データベースにファイル情報を記録
    const { data: dbData, error: dbError } = await supabase
      .from('uploaded_files')
      .insert({
        filename: filename,
        storage_path: storagePath,
        file_type: fileType,
        uploaded_by: user.id,
        file_size: file.size,
        mime_type: file.type, // MIME typeも保存
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database insert error:', dbError);
      
      // ストレージからファイルを削除（ロールバック）
      await supabase.storage
        .from('documents')
        .remove([storagePath]);

      return NextResponse.json(
        { error: 'ファイル情報の保存に失敗しました' },
        { status: 500 }
      );
    }

    // 受入日の自動抽出（ファイル名から日付を抽出）
    const extractedDate = extractDateFromFilename(filename);

    // 成功レスポンス
    const result: UploadResult = {
      id: dbData.id,
      filename: dbData.filename,
      storage_path: dbData.storage_path,
      file_type: dbData.file_type as FileType,
      file_size: dbData.file_size || file.size,
      success: true,
    };

    // 抽出された日付があれば含める
    if (extractedDate) {
      (result as any).extracted_date = extractedDate;
    }

    return NextResponse.json(result, { status: 201 });

  } catch (error) {
    console.error('Unexpected error in file upload:', error);
    return NextResponse.json(
      { error: '予期しないエラーが発生しました' },
      { status: 500 }
    );
  }
}

// バッチアップロード用のエンドポイント
export async function PUT(request: NextRequest) {
  try {
    // Supabaseクライアントの作成
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const results: UploadResult[] = [];
    const errors: string[] = [];

    // 複数ファイルの処理
    const files = formData.getAll('files') as File[];
    const fileTypes = formData.getAll('file_types') as FileType[];
    const filenames = formData.getAll('filenames') as string[];

    if (files.length !== fileTypes.length || files.length !== filenames.length) {
      return NextResponse.json(
        { error: 'ファイル、種別、ファイル名の数が一致しません' },
        { status: 400 }
      );
    }

    // 各ファイルを順次処理
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileType = fileTypes[i];
      const originalFilename = filenames[i];

      try {
        // 個別ファイルの処理ロジック（上記と同様）
        if (!VALID_FILE_TYPES.includes(fileType)) {
          errors.push(`${originalFilename}: 無効なファイル種別`);
          continue;
        }

        const allowedTypes = ['application/pdf', 'image/png'];
        if (!allowedTypes.includes(file.type)) {
          errors.push(`${originalFilename}: PDFまたはPNG形式のみ対応`);
          continue;
        }

        const maxSize = 50 * 1024 * 1024;
        if (file.size > maxSize) {
          errors.push(`${originalFilename}: ファイルサイズが50MBを超えています`);
          continue;
        }

        // ファイル名生成とアップロード
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const randomId = crypto.randomUUID().slice(0, 8);
        const fileExtension = originalFilename.split('.').pop();
        const uniqueFilename = `${timestamp}_${randomId}_${i}.${fileExtension}`;
        const storagePath = `files/${user.id}/${fileType}/${uniqueFilename}`;

        const { error: uploadError } = await supabase.storage
          .from('documents')
          .upload(storagePath, file, {
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) {
          errors.push(`${originalFilename}: アップロード失敗`);
          continue;
        }

        // DB記録
        const { data: dbData, error: dbError } = await supabase
          .from('uploaded_files')
          .insert({
            filename: originalFilename,
            storage_path: storagePath,
            file_type: fileType,
            uploaded_by: user.id,
            file_size: file.size,
            mime_type: file.type, // MIME typeも保存
          })
          .select()
          .single();

        if (dbError) {
          // ストレージからロールバック
          await supabase.storage.from('documents').remove([storagePath]);
          errors.push(`${originalFilename}: データベース保存失敗`);
          continue;
        }

        // 成功した場合の結果
        const extractedDate = extractDateFromFilename(originalFilename);
        const result: UploadResult = {
          id: dbData.id,
          filename: dbData.filename,
          storage_path: dbData.storage_path,
          file_type: dbData.file_type as FileType,
          file_size: (dbData as any).file_size || file.size,
          success: true,
        };

        if (extractedDate) {
          (result as any).extracted_date = extractedDate;
        }

        results.push(result);

      } catch (fileError) {
        console.error(`Error processing file ${originalFilename}:`, fileError);
        errors.push(`${originalFilename}: 処理中にエラーが発生しました`);
      }
    }

    return NextResponse.json({
      results,
      errors,
      total_files: files.length,
      successful_uploads: results.length,
      failed_uploads: errors.length,
    }, { status: 200 });

  } catch (error) {
    console.error('Unexpected error in batch file upload:', error);
    return NextResponse.json(
      { error: '予期しないエラーが発生しました' },
      { status: 500 }
    );
  }
}

// ファイル名から日付を抽出する関数（YYYYMMDD形式）
function extractDateFromFilename(filename: string): string | null {
  // YYYYMMDD形式の日付を検索
  const dateRegex = /(\d{4})(\d{2})(\d{2})/;
  const match = filename.match(dateRegex);
  
  if (match) {
    const [_, year, month, day] = match;
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    
    // 有効な日付かチェック
    if (!isNaN(date.getTime())) {
      return `${year}-${month}-${day}`;
    }
  }
  
  return null;
}
