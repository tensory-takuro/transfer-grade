import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

// ユーザー一覧取得API
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    
    // 認証確認
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // ユーザープロファイル一覧を取得
    const { data: users, error } = await supabase
      .from('user_profiles')
      .select('user_id, display_name, email, role')
      .eq('is_active', true)
      .order('display_name', { ascending: true });

    if (error) {
      console.error('Error fetching users:', error);
      return NextResponse.json(
        { error: 'Failed to fetch users' },
        { status: 500 }
      );
    }

    // user_idをidにマッピング
    const formattedUsers = users?.map(user => ({
      id: user.user_id,
      display_name: user.display_name,
      email: user.email,
      role: user.role
    })) || [];

    return NextResponse.json({ users: formattedUsers });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}








