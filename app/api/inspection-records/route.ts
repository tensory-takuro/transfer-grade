import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { 
  validateMultipleDimensionTolerances, 
  createToleranceValidationSummary,
  extractMeasurementsFromOCRData
} from '@/lib/validation/dimension-tolerance-validator';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { 
  CreateInspectionRecordRequest,
  InspectionRecordData,
  UpdateInspectionRecordData
} from '@/lib/types/inspection-records';
import { 
  TypedSupabaseClient,
  FileExtractionData,
  ExtractedFileData
} from '@/lib/types/supabase-client';

// CreateInspectionRecordRequestは@/lib/types/inspection-recordsからインポート済み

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
      .from('acceptance_inspection_records')
      .select(`
        *,
        inspection_report:inspection_report_file_id(filename, storage_path),
        mill_sheet:mill_sheet_file_id(filename, storage_path),
        material_report:material_report_file_id(filename, storage_path)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // ステータスフィルタ（approval_status カラムを基準）
    if (status) {
      if (status === 'pass') {
        query = query.eq('approval_status', 'approved');
      } else if (status === 'fail') {
        query = query.eq('approval_status', 'rejected');
      } else if (status === 'processing') {
        query = query.eq('approval_status', 'pending');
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
      inspection_report_file_id,
      mill_sheet_file_id,
      material_report_file_id,
      auto_generate_from_files = true
    } = body;

    // 最低1つのファイルIDが必要
    if (!inspection_report_file_id && !mill_sheet_file_id && !material_report_file_id) {
      return NextResponse.json(
        { error: '最低1つのアップロードファイルIDが必要です' },
        { status: 400 }
      );
    }

    let recordData: any = {
      inspection_report_file_id: inspection_report_file_id || null,
      mill_sheet_file_id: mill_sheet_file_id || null,
      material_report_file_id: material_report_file_id || null,
      approval_status: 'pending',
    };

    // ファイルから自動生成する場合
    if (auto_generate_from_files) {
      const extractedData = await extractDataFromUploadedFiles(supabase, {
        inspection_report_id: inspection_report_file_id,
        mill_sheet_id: mill_sheet_file_id,
        material_report_id: material_report_file_id,
      });

      recordData = { ...recordData, ...extractedData };
    }

    // 検査記録を作成
    const { data, error } = await supabase
      .from('acceptance_inspection_records')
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
    if (inspection_report_file_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', inspection_report_file_id);
    }

    if (mill_sheet_file_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', mill_sheet_file_id);
    }

    if (material_report_file_id) {
      await supabase
        .from('uploaded_files')
        .update({ related_record_id: data.id })
        .eq('id', material_report_file_id);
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

// 削除: 記録番号の自動生成（新テーブルでは不要）

// アップロードされたファイルからデータを抽出
async function extractDataFromUploadedFiles(
  supabase: TypedSupabaseClient,
  fileIds: FileExtractionData
): Promise<ExtractedFileData> {
  const extractedData: ExtractedFileData = {};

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
        extractedData.product_grade = structuredData?.grade || structuredData?.product_grade || null;
        extractedData.quantity = structuredData?.quantity ? parseInt(structuredData.quantity.toString()) : null;
        
        // 図面番号の抽出
        extractedData.dimension_drawing_no = structuredData?.dimension_drawing_no || structuredData?.drawing_no || null;
        extractedData.assembly_drawing_no = structuredData?.assembly_part_drawing_no || structuredData?.assembly_drawing_no || null;
        
        // 検査結果の抽出（OCRとLLM両方を参照）- 新テーブルでは異常有無フラグ（正常=false, 異常=true, 未検査=null）
        const ndtResult = extractBooleanResult(
          structuredData?.nondestructive_inspection,
          llmValidation?.validationDetails?.nonDestructiveInspection?.status
        );
        // OCR処理完了後のみ判定結果を設定、それ以外は未検査(null)
        extractedData.ndt_result_abnormal = ndtResult !== null ? !ndtResult : null;
        
        const appearanceResult = extractBooleanResult(
          structuredData?.appearance,
          llmValidation?.validationDetails?.appearanceInspection?.status
        );
        extractedData.appearance_result_abnormal = appearanceResult !== null ? !appearanceResult : null;
        
        const colorToneResult = extractBooleanResult(
          structuredData?.color_tone,
          llmValidation?.validationDetails?.colorToneInspection?.status
        );
        extractedData.color_tone_result_abnormal = colorToneResult !== null ? !colorToneResult : null;

        // 容器番号の抽出（範囲形式優先）
        if (structuredData?.container_numbers && Array.isArray(structuredData.container_numbers) && structuredData.container_numbers.length > 0) {
          // 配列の場合は最小値～最大値の範囲形式で結合
          const numericContainers = structuredData.container_numbers
            .map((num: string) => parseInt(num))
            .filter((num: number) => !isNaN(num) && num > 0)
            .sort((a: number, b: number) => a - b);
            
          if (numericContainers.length === 1) {
            extractedData.container_serial_no = numericContainers[0].toString();
          } else if (numericContainers.length > 1) {
            const minNumber = Math.min(...numericContainers);
            const maxNumber = Math.max(...numericContainers);
            extractedData.container_serial_no = `${minNumber}～${maxNumber}`;
          } else {
            // 数値変換失敗時は元の配列を文字列結合
            extractedData.container_serial_no = structuredData.container_numbers.join(', ');
          }
        } else if (structuredData?.container_number) {
          extractedData.container_serial_no = structuredData.container_number;
        }

        // 削除: 受入日は新テーブルでは管理しない

        // 寸法検査結果の詳細抽出（新テーブルでは異常有無フラグ）
        if (llmValidation?.validationDetails?.dimensionalInspection) {
          const dimInspection = llmValidation.validationDetails.dimensionalInspection;
          extractedData.dimension_result_abnormal = dimInspection.status !== 'pass';
        }

        // 自動公差判定の実行（新機能）- OCR処理完了後のみ実行
        if (structuredData?.measurements && extractedData.product_grade) {
          try {
            console.log('自動公差判定開始:', extractedData.product_grade);
            const toleranceValidationResult = await performToleranceValidation(
              String(extractedData.product_grade),
              structuredData.measurements
            );
            
            if (toleranceValidationResult) {
              // 公差判定結果を寸法検査結果に反映（OCR処理完了後のみ）
              const hasFailures = toleranceValidationResult.summary.fail_count > 0;
              extractedData.dimension_result_abnormal = hasFailures;
              
              console.log('公差判定結果:', {
                total: toleranceValidationResult.summary.total_dimensions,
                pass: toleranceValidationResult.summary.pass_count,
                fail: toleranceValidationResult.summary.fail_count,
                overall: toleranceValidationResult.summary.overall_status
              });
            } else {
              // 公差判定データが不足している場合は未検査
              extractedData.dimension_result_abnormal = null;
            }
          } catch (toleranceError) {
            console.warn('公差判定エラー:', toleranceError);
            // 公差判定に失敗した場合は未検査状態
            extractedData.dimension_result_abnormal = null;
          }
        } else {
          // OCRデータまたは製品グレードが不足している場合は未検査
          extractedData.dimension_result_abnormal = null;
        }

        // 承認ステータスの設定（新テーブルでは承認ワークフロー）
        if (llmValidation?.passFailJudgment) {
          extractedData.approval_status = llmValidation.passFailJudgment === 'pass' ? 'pending' : 'pending';
        } else {
          extractedData.approval_status = 'pending'; // デフォルトは承認待ち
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
        
        // 材質情報の抽出（新テーブル構造に対応）
        if (!extractedData.product_grade) {
          extractedData.product_grade = structuredData?.mill_sheet_grade || 
                                        structuredData?.material_grade || 
                                        structuredData?.grade || 
                                        structuredData?.steel_grade || null;
        }
        
        // シェル材の情報
        extractedData.shell_manufacturing_no = structuredData?.mill_sheet_number || structuredData?.mill_no || null;
        extractedData.shell_material_spec = structuredData?.shell_material || structuredData?.shell_grade || null;
        
        // フランジ材の情報
        extractedData.shell_flange_a_material_spec = structuredData?.flange_a_material || structuredData?.flange_material || null;
        extractedData.shell_flange_b_material_spec = structuredData?.flange_b_material || structuredData?.flange_material || null;
        
        // 覆材の情報
        extractedData.cover_ring_material_spec = structuredData?.covering_material || structuredData?.coating_material || null;
        
        // 材質整合性の確認（新テーブルでは整合性フラグ）
        if (extractedData.shell_material_spec) {
          extractedData.shell_material_consistency = true; // OCRで抽出できた場合は基本的に整合
        }
        if (extractedData.shell_flange_a_material_spec) {
          extractedData.shell_flange_a_material_consistency = true;
        }
        if (extractedData.shell_flange_b_material_spec) {
          extractedData.shell_flange_b_material_consistency = true;
        }
        if (extractedData.cover_ring_material_spec) {
          extractedData.cover_ring_material_consistency = true;
        }
        
        console.log('ミルシート抽出完了:', {
          product_grade: extractedData.product_grade,
          shell_manufacturing_no: extractedData.shell_manufacturing_no,
          shell_material_spec: extractedData.shell_material_spec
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
        
        // 材料固有の情報を抽出（新テーブルでは製造番号も含む）
        if (structuredData?.shell_manufacturing_no && !extractedData.shell_manufacturing_no) {
          extractedData.shell_manufacturing_no = structuredData.shell_manufacturing_no;
        }
        if (structuredData?.shell_flange_a_manufacturing_no) {
          extractedData.shell_flange_a_manufacturing_no = structuredData.shell_flange_a_manufacturing_no;
        }
        if (structuredData?.shell_flange_b_manufacturing_no) {
          extractedData.shell_flange_b_manufacturing_no = structuredData.shell_flange_b_manufacturing_no;
        }
        if (structuredData?.cover_ring_manufacturing_no) {
          extractedData.cover_ring_manufacturing_no = structuredData.cover_ring_manufacturing_no;
        }
        
        // 材料整合性の確認（追加）
        if (structuredData?.shell_material_spec && !extractedData.shell_material_consistency) {
          extractedData.shell_material_consistency = true;
        }
        if (structuredData?.shell_flange_a_material_spec && !extractedData.shell_flange_a_material_consistency) {
          extractedData.shell_flange_a_material_consistency = true;
        }
        if (structuredData?.shell_flange_b_material_spec && !extractedData.shell_flange_b_material_consistency) {
          extractedData.shell_flange_b_material_consistency = true;
        }
        if (structuredData?.cover_ring_material_spec && !extractedData.cover_ring_material_consistency) {
          extractedData.cover_ring_material_consistency = true;
        }
        
        console.log('材料検査成績表抽出完了:', {
          shell_consistency: extractedData.shell_material_consistency,
          flange_a_consistency: extractedData.shell_flange_a_material_consistency,
          flange_b_consistency: extractedData.shell_flange_b_material_consistency,
          cover_ring_consistency: extractedData.cover_ring_material_consistency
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
      approval_status: extractedData.approval_status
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
  
  const cleanResult = result.trim();
  
  // 明確に正常を示すキーワード（優先度高）
  const positiveKeywords = ['良好', '正常', '異常なし', '適合', 'OK', 'ok', '無'];
  // 明確に異常を示すキーワード
  const negativeKeywords = ['不良', '不適合', 'NG', 'ng', '有'];
  
  // 「異常（無・有）」形式の特別処理
  if (cleanResult.includes('異常') && cleanResult.includes('無')) {
    return true; // 異常が無い = 正常
  }
  if (cleanResult.includes('異常') && cleanResult.includes('有')) {
    return false; // 異常が有る = 異常
  }
  
  const lowerResult = cleanResult.toLowerCase();
  
  // 正常キーワードのチェック
  if (positiveKeywords.some(keyword => lowerResult.includes(keyword.toLowerCase()))) {
    return true;
  }
  
  // 異常キーワードのチェック（単独の「異常」は文脈による）
  if (negativeKeywords.some(keyword => lowerResult.includes(keyword.toLowerCase()))) {
    return false;
  }
  
  // 単独の「異常」は文脈で判断
  if (cleanResult === '異常') {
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

// 公差判定を実行するヘルパー関数
async function performToleranceValidation(productGrade: string, measurementsData: any) {
  try {
    // Supabaseクライアントの作成
    const supabaseClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    
    // 受入規格標準書の取得
    const { data: acceptanceStandard, error: standardError } = await supabaseClient
      .from('acceptance_standards')
      .select('*')
      .eq('product_grade', productGrade)
      .eq('is_active', true)
      .single();

    if (standardError || !acceptanceStandard) {
      console.warn(`製品グレード「${productGrade}」の受入規格標準書が見つかりません`);
      return null;
    }

    // OCRデータから測定値を抽出
    const measurements = extractMeasurementsFromOCRData({ measurements: measurementsData });
    
    if (measurements.length === 0) {
      console.warn('測定値データが見つかりません');
      return null;
    }

    // 公差判定実行
    const validationResults = validateMultipleDimensionTolerances(
      measurements,
      acceptanceStandard
    );

    // サマリー作成
    const summary = createToleranceValidationSummary(validationResults);

    return {
      validation_results: validationResults,
      summary,
      acceptance_standard_id: acceptanceStandard.id
    };

  } catch (error) {
    console.error('公差判定処理エラー:', error);
    throw error;
  }
}

// 最終的なデータ整合性を確認するヘルパー関数（新テーブル用）
function calculateFinalMatches(extractedData: any): void {
  // 図面番号が存在するか確認（新テーブルでは特別なフラグはない）
  // 特に処理不要
  
  // 承認ステータスが未設定の場合はデフォルトを設定
  if (!extractedData.approval_status) {
    extractedData.approval_status = 'pending';
  }
  
  // 異常フラグのデフォルト値設定（未検査）
  if (extractedData.dimension_result_abnormal === undefined) {
    extractedData.dimension_result_abnormal = null;
  }
  if (extractedData.ndt_result_abnormal === undefined) {
    extractedData.ndt_result_abnormal = null;
  }
  if (extractedData.appearance_result_abnormal === undefined) {
    extractedData.appearance_result_abnormal = null;
  }
  if (extractedData.color_tone_result_abnormal === undefined) {
    extractedData.color_tone_result_abnormal = null;
  }
}
