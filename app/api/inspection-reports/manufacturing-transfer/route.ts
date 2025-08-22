import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

interface ManufacturingTransferRequest {
  shell_manufacturing_no?: string;
  shell_flange_a_manufacturing_no?: string;
  shell_flange_b_manufacturing_no?: string;
  cover_ring_manufacturing_no?: string;
  mill_sheet_containers?: Array<{
    certificate_no: string;
    part_type: string;
  }>;
}

// 製造番号転記API
export async function POST(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const body: ManufacturingTransferRequest = await request.json();
    const { 
      shell_manufacturing_no,
      shell_flange_a_manufacturing_no,
      shell_flange_b_manufacturing_no,
      cover_ring_manufacturing_no,
      mill_sheet_containers
    } = body;

    let transferredCount = 0;
    const transferResults: any[] = [];

    // 1. 最新の受入検査記録表を取得（承認待ちまたは作成中のもの）
    const { data: inspectionRecords, error: recordsError } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .in('approval_status', ['pending', 'draft'])
      .order('created_at', { ascending: false })
      .limit(5);

    if (recordsError) {
      console.error('受入検査記録表取得エラー:', recordsError);
      return NextResponse.json({ error: '受入検査記録表の取得に失敗しました' }, { status: 500 });
    }

    // 2. 各製造番号を対応する受入検査記録表に転記
    for (const record of inspectionRecords || []) {
      const updateData: any = {
        updated_at: new Date().toISOString(),
      };

      let hasUpdates = false;

      // シェル製造番号の転記
      if (shell_manufacturing_no && !record.shell_manufacturing_no) {
        updateData.shell_manufacturing_no = shell_manufacturing_no;
        hasUpdates = true;
        transferResults.push({
          record_id: record.id,
          field: 'shell_manufacturing_no',
          value: shell_manufacturing_no,
          status: 'transferred'
        });
      }

      // シェルフランジA製造番号の転記
      if (shell_flange_a_manufacturing_no && !record.shell_flange_a_manufacturing_no) {
        updateData.shell_flange_a_manufacturing_no = shell_flange_a_manufacturing_no;
        hasUpdates = true;
        transferResults.push({
          record_id: record.id,
          field: 'shell_flange_a_manufacturing_no',
          value: shell_flange_a_manufacturing_no,
          status: 'transferred'
        });
      }

      // シェルフランジB製造番号の転記
      if (shell_flange_b_manufacturing_no && !record.shell_flange_b_manufacturing_no) {
        updateData.shell_flange_b_manufacturing_no = shell_flange_b_manufacturing_no;
        hasUpdates = true;
        transferResults.push({
          record_id: record.id,
          field: 'shell_flange_b_manufacturing_no',
          value: shell_flange_b_manufacturing_no,
          status: 'transferred'
        });
      }

      // カバーリング製造番号の転記
      if (cover_ring_manufacturing_no && !record.cover_ring_manufacturing_no) {
        updateData.cover_ring_manufacturing_no = cover_ring_manufacturing_no;
        hasUpdates = true;
        transferResults.push({
          record_id: record.id,
          field: 'cover_ring_manufacturing_no',
          value: cover_ring_manufacturing_no,
          status: 'transferred'
        });
      }

      // 更新がある場合のみデータベースを更新
      if (hasUpdates) {
        const { error: updateError } = await supabase
          .from('acceptance_inspection_records')
          .update(updateData)
          .eq('id', record.id);

        if (updateError) {
          console.error('受入検査記録表更新エラー:', updateError);
          transferResults.push({
            record_id: record.id,
            status: 'error',
            error: updateError.message
          });
        } else {
          transferredCount++;
        }
      }
    }

    // 3. ミルシート一覧データも更新
    if (mill_sheet_containers && mill_sheet_containers.length > 0) {
      const { data: millSheets, error: millError } = await supabase
        .from('mill_sheet_lists')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      if (millError) {
        console.error('ミルシート一覧取得エラー:', millError);
      } else if (millSheets && millSheets.length > 0) {
        // 最新のミルシートに製造番号情報を関連付け
        for (const millSheet of millSheets) {
          const updateData: any = {
            updated_at: new Date().toISOString(),
          };

          let hasUpdates = false;

          // 各部品タイプに応じて製造番号を設定
          for (const container of mill_sheet_containers) {
            if (container.part_type === 'SHELL' && shell_manufacturing_no) {
              updateData.shell_no = shell_manufacturing_no;
              hasUpdates = true;
            } else if (container.part_type === 'SHELL FRANGE-A' && shell_flange_a_manufacturing_no) {
              updateData.shell_flange_a_no = shell_flange_a_manufacturing_no;
              hasUpdates = true;
            } else if (container.part_type === 'SHELL FRANGE-B' && shell_flange_b_manufacturing_no) {
              updateData.shell_flange_b_no = shell_flange_b_manufacturing_no;
              hasUpdates = true;
            } else if (container.part_type === 'COVER RING' && cover_ring_manufacturing_no) {
              updateData.cover_ring_no = cover_ring_manufacturing_no;
              hasUpdates = true;
            }
          }

          if (hasUpdates) {
            const { error: updateError } = await supabase
              .from('mill_sheet_lists')
              .update(updateData)
              .eq('id', millSheet.id);

            if (updateError) {
              console.error('ミルシート一覧更新エラー:', updateError);
            }
          }
        }
      }
    }

    // 監査ログの記録
    await supabase
      .from('audit_logs')
      .insert({
        user_id: user.id,
        action: 'manufacturing_number_transfer',
        table_name: 'acceptance_inspection_records',
        new_values: {
          shell_manufacturing_no,
          shell_flange_a_manufacturing_no,
          shell_flange_b_manufacturing_no,
          cover_ring_manufacturing_no,
          transferred_count: transferredCount,
          transfer_results: transferResults,
        },
      });

    return NextResponse.json({
      success: true,
      transferred_count: transferredCount,
      transfer_results: transferResults,
      processed_records: inspectionRecords?.length || 0,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('製造番号転記API エラー:', error);
    return NextResponse.json(
      {
        error: '製造番号転記中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
