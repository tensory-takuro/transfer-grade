import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

// Issue一覧取得・作成API
export async function GET(request: NextRequest) {
  try {
    console.log('Issues GET API called');
    const supabase = createClient();
    const { searchParams } = new URL(request.url);
    
    // クエリパラメータ取得
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const category = searchParams.get('category');
    const assigned_to = searchParams.get('assigned_to');
    const created_by = searchParams.get('created_by');
    const inspection_record_id = searchParams.get('inspection_record_id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search');
    
    // ベースクエリ - まずシンプルなクエリから開始
    let query = supabase
      .from('issues')
      .select('*')
      .order('created_at', { ascending: false });

    // フィルタリング
    if (status) query = query.eq('status', status as any);
    if (priority) query = query.eq('priority', priority as any);
    if (category) query = query.eq('category', category as any);
    if (assigned_to) query = query.eq('assigned_to', assigned_to);
    if (created_by) query = query.eq('created_by', created_by);
    if (inspection_record_id) query = query.eq('inspection_record_id', inspection_record_id);
    
    // 検索機能
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
    }

    // ページネーション
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data: issues, error } = await query;
    
    // 総件数を別途取得
    const { count } = await supabase
      .from('issues')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error('Error fetching issues:', error);
      return NextResponse.json(
        { error: 'Failed to fetch issues', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      issues,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Issue作成API
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const body = await request.json();

    console.log('Issue creation request:', body);

    // 必須フィールドの検証
    if (!body.title || !body.created_by) {
      console.error('Missing required fields:', { title: body.title, created_by: body.created_by });
      return NextResponse.json(
        { error: 'Title and created_by are required' },
        { status: 400 }
      );
    }

    // Issue作成
    const { data: issue, error } = await supabase
      .from('issues')
      .insert([
        {
          title: body.title,
          description: body.description || null,
          status: body.status || 'open',
          priority: body.priority || 'medium',
          category: body.category || 'quality',
          assigned_to: body.assigned_to || null,
          created_by: body.created_by,
          inspection_record_id: body.inspection_record_id || null,
          due_date: body.due_date || null,
        },
      ])
      .select(`
        *,
        created_by_profile:user_profiles!issues_created_by_fkey(display_name, email),
        assigned_to_profile:user_profiles!issues_assigned_to_fkey(display_name, email),
        inspection_record:acceptance_inspection_records(record_title, status)
      `)
      .single();

    if (error) {
      console.error('Error creating issue:', error);
      return NextResponse.json(
        { error: 'Failed to create issue', details: error.message },
        { status: 500 }
      );
    }

    console.log('Issue created successfully:', issue);
    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
