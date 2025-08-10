import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { extractTextFromFile, generateStructuredData, OCRResult, StructuredData } from '@/lib/ai/gemini-client';

// ファイル種別の定義
type FileType = 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';

interface OCRProcessingResult {
  file_id: string;
  filename: string;
  file_type: FileType;
  ocr_result: OCRResult;
  structured_data: StructuredData;
  processing_status: 'success' | 'partial' | 'failed';
  error_message?: string;
}

export async function POST(request: NextRequest) {
  try {
    // Authorizationヘッダーからトークン取得
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '認証トークンが必要です' }, { status: 401 });
    }
    const token = authHeader.substring(7);

    // 共通ヘルパー
    const { supabase, user } = await getSupabaseFromRequest(request);

    // リクエストからファイルIDを取得
    const { file_id } = await request.json();

    if (!file_id) {
      return NextResponse.json(
        { error: 'ファイルIDが指定されていません' },
        { status: 400 }
      );
    }

    // データベースからファイル情報を取得
    const { data: fileData, error: fileError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', file_id)
      .eq('uploaded_by', user.id) // セキュリティ確保
      .single();

    if (fileError || !fileData) {
      return NextResponse.json(
        { error: 'ファイルが見つかりません' },
        { status: 404 }
      );
    }

    // Supabase Storageからファイルをダウンロード
    const { data: fileBuffer, error: downloadError } = await supabase.storage
      .from('documents')
      .download(fileData.storage_path);

    if (downloadError || !fileBuffer) {
      return NextResponse.json(
        { error: 'ファイルのダウンロードに失敗しました' },
        { status: 500 }
      );
    }

    // ファイルをBufferに変換
    const buffer = Buffer.from(await fileBuffer.arrayBuffer());
    const mimeType = fileData.mime_type || 'application/pdf';

    console.log(`OCR処理開始: ${fileData.filename} (${fileData.file_type})`);

    // OCR処理実行
    const ocrResult = await extractTextFromFile(
      buffer,
      mimeType,
      fileData.filename
    );

    if (ocrResult.error) {
      return NextResponse.json({
        file_id: fileData.id,
        filename: fileData.filename,
        file_type: fileData.file_type,
        processing_status: 'failed',
        error_message: ocrResult.error,
        ocr_result: ocrResult,
      } as OCRProcessingResult, { status: 500 });
    }

    // 構造化データ生成
    const structuredData = await generateStructuredData(
      ocrResult.extractedText,
      fileData.file_type as FileType,
      fileData.filename
    );

    // 処理ステータスの判定
    let processingStatus: 'success' | 'partial' | 'failed' = 'success';
    if (ocrResult.confidence < 0.7 || structuredData.confidence_score < 0.7) {
      processingStatus = 'partial';
    }
    if (ocrResult.confidence < 0.3 || structuredData.confidence_score < 0.3) {
      processingStatus = 'failed';
    }

    // OCR結果をuploaded_filesテーブルに保存
    const { error: saveError } = await supabase
      .from('uploaded_files')
      .update({
        ocr_extracted_data: structuredData,
        ocr_confidence_score: structuredData.confidence_score,
        ocr_processing_status: processingStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', fileData.id);

    if (saveError) {
      console.error('OCR結果保存エラー:', saveError);
      return NextResponse.json(
        { error: 'OCR結果の保存に失敗しました', details: saveError.message },
        { status: 500 }
      );
    }

    console.log(`OCR結果をデータベースに保存完了: ${fileData.filename}`);

    const result: OCRProcessingResult = {
      file_id: fileData.id,
      filename: fileData.filename,
      file_type: fileData.file_type as FileType,
      ocr_result: ocrResult,
      structured_data: structuredData,
      processing_status: processingStatus,
    };

    console.log(`OCR処理完了: ${fileData.filename} - ${processingStatus}`);

    return NextResponse.json(result, { status: 200 });

  } catch (error) {
    console.error('OCR処理中のエラー:', error);
    return NextResponse.json(
      { 
        error: 'OCR処理中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// バッチ処理用のエンドポイント
export async function PUT(request: NextRequest) {
  try {
    // Authorizationヘッダーからトークン取得
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: '認証トークンが必要です' }, { status: 401 });
    }
    const token = authHeader.substring(7);

    const { supabase, user } = await getSupabaseFromRequest(request);

    // リクエストから複数のファイルIDを取得
    const { file_ids } = await request.json();

    if (!file_ids || !Array.isArray(file_ids) || file_ids.length === 0) {
      return NextResponse.json(
        { error: 'ファイルIDの配列が指定されていません' },
        { status: 400 }
      );
    }

    const results: OCRProcessingResult[] = [];
    const errors: string[] = [];

    console.log(`バッチOCR処理開始: ${file_ids.length}ファイル`);

    // 各ファイルを順次処理（並列処理は負荷を考慮して避ける）
    for (const fileId of file_ids) {
      try {
        // 個別ファイルの処理（上記のPOSTロジックと同様）
        const { data: fileData, error: fileError } = await supabase
          .from('uploaded_files')
          .select('*')
          .eq('id', fileId)
          .eq('uploaded_by', user.id)
          .single();

        if (fileError || !fileData) {
          errors.push(`${fileId}: ファイルが見つかりません`);
          continue;
        }

        const { data: fileBuffer, error: downloadError } = await supabase.storage
          .from('documents')
          .download(fileData.storage_path);

        if (downloadError || !fileBuffer) {
          errors.push(`${fileData.filename}: ダウンロード失敗`);
          continue;
        }

        const buffer = Buffer.from(await fileBuffer.arrayBuffer());
        const mimeType = fileData.mime_type || 'application/pdf';

        // OCR処理
        const ocrResult = await extractTextFromFile(
          buffer,
          mimeType,
          fileData.filename
        );

        // 構造化データ生成
        const structuredData = await generateStructuredData(
          ocrResult.extractedText,
          fileData.file_type as FileType,
          fileData.filename
        );

        // 処理ステータス判定
        let processingStatus: 'success' | 'partial' | 'failed' = 'success';
        if (ocrResult.confidence < 0.7 || structuredData.confidence_score < 0.7) {
          processingStatus = 'partial';
        }
        if (ocrResult.confidence < 0.3 || structuredData.confidence_score < 0.3) {
          processingStatus = 'failed';
        }

        results.push({
          file_id: fileData.id,
          filename: fileData.filename,
          file_type: fileData.file_type as FileType,
          ocr_result: ocrResult,
          structured_data: structuredData,
          processing_status: processingStatus,
        });

        console.log(`処理完了: ${fileData.filename} - ${processingStatus}`);

      } catch (fileError) {
        console.error(`ファイル処理エラー (${fileId}):`, fileError);
        errors.push(`${fileId}: 処理中にエラーが発生しました`);
      }
    }

    console.log(`バッチOCR処理完了: ${results.length}成功, ${errors.length}失敗`);

    return NextResponse.json({
      results,
      errors,
      total_files: file_ids.length,
      successful_extractions: results.length,
      failed_extractions: errors.length,
    }, { status: 200 });

  } catch (error) {
    console.error('バッチOCR処理中のエラー:', error);
    return NextResponse.json(
      { 
        error: 'バッチOCR処理中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
