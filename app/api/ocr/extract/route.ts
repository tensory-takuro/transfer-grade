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
    console.log('=== OCR API 処理開始 ===');
    
    // Authorizationヘッダーからトークン取得
    const authHeader = request.headers.get('authorization');
    console.log('Authorization header exists:', !!authHeader);
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('認証トークンが見つかりません');
      return NextResponse.json({ error: '認証トークンが必要です' }, { status: 401 });
    }
    const token = authHeader.substring(7);
    console.log('Token extracted:', token.substring(0, 20) + '...');

    // 共通ヘルパー
    console.log('Supabase認証を確認中...');
    const authResult = await getSupabaseFromRequest(request);
    
    if (authResult.error || !authResult.user) {
      console.error('Supabase認証エラー:', authResult.error);
      return NextResponse.json({ 
        error: '認証に失敗しました', 
        details: authResult.error 
      }, { status: 401 });
    }
    
    const { supabase, user } = authResult;
    console.log('認証成功:', user.id);

    // リクエストからファイルIDを取得
    let requestBody;
    try {
      requestBody = await request.json();
      console.log('Request body:', requestBody);
    } catch (parseError) {
      console.error('リクエストボディ解析エラー:', parseError);
      return NextResponse.json(
        { error: 'リクエストボディが無効です' },
        { status: 400 }
      );
    }

    // フロントエンドからのリクエストフィールドを確認（fileId または file_id）
    const file_id = requestBody.fileId || requestBody.file_id;
    console.log('Received fileId:', requestBody.fileId);
    console.log('Received file_id:', requestBody.file_id);
    console.log('Final file_id:', file_id);

    if (!file_id) {
      console.error('ファイルIDが見つかりません:', requestBody);
      console.error('Available keys:', Object.keys(requestBody));
      return NextResponse.json(
        { error: 'ファイルIDが指定されていません' },
        { status: 400 }
      );
    }
    
    console.log('処理対象ファイルID:', file_id);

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

    // 処理ステータスの判定（基準を緩和）
    let processingStatus: 'success' | 'partial' | 'failed' = 'success';
    
    // テキストが抽出されていれば最低でもpartialとする
    if (ocrResult.extractedText && ocrResult.extractedText.trim().length > 0) {
      if (ocrResult.confidence >= 0.5 && structuredData.confidence_score >= 0.5) {
        processingStatus = 'success';
      } else if (ocrResult.confidence >= 0.2 || structuredData.confidence_score >= 0.2) {
        processingStatus = 'partial';
      } else {
        processingStatus = 'failed';
      }
    } else {
      processingStatus = 'failed';
    }

    console.log(`ステータス判定: OCR信頼度=${ocrResult.confidence}, 構造化信頼度=${structuredData.confidence_score}, 最終ステータス=${processingStatus}`);

    // OCR結果をuploaded_filesテーブルに保存
    const dbStatus = processingStatus === 'success' ? 'completed' : processingStatus;
    const { error: saveError } = await supabase
      .from('uploaded_files')
      .update({
        ocr_extracted_data: structuredData,
        ocr_confidence_score: structuredData.confidence_score,
        ocr_processing_status: dbStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', fileData.id);

    if (saveError) {
      console.error('OCR結果保存エラー:', saveError);
      console.error('保存しようとしたデータ:', {
        file_id: fileData.id,
        ocr_confidence_score: structuredData.confidence_score,
        ocr_processing_status: processingStatus,
        structured_data_keys: Object.keys(structuredData)
      });
      return NextResponse.json(
        { 
          error: 'OCR結果の保存に失敗しました', 
          details: saveError.message,
          debug_info: {
            file_id: fileData.id,
            confidence_score: structuredData.confidence_score,
            status: processingStatus
          }
        },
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
    console.error('エラー詳細:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
      name: error instanceof Error ? error.name : 'Unknown',
    });
    
    return NextResponse.json(
      { 
        error: 'OCR処理中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        file_id: 'unknown'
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

        // 処理ステータス判定（基準を緩和）
        let processingStatus: 'success' | 'partial' | 'failed' = 'success';
        
        // テキストが抽出されていれば最低でもpartialとする
        if (ocrResult.extractedText && ocrResult.extractedText.trim().length > 0) {
          if (ocrResult.confidence >= 0.5 && structuredData.confidence_score >= 0.5) {
            processingStatus = 'success';
          } else if (ocrResult.confidence >= 0.2 || structuredData.confidence_score >= 0.2) {
            processingStatus = 'partial';
          } else {
            processingStatus = 'failed';
          }
        } else {
          processingStatus = 'failed';
        }

        // バッチ処理でもデータベースに保存
        const dbStatus = processingStatus === 'success' ? 'completed' : processingStatus;
        const { error: batchSaveError } = await supabase
          .from('uploaded_files')
          .update({
            ocr_extracted_data: structuredData,
            ocr_confidence_score: structuredData.confidence_score,
            ocr_processing_status: dbStatus,
            updated_at: new Date().toISOString(),
          })
          .eq('id', fileData.id);

        if (batchSaveError) {
          console.error(`バッチ保存エラー (${fileData.filename}):`, batchSaveError);
          errors.push(`${fileData.filename}: 結果保存失敗`);
          continue;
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
