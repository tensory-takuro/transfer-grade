import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { recordAuditLog } from '@/lib/audit-logger';

// 検査記録の承認
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const recordId = resolvedParams.id;
    const { action, comments } = await request.json();

    // action: 'approve' | 'reject'
    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json(
        { error: '無効なアクションです' },
        { status: 400 }
      );
    }

    // 検査記録の存在確認
    const { data: currentRecord, error: fetchError } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', recordId)
      .single();

    if (fetchError || !currentRecord) {
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    // 既に承認済みの場合はエラー
    if (currentRecord.approval_status === 'approved') {
      return NextResponse.json(
        { error: '既に承認済みの検査記録です' },
        { status: 400 }
      );
    }

    // 承認・差し戻し処理
    const updateData: Record<string, unknown> = {
      approval_status: action === 'approve' ? 'approved' : 'rejected',
      approved_by: action === 'approve' ? user.id : null,
      approved_at: action === 'approve' ? new Date().toISOString() : null,
      rejection_reason: action === 'reject' ? comments : null,
      updated_at: new Date().toISOString(),
    };

    const { data: updatedRecord, error: updateError } = await supabase
      .from('acceptance_inspection_records')
      .update(updateData)
      .eq('id', recordId)
      .select()
      .single();

    if (updateError) {
      console.error('Record approval update error:', updateError);
      return NextResponse.json(
        { error: '承認状態の更新に失敗しました' },
        { status: 500 }
      );
    }

    // 監査ログの記録
    await recordAuditLog(supabase, {
      user_id: user.id,
      action: action === 'approve' ? 'approve' : 'reject',
      table_name: 'receipt_inspection_records',
      record_id: recordId,
      old_values: { approval_status: currentRecord.approval_status },
      new_values: updateData,
    });

    return NextResponse.json({
      message: action === 'approve' ? '検査記録が承認されました' : '検査記録が差し戻されました',
      record: updatedRecord,
    });

  } catch (error) {
    console.error('Approval API error:', error);
    return NextResponse.json(
      {
        error: '承認処理中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
