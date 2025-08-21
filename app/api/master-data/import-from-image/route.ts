/**
 * 規格標準書画像からマスタデータを自動登録するAPI
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { extractStandardSpecificationData, convertToAcceptanceStandardFormat } from '@/lib/ai/standard-specification-ocr';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface ImportRequest {
  file_id: string;  // uploaded_filesテーブルのID
  overwrite?: boolean;  // 既存データを上書きするか
  preview_mode?: boolean;  // プレビューモード（実際の登録は行わない）
}

export async function POST(request: NextRequest) {
  try {
    const { file_id, overwrite = false, preview_mode = false }: ImportRequest = await request.json();

    if (!file_id) {
      return NextResponse.json(
        { error: 'ファイルIDが必要です' },
        { status: 400 }
      );
    }

    // 認証チェック
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      );
    }

    // アップロードされたファイルの取得
    const { data: fileData, error: fileError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', file_id)
      .single();

    if (fileError || !fileData) {
      return NextResponse.json(
        { error: 'ファイルが見つかりません' },
        { status: 404 }
      );
    }

    // ファイルをダウンロード
    const { data: fileBuffer, error: downloadError } = await supabase.storage
      .from('documents')
      .download(fileData.storage_path);

    if (downloadError || !fileBuffer) {
      return NextResponse.json(
        { error: 'ファイルのダウンロードに失敗しました' },
        { status: 500 }
      );
    }

    // OCR処理実行
    const buffer = Buffer.from(await fileBuffer.arrayBuffer());
    const mimeType = fileData.mime_type || 'application/pdf';

    console.log(`規格標準書OCR処理開始: ${fileData.filename}`);
    
    const specificationData = await extractStandardSpecificationData(
      buffer,
      mimeType,
      fileData.filename
    );

    console.log('OCR抽出結果:', {
      grade: specificationData.product_grade,
      dimension_count: Object.keys(specificationData.dimensions || {}).length,
      confidence: specificationData.extraction_confidence
    });

    // acceptance_standards形式に変換
    const masterData = convertToAcceptanceStandardFormat(specificationData);

    // 既存データの確認
    const { data: existingData, error: checkError } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', masterData.product_grade)
      .single();

    let operation = 'create';
    let conflictInfo = null;

    if (existingData && !checkError) {
      operation = 'update';
      conflictInfo = {
        existing_id: existingData.id,
        existing_version: existingData.version,
        existing_updated_at: existingData.updated_at
      };

      if (!overwrite && !preview_mode) {
        return NextResponse.json({
          success: false,
          error: '既存のマスタデータが存在します',
          conflict: true,
          conflictInfo,
          extractedData: specificationData,
          masterData,
        });
      }
    }

    // プレビューモードの場合は実際の登録は行わない
    if (preview_mode) {
      return NextResponse.json({
        success: true,
        preview: true,
        operation,
        conflictInfo,
        extractedData: specificationData,
        masterData,
        message: `${operation === 'create' ? '新規作成' : '更新'}プレビュー`
      });
    }

    // データベースに保存
    let result;
    if (operation === 'create') {
      const { data, error } = await supabase
        .from('acceptance_standards')
        .insert([masterData])
        .select()
        .single();

      if (error) {
        throw error;
      }
      result = data;
    } else {
      // 更新の場合はバージョンを増加
      const { data, error } = await supabase
        .from('acceptance_standards')
        .update({
          ...masterData,
          version: existingData.version + 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingData.id)
        .select()
        .single();

      if (error) {
        throw error;
      }
      result = data;
    }

    // uploaded_filesテーブルの更新（処理済みマーク）
    await supabase
      .from('uploaded_files')
      .update({
        llm_validation_status: 'pass',
        llm_validation_score: specificationData.extraction_confidence,
        llm_validation_details: {
          type: 'standard_specification_import',
          operation,
          master_data_id: result.id,
          extraction_confidence: specificationData.extraction_confidence,
          dimensions_extracted: Object.keys(specificationData.dimensions || {}).length
        },
        updated_at: new Date().toISOString()
      })
      .eq('id', file_id);

    return NextResponse.json({
      success: true,
      operation,
      master_data_id: result.id,
      product_grade: result.product_grade,
      dimensions_imported: Object.keys(specificationData.dimensions || {}).length,
      extraction_confidence: specificationData.extraction_confidence,
      message: `マスタデータ「${result.product_grade}」を${operation === 'create' ? '新規作成' : '更新'}しました`
    });

  } catch (error: any) {
    console.error('マスタデータインポートエラー:', error);
    return NextResponse.json(
      { 
        error: 'マスタデータのインポートに失敗しました',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// 既存マスタデータとの差分比較
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const file_id = url.searchParams.get('file_id');
    const product_grade = url.searchParams.get('product_grade');

    if (!file_id && !product_grade) {
      return NextResponse.json(
        { error: 'file_idまたはproduct_gradeが必要です' },
        { status: 400 }
      );
    }

    // 既存マスタデータの取得
    const { data: existingData, error } = await supabase
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', product_grade!)
      .single();

    if (error || !existingData) {
      return NextResponse.json({
        exists: false,
        message: '既存のマスタデータは見つかりませんでした'
      });
    }

    return NextResponse.json({
      exists: true,
      existing_data: existingData,
      message: '既存のマスタデータが見つかりました'
    });

  } catch (error: any) {
    console.error('マスタデータ確認エラー:', error);
    return NextResponse.json(
      { error: 'マスタデータの確認に失敗しました' },
      { status: 500 }
    );
  }
}
