import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

// Issue コメント一覧取得・作成API
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = createClient();
    const { id: issueId } = await params;

    const { data: comments, error } = await supabase
      .from('issue_comments')
      .select(`
        *,
        user_profile:user_profiles(display_name, email)
      `)
      .eq('issue_id', issueId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching comments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch comments' },
        { status: 500 }
      );
    }

    return NextResponse.json({ comments });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Issue コメント作成API
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = createClient();
    const { id: issueId } = await params;
    const body = await request.json();

    // 必須フィールドの検証
    if (!body.content || !body.user_id) {
      return NextResponse.json(
        { error: 'Content and user_id are required' },
        { status: 400 }
      );
    }

    // Issue存在確認
    const { data: issue, error: issueError } = await supabase
      .from('issues')
      .select('id')
      .eq('id', issueId)
      .single();

    if (issueError || !issue) {
      return NextResponse.json(
        { error: 'Issue not found' },
        { status: 404 }
      );
    }

    // コメント作成
    const { data: comment, error } = await supabase
      .from('issue_comments')
      .insert([
        {
          issue_id: issueId,
          user_id: body.user_id,
          content: body.content,
        },
      ])
      .select(`
        *,
        user_profile:user_profiles(display_name, email)
      `)
      .single();

    if (error) {
      console.error('Error creating comment:', error);
      return NextResponse.json(
        { error: 'Failed to create comment' },
        { status: 500 }
      );
    }

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}








