import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 検査記録に関連するファイル一覧を取得
export async function GET(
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

    // 検査記録の存在確認
    const { data: record, error: recordError } = await supabase
      .from('acceptance_inspection_records')
      .select('id')
      .eq('id', recordId)
      .single();

    if (recordError || !record) {
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    // 関連ファイルを取得
    const { data: files, error: filesError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('inspection_record_id', recordId)
      .order('created_at', { ascending: true });

    if (filesError) {
      console.error('Files fetch error:', filesError);
      return NextResponse.json(
        { error: 'ファイルの取得に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      files: files || [],
      count: files?.length || 0,
    });

  } catch (error) {
    console.error('Files API error:', error);
    return NextResponse.json(
      {
        error: 'ファイル取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
