import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

// Issue詳細取得API
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = createClient();
    const { id } = await params;

    const { data: issue, error } = await supabase
      .from('issues')
      .select(`
        *,
        created_by_profile:user_profiles!issues_created_by_fkey(display_name, email),
        assigned_to_profile:user_profiles!issues_assigned_to_fkey(display_name, email),
        inspection_record:acceptance_inspection_records(record_title, status, inspection_date),
        comments:issue_comments(
          *,
          user_profile:user_profiles(display_name, email)
        ),
        attachments:issue_attachments(*)
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Issue not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching issue:', error);
      return NextResponse.json(
        { error: 'Failed to fetch issue' },
        { status: 500 }
      );
    }

    return NextResponse.json({ issue });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Issue更新API
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = createClient();
    const { id } = await params;
    const body = await request.json();

    // ステータスが resolved または closed に変更された場合、resolved_at を設定
    const updateData: any = { ...body };
    if (body.status === 'resolved' || body.status === 'closed') {
      updateData.resolved_at = new Date().toISOString();
    } else if (body.status === 'open' || body.status === 'in_progress') {
      updateData.resolved_at = null;
    }

    const { data: issue, error } = await supabase
      .from('issues')
      .update(updateData)
      .eq('id', id)
      .select(`
        *,
        created_by_profile:user_profiles!issues_created_by_fkey(display_name, email),
        assigned_to_profile:user_profiles!issues_assigned_to_fkey(display_name, email),
        inspection_record:acceptance_inspection_records(record_title, status)
      `)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Issue not found' },
          { status: 404 }
        );
      }
      console.error('Error updating issue:', error);
      return NextResponse.json(
        { error: 'Failed to update issue' },
        { status: 500 }
      );
    }

    return NextResponse.json({ issue });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Issue削除API
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = createClient();
    const { id } = await params;

    const { error } = await supabase
      .from('issues')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting issue:', error);
      return NextResponse.json(
        { error: 'Failed to delete issue' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}








