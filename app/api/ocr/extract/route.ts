import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { SupabaseClient } from '@supabase/supabase-js';
import { extractTextFromFile, generateStructuredData, extractStructuredDataDirectly, OCRResult, StructuredData } from '@/lib/ai/gemini-client';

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
    const requestedFileType = requestBody.file_type;
    console.log('Received fileId:', requestBody.fileId);
    console.log('Received file_id:', requestBody.file_id);
    console.log('Received file_type:', requestBody.file_type);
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

    // ファイル種別を決定（リクエストで指定されたものを優先、なければDBの値を使用）
    const finalFileType = requestedFileType || fileData.file_type;
    console.log('ファイル種別決定:', {
      dbFileType: fileData.file_type,
      requestedFileType: requestedFileType,
      finalFileType: finalFileType
    });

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

    console.log(`高速OCR処理開始: ${fileData.filename} (${fileData.file_type})`);

    try {
    if (fileData.ocr_extracted_data && fileData.ocr_processing_status === 'completed') {
      console.log('キャッシュされたOCR結果を使用:', fileData.filename);
      
      const cachedResult: OCRProcessingResult = {
        file_id: fileData.id,
        filename: fileData.filename,
        file_type: fileData.file_type as FileType,
        ocr_result: {
          extractedText: 'Cached result',
          confidence: fileData.ocr_confidence_score || 0.7,
          processing_time: 0,
        },
        structured_data: fileData.ocr_extracted_data as any as StructuredData,
        processing_status: 'success',
      };
      
      return NextResponse.json(cachedResult, { status: 200 });
    }

    // 高速処理: 1回のAPI呼び出しで構造化データを直接取得
    console.log('構造化データ生成開始:', finalFileType);
    const structuredData = await extractStructuredDataDirectly(
      buffer,
      mimeType,
      fileData.filename,
      finalFileType as FileType
    );
    console.log('構造化データ生成完了:', Object.keys(structuredData));

    // OCR結果オブジェクトを生成（高速処理用）
    const ocrResult: OCRResult = {
      extractedText: 'Fast processing - text extraction skipped',
      confidence: structuredData.confidence_score,
      processing_time: 0, // 実際の時間は後で設定
    };

    // 高速処理のステータス判定
    let processingStatus: 'success' | 'partial' | 'failed' = 'success';
    
    // 構造化データの内容で判定（ファイル種別に応じて）
    if (finalFileType === 'inspection_report') {
      if (structuredData.product_grade && structuredData.measurements && structuredData.measurements.length > 0) {
        processingStatus = 'success';
      } else if (structuredData.product_grade || (structuredData.measurements && structuredData.measurements.length > 0)) {
        processingStatus = 'partial';
      } else {
        processingStatus = 'failed';
      }
    } else if (finalFileType === 'mill_sheet_list') {
      if (structuredData.container_no && (structuredData.shell_no || structuredData.shell_flange_a_no)) {
        processingStatus = 'success';
      } else if (structuredData.container_no || structuredData.shell_no) {
        processingStatus = 'partial';
      } else {
        processingStatus = 'failed';
      }
    } else if (finalFileType === 'material_inspection_report') {
      // 材料検査成績表では寸法データは不要、作業番号と材質規格のみで判定
      const hasWorkNumber = structuredData.work_number || structuredData.manufacturing_no;
      const hasMaterialSpec = structuredData.material_specification || structuredData.product_spec;
      
      console.log('材料検査成績表判定:', {
        work_number: structuredData.work_number,
        manufacturing_no: structuredData.manufacturing_no,
        material_specification: structuredData.material_specification,
        product_spec: structuredData.product_spec,
        hasWorkNumber,
        hasMaterialSpec
      });
      
      if (hasWorkNumber && hasMaterialSpec) {
        processingStatus = 'success';
      } else if (hasWorkNumber || hasMaterialSpec) {
        processingStatus = 'partial';
      } else {
        processingStatus = 'failed';
      }
    } else {
      processingStatus = 'failed';
    }
    
    console.log(`高速OCR処理完了: ${fileData.filename} - ステータス: ${processingStatus}, 信頼度: ${structuredData.confidence_score}`);

    // OCR結果をuploaded_filesテーブルに保存
    const dbStatus = processingStatus === 'success' ? 'completed' : processingStatus;
    
    // structured_dataにfile_type情報を含める
    const structuredDataWithFileType = {
      ...structuredData,
      file_type: finalFileType
    };
    
    const updateData: any = {
      ocr_extracted_data: structuredDataWithFileType as any,
      ocr_confidence_score: structuredData.confidence_score,
      ocr_processing_status: dbStatus,
      updated_at: new Date().toISOString(),
    };

    // ファイル種別が変更された場合は更新
    if (finalFileType !== fileData.file_type) {
      updateData.file_type = finalFileType;
      console.log(`ファイル種別を更新: ${fileData.file_type} → ${finalFileType}`);
    }

    const { error: saveError } = await supabase
      .from('uploaded_files')
      .update(updateData)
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

    // 各文書種別に応じて専用テーブルにも保存
    console.log('専用テーブル保存開始:', finalFileType);
    await saveToSpecificTable(supabase, fileData.id, finalFileType, structuredData);
    console.log('専用テーブル保存完了:', finalFileType);

    const result: OCRProcessingResult = {
      file_id: fileData.id,
      filename: fileData.filename,
      file_type: finalFileType as FileType,
      ocr_result: ocrResult,
      structured_data: structuredDataWithFileType,
      processing_status: processingStatus,
    };

    console.log(`OCR処理完了: ${fileData.filename} - ${processingStatus}`);

    return NextResponse.json(result, { status: 200 });

    } catch (ocrError) {
      console.error('OCR処理中のエラー:', ocrError);
      throw ocrError;
    }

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

