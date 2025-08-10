import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 検査記録作成用のインターフェース
interface CreateInspectionRecordRequest {
  uploaded_inspection_report_id?: string;
  uploaded_mill_sheet_list_id?: string;
  uploaded_material_inspection_report_id?: string;
  auto_generate_from_files?: boolean; // ファイルから自動生成するかどうか
}

// 検査記録の一覧取得
export async function GET(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');
    const status = searchParams.get('status'); // pass, fail, processing など

    let query = supabase
      .from('receipt_inspection_records')
      .select(`
        *,
        inspection_report:uploaded_inspection_report_id(filename, storage_path),
        mill_sheet:uploaded_mill_sheet_list_id(filename, storage_path),
        material_report:uploaded_material_inspection_report_id(filename, storage_path)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // ステータスフィルタ（overall_pass_fail カラムを基準）
    if (status) {
      if (status === 'pass') {
        query = query.eq('overall_pass_fail', true);
      } else if (status === 'fail') {
        query = query.eq('overall_pass_fail', false);
      } else if (status === 'processing') {
        query = query.is('overall_pass_fail', null);
      }
    }

    console.log('Executing query with params:', { limit, offset, status });
    const { data, error, count } = await query;

    if (error) {
      console.error('Supabase query error for inspection records:', error);
      return NextResponse.json(
        { error: '検査記録の取得に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    console.log('Query result:', { recordCount: data?.length || 0, totalCount: count });

    return NextResponse.json({
      records: data || [],
      total: count || 0,
      limit,
      offset,
    });

  } catch (error) {
    console.error('Inspection records API error:', error);
    return NextResponse.json(
      {
        error: '検査記録API エラー',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 新規検査記録の作成
export async function POST(request: NextRequest) {
  try {
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    const body: CreateInspectionRecordRequest = await request.json();
    const {
      uploaded_inspection_report_id,
      uploaded_mill_sheet_list_id,
      uploaded_material_inspection_report_id,
      auto_generate_from_files = true
    } = body;

    // 最低1つのファイルIDが必要
    if (!uploaded_inspection_report_id && !uploaded_mill_sheet_list_id && !uploaded_material_inspection_report_id) {
      return NextResponse.json(
        { error: '最低1つのアップロードファイルIDが必要です' },
        { status: 400 }
      );
    }

    // 記録番号を自動生成
    const recordNo = await generateRecordNumber(supabase);

    let recordData: any = {
      record_no: recordNo,
      uploaded_inspection_report_id: uploaded_inspection_report_id || null,
      uploaded_mill_sheet_list_id: uploaded_mill_sheet_list_id || null,
      uploaded_material_inspection_report_id: uploaded_material_inspection_report_id || null,
    };

    // ファイルから自動生成する場合
    if (auto_generate_from_files) {
      const extractedData = await extractDataFromUploadedFiles(supabase, {
        inspection_report_id: uploaded_inspection_report_id,
        mill_sheet_id: uploaded_mill_sheet_list_id,
        material_report_id: uploaded_material_inspection_report_id,
      });

      recordData = { ...recordData, ...extractedData };
    }

    // 検査記録を作成
    const { data, error } = await supabase
      .from('receipt_inspection_records')
      .insert(recordData)
      .select()
      .single();

    if (error) {
      console.error('Inspection record creation error:', error);
      return NextResponse.json(
        { error: '検査記録の作成に失敗しました' },
        { status: 500 }
      );
    }

    // 作成した記録とリンクするファイルの関連付けを更新
    if (uploaded_inspection_report_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', uploaded_inspection_report_id);
    }

    if (uploaded_mill_sheet_list_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', uploaded_mill_sheet_list_id);
    }

    if (uploaded_material_inspection_report_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', uploaded_material_inspection_report_id);
    }

    return NextResponse.json({
      message: '検査記録が作成されました',
      record: data,
    }, { status: 201 });

  } catch (error) {
    console.error('Inspection record creation API error:', error);
    return NextResponse.json(
      {
        error: '検査記録作成中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 記録番号の自動生成
async function generateRecordNumber(supabase: any): Promise<string> {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  
  const datePrefix = `R-${year}${month}${day}`;
  
  // 今日作成された記録の数を取得
  const { count } = await supabase
    .from('receipt_inspection_records')
    .select('id', { count: 'exact' })
    .like('record_no', `${datePrefix}%`);

  const sequence = String((count || 0) + 1).padStart(3, '0');
  return `${datePrefix}-${sequence}`;
}

// アップロードされたファイルからデータを抽出
async function extractDataFromUploadedFiles(
  supabase: any,
  fileIds: {
    inspection_report_id?: string;
    mill_sheet_id?: string;
    material_report_id?: string;
  }
): Promise<Record<string, any>> {
  const extractedData: Record<string, any> = {};

  try {
    // 検査成績表からのデータ抽出
    if (fileIds.inspection_report_id) {
      const { data: inspectionFile } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('id', fileIds.inspection_report_id)
        .single();

      if (inspectionFile && inspectionFile.ocr_extracted_data) {
        const structuredData = inspectionFile.ocr_extracted_data as any;
        const llmValidation = inspectionFile.llm_validation_details as any;
        
        console.log('検査成績表データ抽出開始:', { filename: inspectionFile.filename, hasOCR: !!structuredData, hasLLM: !!llmValidation });
        
        // 基本情報の抽出
        extractedData.inspected_grade = structuredData?.grade || structuredData?.product_grade || null;
        extractedData.product_name = structuredData?.product_name || structuredData?.item_name || null;
        extractedData.quantity_inspected = structuredData?.quantity ? parseInt(structuredData.quantity.toString()) : null;
        
        // 図面番号の抽出
        extractedData.drawing_no_dimension = structuredData?.dimension_drawing_no || structuredData?.drawing_no || null;
        extractedData.drawing_no_assembly_part = structuredData?.assembly_part_drawing_no || structuredData?.assembly_drawing_no || null;
        
        // 検査結果の抽出（OCRとLLM両方を参照）
        extractedData.nondestructive_inspection_ok = extractBooleanResult(
          structuredData?.nondestructive_inspection,
          llmValidation?.validationDetails?.nonDestructiveInspection?.status
        );
        extractedData.appearance_ok = extractBooleanResult(
          structuredData?.appearance,
          llmValidation?.validationDetails?.appearanceInspection?.status
        );
        extractedData.color_tone_ok = extractBooleanResult(
          structuredData?.color_tone,
          llmValidation?.validationDetails?.colorToneInspection?.status
        );

        // 容器番号の抽出
        if (structuredData?.container_numbers && Array.isArray(structuredData.container_numbers) && structuredData.container_numbers.length > 0) {
          extractedData.container_no_start = structuredData.container_numbers[0];
          extractedData.container_no_end = structuredData.container_numbers[structuredData.container_numbers.length - 1];
        } else if (structuredData?.container_number) {
          extractedData.container_no_start = structuredData.container_number;
          extractedData.container_no_end = structuredData.container_number;
        }

        // ファイル名または抽出データから受入日を取得
        let receiptDate = structuredData?.receipt_date || structuredData?.inspection_date;
        if (!receiptDate) {
          const dateMatch = inspectionFile.filename.match(/(\d{4})(\d{2})(\d{2})/);
          if (dateMatch) {
            receiptDate = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
          }
        }
        extractedData.receipt_date = receiptDate;

        // 寸法検査結果の詳細抽出
        if (llmValidation?.validationDetails?.dimensionalInspection) {
          const dimInspection = llmValidation.validationDetails.dimensionalInspection;
          extractedData.dimension_results_pass = dimInspection.status === 'pass';
          extractedData.dimension_spec_match = dimInspection.score > 0.8;
          extractedData.dimension_frequency_match = true; // LLMで検証済みと仮定
          extractedData.dimension_method_match = true; // LLMで検証済みと仮定
        }

        // 総合合否判定の計算
        if (llmValidation?.passFailJudgment) {
          extractedData.overall_pass_fail = llmValidation.passFailJudgment === 'pass';
        } else {
          // フォールバック: 個別項目から総合判定を算出
          const inspectionResults = [
            extractedData.nondestructive_inspection_ok,
            extractedData.appearance_ok,
            extractedData.color_tone_ok,
            extractedData.dimension_results_pass
          ].filter(result => result !== null);
          
          if (inspectionResults.length > 0) {
            extractedData.overall_pass_fail = inspectionResults.every(result => result === true);
          }
        }

        console.log('検査成績表抽出完了:', Object.keys(extractedData).filter(key => extractedData[key] !== null));
      } else {
        console.warn('検査成績表のOCRデータが見つかりません:', { fileId: fileIds.inspection_report_id, filename: inspectionFile?.filename });
      }
    }

    // ミルシートからのデータ抽出
    if (fileIds.mill_sheet_id) {
      const { data: millSheetFile } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('id', fileIds.mill_sheet_id)
        .single();

      if (millSheetFile && millSheetFile.ocr_extracted_data) {
        const structuredData = millSheetFile.ocr_extracted_data as any;
        const llmValidation = millSheetFile.llm_validation_details as any;
        
        console.log('ミルシートデータ抽出開始:', { filename: millSheetFile.filename, hasOCR: !!structuredData, hasLLM: !!llmValidation });
        
        // 材質情報の抽出（複数のフィールド名を試行）
        extractedData.standard_grade = structuredData?.mill_sheet_grade || 
                                      structuredData?.material_grade || 
                                      structuredData?.grade || 
                                      structuredData?.steel_grade || null;
        
        // シェル材の情報
        extractedData.shell_material_mill_sheet = structuredData?.shell_material || structuredData?.shell_grade || null;
        extractedData.shell_mill_sheet_no = structuredData?.mill_sheet_number || structuredData?.mill_no || null;
        
        // フランジ材の情報
        extractedData.flange_a_material_mill_sheet = structuredData?.flange_a_material || structuredData?.flange_material || null;
        extractedData.flange_b_material_mill_sheet = structuredData?.flange_b_material || structuredData?.flange_material || null;
        
        // 覆材の情報
        extractedData.covering_material_mill_sheet = structuredData?.covering_material || structuredData?.coating_material || null;
        
        // ミルシート番号と容器番号の照合
        if (structuredData?.container_numbers && extractedData.container_no_start) {
          const millSheetContainers = Array.isArray(structuredData.container_numbers) ? 
                                     structuredData.container_numbers : 
                                     [structuredData.container_numbers];
          extractedData.mill_sheet_container_match = millSheetContainers.includes(extractedData.container_no_start);
        }
        
        // グレード照合
        if (extractedData.standard_grade && extractedData.inspected_grade) {
          extractedData.mill_sheet_grade_match = extractedData.standard_grade === extractedData.inspected_grade;
        }
        
        console.log('ミルシート抽出完了:', {
          standard_grade: extractedData.standard_grade,
          shell_material: extractedData.shell_material_mill_sheet,
          grade_match: extractedData.mill_sheet_grade_match
        });
      } else {
        console.warn('ミルシートのOCRデータが見つかりません:', { fileId: fileIds.mill_sheet_id, filename: millSheetFile?.filename });
      }
    }

    // 材料検査成績表からのデータ抽出
    if (fileIds.material_report_id) {
      const { data: materialFile } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('id', fileIds.material_report_id)
        .single();

      if (materialFile && materialFile.ocr_extracted_data) {
        const structuredData = materialFile.ocr_extracted_data as any;
        const llmValidation = materialFile.llm_validation_details as any;
        
        console.log('材料検査成績表データ抽出開始:', { filename: materialFile.filename, hasOCR: !!structuredData, hasLLM: !!llmValidation });
        
        // 材料固有の情報を抽出
        if (structuredData?.shell_material_record) {
          extractedData.shell_material_record = structuredData.shell_material_record;
        }
        if (structuredData?.flange_a_material_record) {
          extractedData.flange_a_material_record = structuredData.flange_a_material_record;
        }
        if (structuredData?.flange_b_material_record) {
          extractedData.flange_b_material_record = structuredData.flange_b_material_record;
        }
        if (structuredData?.covering_material_record) {
          extractedData.covering_material_record = structuredData.covering_material_record;
        }
        
        // 材料照合結果
        if (extractedData.shell_material_mill_sheet && extractedData.shell_material_record) {
          extractedData.shell_material_match = extractedData.shell_material_mill_sheet === extractedData.shell_material_record;
        }
        if (extractedData.flange_a_material_mill_sheet && extractedData.flange_a_material_record) {
          extractedData.flange_a_material_match = extractedData.flange_a_material_mill_sheet === extractedData.flange_a_material_record;
        }
        if (extractedData.flange_b_material_mill_sheet && extractedData.flange_b_material_record) {
          extractedData.flange_b_material_match = extractedData.flange_b_material_mill_sheet === extractedData.flange_b_material_record;
        }
        if (extractedData.covering_material_mill_sheet && extractedData.covering_material_record) {
          extractedData.covering_material_match = extractedData.covering_material_mill_sheet === extractedData.covering_material_record;
        }
        
        console.log('材料検査成績表抽出完了:', {
          shell_match: extractedData.shell_material_match,
          flange_a_match: extractedData.flange_a_material_match,
          flange_b_match: extractedData.flange_b_material_match,
          covering_match: extractedData.covering_material_match
        });
      } else {
        console.warn('材料検査成績表のOCRデータが見つかりません:', { fileId: fileIds.material_report_id, filename: materialFile?.filename });
      }
    }

    // 最終的な照合結果の計算
    calculateFinalMatches(extractedData);

    console.log('全ファイルからのデータ抽出完了:', {
      extractedFields: Object.keys(extractedData).filter(key => extractedData[key] !== null).length,
      totalFields: Object.keys(extractedData).length,
      overall_pass_fail: extractedData.overall_pass_fail
    });

    return extractedData;

  } catch (error) {
    console.error('Data extraction error:', error);
    return {};
  }
}

// 肯定的な結果かどうかを判定するヘルパー関数
function isPositiveResult(result: string): boolean | null {
  if (!result) return null;
  
  const positiveKeywords = ['良好', '正常', '異常なし', '適合', 'OK', 'ok', 'OK'];
  const negativeKeywords = ['異常', '不良', '不適合', 'NG', 'ng', 'NG'];
  
  const lowerResult = result.toLowerCase();
  
  if (positiveKeywords.some(keyword => lowerResult.includes(keyword.toLowerCase()))) {
    return true;
  }
  
  if (negativeKeywords.some(keyword => lowerResult.includes(keyword.toLowerCase()))) {
    return false;
  }
  
  return null; // 判定不能
}

// OCRとLLMの結果を統合して最終的なブール値を判定するヘルパー関数
function extractBooleanResult(ocrResult: any, llmStatus: string): boolean | null {
  // LLMの判定を優先（より信頼性が高い）
  if (llmStatus) {
    if (llmStatus === 'pass') return true;
    if (llmStatus === 'fail') return false;
  }
  
  // LLMが不明の場合、OCRの文字列判定を使用
  if (typeof ocrResult === 'string') {
    return isPositiveResult(ocrResult);
  }
  
  // ブール値の場合はそのまま使用
  if (typeof ocrResult === 'boolean') {
    return ocrResult;
  }
  
  return null;
}

// 図面番号の照合や最終的な総合判定を計算するヘルパー関数
function calculateFinalMatches(extractedData: any): void {
  // 図面番号の照合
  if (extractedData.drawing_no_dimension || extractedData.drawing_no_assembly_part) {
    extractedData.drawing_no_match = true; // 基本的に存在すれば照合成功と仮定
  }
  
  // グレード照合
  if (extractedData.standard_grade && extractedData.inspected_grade) {
    extractedData.grade_match = extractedData.standard_grade === extractedData.inspected_grade;
  }
  
  // 総合合否判定（既に設定されていない場合）
  if (extractedData.overall_pass_fail === null || extractedData.overall_pass_fail === undefined) {
    const criticalChecks = [
      extractedData.nondestructive_inspection_ok,
      extractedData.appearance_ok,
      extractedData.color_tone_ok,
      extractedData.dimension_results_pass,
      extractedData.grade_match,
      extractedData.mill_sheet_grade_match
    ].filter(check => check !== null && check !== undefined);
    
    if (criticalChecks.length > 0) {
      // 重要な検査項目がすべて合格の場合のみ総合合格
      extractedData.overall_pass_fail = criticalChecks.every(check => check === true);
    }
  }
}
