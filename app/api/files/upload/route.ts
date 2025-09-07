import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { Database } from '@/lib/types/supabase';
import { 
  UploadedFileInsert,
  UploadedFileData,
  FileUploadResult,
  SimpleSupabaseClient,
  SupabaseResponse
} from '@/lib/types/ocr-data';

// ファイル種別の定義
const VALID_FILE_TYPES = ['inspection_report', 'mill_sheet_list', 'material_inspection_report', 'unassigned'] as const;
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

// 未使用のため削除
// interface UploadRequest {
//   file_type: FileType;
//   filename: string;
// }

export async function POST(request: NextRequest) {
  try {
    // Authorizationヘッダーからトークンを取得
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: '認証トークンが必要です' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7); // "Bearer " を除去

    // Supabaseクライアントの作成
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      console.error('Missing Supabase environment variables');
      return NextResponse.json(
        { error: 'サーバー設定エラー: Supabase設定が見つかりません' },
        { status: 500 }
      );
    }
    
    console.log('Creating Supabase client with URL:', supabaseUrl.substring(0, 30) + '...');
    const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // トークンを使用してユーザー情報を取得
    console.log('Attempting to authenticate with token:', token.substring(0, 20) + '...');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError) {
      console.error('Authentication error:', authError);
      return NextResponse.json(
        { error: `認証エラー: ${authError.message}` },
        { status: 401 }
      );
    }
    
    if (!user) {
      console.error('No user found with provided token');
      return NextResponse.json(
        { error: 'ユーザーが見つかりません' },
        { status: 401 }
      );
    }

    console.log('Authentication successful for user:', user.id);

    // FormDataからファイルとメタデータを取得
    console.log('Parsing form data...');
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const fileType = formData.get('file_type') as FileType;
    const originalFilename = formData.get('filename') as string;

    console.log('Received file:', {
      filename: originalFilename,
      fileType: fileType,
      mimeType: file?.type,
      size: file?.size
    });

    // 単一ファイル処理（クライアント側の期待値に合わせる）
    if (file && fileType && originalFilename) {
      return await processSingleFile(file, fileType, originalFilename, user, supabase);
    }

    // バリデーション
    if (!file) {
      console.error('No file provided in request');
      return NextResponse.json(
        { error: 'ファイルが指定されていません' },
        { status: 400 }
      );
    }

    if (!fileType || !VALID_FILE_TYPES.includes(fileType)) {
      console.error('Invalid file type:', fileType, 'Valid types:', VALID_FILE_TYPES);
      return NextResponse.json(
        { error: '有効なファイル種別を指定してください' },
        { status: 400 }
      );
    }

    // ファイル形式チェック（PDF、PNG、JPEG許可）
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'PDFファイル、PNG画像、またはJPEG画像ファイルのみアップロード可能です' },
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
    const { error: uploadError } = await supabase.storage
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
    const finalResult = {
      ...result,
      ...(extractedDate && { extracted_date: extractedDate })
    };

    return NextResponse.json(finalResult, { status: 201 });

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
    // Authorizationヘッダーからトークンを取得
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: '認証トークンが必要です' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);

    // Supabaseクライアントの作成（ユーザートークンを付与）
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // 認証チェック（トークンを使用）
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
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

        const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
        if (!allowedTypes.includes(file.type)) {
          errors.push(`${originalFilename}: PDF、PNG、またはJPEG形式のみ対応`);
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
          file_size: dbData.file_size || file.size,
          success: true,
        };

        const finalResult = {
          ...result,
          ...(extractedDate && { extracted_date: extractedDate })
        };

        results.push(finalResult);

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
    console.error('Unexpected error in file upload:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      name: error instanceof Error ? error.name : 'Unknown',
    });
    
    return NextResponse.json(
      { 
        error: '予期しないエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// 単一ファイル処理関数
async function processSingleFile(
  file: File,
  fileType: FileType,
  originalFilename: string,
  user: { id: string },
  supabase: any
): Promise<NextResponse> {
  try {
    console.log('Processing single file:', originalFilename);

    // バリデーション
    if (!file) {
      return NextResponse.json(
        { error: 'ファイルが指定されていません' },
        { status: 400 }
      );
    }

    if (!VALID_FILE_TYPES.includes(fileType)) {
      return NextResponse.json(
        { error: '有効なファイル種別を指定してください' },
        { status: 400 }
      );
    }

    // ファイル形式チェック（PDF、PNG、JPEG許可）
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'PDF、PNG、またはJPEGファイルのみ対応しています' },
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

    // ユニークなファイル名を生成
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const randomId = crypto.randomUUID().slice(0, 8);
    const filename = originalFilename || file.name;
    const fileExtension = filename.split('.').pop();
    const uniqueFilename = `${timestamp}_${randomId}.${fileExtension}`;

    // Supabase Storageのパス構成
    const storagePath = `files/${user.id}/${fileType}/${uniqueFilename}`;

    console.log('Uploading to storage path:', storagePath);

    // Supabase Storageにファイルをアップロード
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('documents')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return NextResponse.json(
        { error: `ストレージエラー: ${uploadError?.message || 'アップロード失敗'}` },
        { status: 500 }
      );
    }

    console.log('Storage upload successful:', uploadData);

    // ファイル名から日付を抽出
    const extractedDate = extractDateFromFilename(filename);

    // データベースにファイル情報を記録（スキーマに合わせる）
    const { data: dbData, error: dbError } = await supabase
      .from('uploaded_files')
      .insert({
        filename: filename,
        storage_path: storagePath,
        file_type: fileType,
        uploaded_by: user.id,
        file_size: file.size,
        mime_type: file.type,
        uploaded_at: new Date().toISOString(),
        extracted_date: extractedDate,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database insert error:', dbError);
      return NextResponse.json(
        { error: `データベースエラー: ${dbError?.message || 'データ保存失敗'}` },
        { status: 500 }
      );
    }

    console.log('Database insert successful:', dbData);

    // クライアント側が期待する形式でレスポンスを返す
    const uploadedFile = dbData as UploadedFileData;
    const result: FileUploadResult = {
      id: uploadedFile.id,
      filename: uploadedFile.filename,
      storage_path: uploadedFile.storage_path,
      file_type: uploadedFile.file_type,
      file_size: uploadedFile.file_size,
      success: true,
    };

    const finalResult = {
      ...result,
      ...(extractedDate && { extracted_date: extractedDate })
    };

    return NextResponse.json(finalResult, { status: 200 });

  } catch (error) {
    console.error('Error in processSingleFile:', error);
    return NextResponse.json(
      { 
        error: 'ファイル処理中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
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
    const [, year, month, day] = match;
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    
    // 有効な日付かチェック
    if (!isNaN(date.getTime())) {
      return `${year}-${month}-${day}`;
    }
  }
  
  return null;
}