// 各文書種別に応じて専用テーブルに保存する関数
async function saveToSpecificTable(
  supabase: SupabaseClient<Database>,
  fileId: string,
  fileType: string,
  structuredData: StructuredData
) {
  try {
    console.log(`専用テーブルへの保存開始: ${fileType}`);
    
    switch (fileType) {
      case 'inspection_report':
        const inspectionData = {
          source_file_id: fileId,
          product_grade: structuredData.product_grade || null,
          file_name: structuredData.file_name || null,
          container_serial_no_text: structuredData.container_serial_no_text || null,
          declared_quantity: structuredData.declared_quantity || null,
          dimension_drawing_no: structuredData.dimension_drawing_no || null,
          assembly_drawing_no: structuredData.assembly_drawing_no || null,
          measurements: structuredData.measurements ? JSON.parse(JSON.stringify(structuredData.measurements)) : null,
          ndt_inspection_result: structuredData.ndt_inspection_result || null,
          appearance_inspection_result: structuredData.appearance_inspection_result || null,
          color_tone_inspection_result: structuredData.color_tone_inspection_result || null,
          ocr_confidence_score: structuredData.confidence_score || 0,
          ocr_processing_status: 'completed',
          raw_ocr_text: structuredData.extracted_text || null,
        };
        
        const { error: inspectionError } = await supabase
          .from('inspection_reports')
          .insert(inspectionData);
          
        if (inspectionError) {
          console.error('検査成績表テーブル保存エラー:', inspectionError);
        } else {
          console.log('検査成績表テーブルに保存完了');
        }
        break;

      case 'mill_sheet_list':
        const millSheetData = {
          source_file_id: fileId,
          container_no: structuredData.container_no || null,
          shell_no: structuredData.shell_no || null,
          shell_flange_a_no: structuredData.shell_flange_a_no || null,
          shell_flange_b_no: structuredData.shell_flange_b_no || null,
          cover_ring_no: structuredData.cover_ring_no || null,
          ocr_confidence_score: structuredData.confidence_score || 0,
          ocr_processing_status: 'completed',
          raw_ocr_text: structuredData.extracted_text || null,
        };
        
        const { error: millSheetError } = await supabase
          .from('mill_sheet_lists')
          .insert(millSheetData);
          
        if (millSheetError) {
          console.error('ミルシート一覧テーブル保存エラー:', millSheetError);
        } else {
          console.log('ミルシート一覧テーブルに保存完了');
        }
        break;

      case 'material_inspection_report':
        const materialData = {
          source_file_id: fileId,
          product_spec: structuredData.material_specification || structuredData.product_spec || null,
          part_name: structuredData.part_name || null,
          manufacturing_no: structuredData.work_number || structuredData.manufacturing_no || null,
          chemical_composition: structuredData.chemical_composition ? JSON.parse(JSON.stringify(structuredData.chemical_composition)) : null,
          mechanical_properties: structuredData.mechanical_properties ? JSON.parse(JSON.stringify(structuredData.mechanical_properties)) : null,
          ocr_confidence_score: structuredData.confidence_score || 0,
          ocr_processing_status: 'completed',
          raw_ocr_text: structuredData.extracted_text || null,
        };
        
        console.log('材料検査成績表保存データ:', materialData);
        const { error: materialError } = await supabase
          .from('material_inspection_reports')
          .insert(materialData);
          
        if (materialError) {
          console.error('材料検査成績表テーブル保存エラー:', materialError);
          console.error('保存しようとしたデータ:', materialData);
          throw new Error(`材料検査成績表保存失敗: ${materialError.message}`);
        } else {
          console.log('材料検査成績表テーブルに保存完了');
        }
        break;

      default:
        console.log(`未対応のファイル種別: ${fileType}`);
    }
  } catch (error) {
    console.error('専用テーブル保存処理でエラー:', error);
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

    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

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

        // OCR処理（ファイルタイプ別対応）
        const ocrResult = await extractTextFromFile(
          buffer,
          mimeType,
          fileData.filename,
          fileData.file_type as FileType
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
            ocr_extracted_data: structuredData as any,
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
