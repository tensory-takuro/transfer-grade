import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';

// マスタデータ種別の定義
const MASTER_DATA_CATEGORIES = {
  standard_grades: '標準グレード',
  dimension_specs: '寸法規格',
  dimension_methods: '測定法',
  inspection_frequencies: '検査頻度',
  tolerances: '公差設定',
  drawing_mappings: '図番号マッピング',
  validation_rules: '検証ルール',
} as const;

type MasterDataCategory = keyof typeof MASTER_DATA_CATEGORIES;

// マスタデータの取得
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') as MasterDataCategory;

    let query = supabase.from('master_data').select('*');

    // カテゴリフィルタ
    if (category && Object.keys(MASTER_DATA_CATEGORIES).includes(category)) {
      query = query.eq('category', category);
    }

    const { data, error } = await query.order('category').order('key');

    if (error) {
      console.error('Master data fetch error:', error);
      return NextResponse.json(
        { error: 'マスタデータの取得に失敗しました' },
        { status: 500 }
      );
    }

    // カテゴリ別にグループ化
    const groupedData = data.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = [];
      }
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, typeof data>);

    return NextResponse.json({
      categories: MASTER_DATA_CATEGORIES,
      data: groupedData,
      total: data.length,
    });

  } catch (error) {
    console.error('Master data API error:', error);
    return NextResponse.json(
      {
        error: 'マスタデータAPI エラー',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// マスタデータの作成
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { category, key, value, description } = body;

    // 入力検証
    if (!category || !key || !value) {
      return NextResponse.json(
        { error: 'category, key, value は必須項目です' },
        { status: 400 }
      );
    }

    if (!Object.keys(MASTER_DATA_CATEGORIES).includes(category)) {
      return NextResponse.json(
        { error: '無効なカテゴリです' },
        { status: 400 }
      );
    }

    // 重複チェック
    const { data: existing } = await supabase
      .from('master_data')
      .select('id')
      .eq('category', category)
      .eq('key', key)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: '同じカテゴリとキーの組み合わせが既に存在します' },
        { status: 409 }
      );
    }

    // マスタデータ作成
    const { data, error } = await supabase
      .from('master_data')
      .insert({
        category,
        key,
        value,
        description: description || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Master data creation error:', error);
      return NextResponse.json(
        { error: 'マスタデータの作成に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'マスタデータが作成されました',
      data,
    }, { status: 201 });

  } catch (error) {
    console.error('Master data creation API error:', error);
    return NextResponse.json(
      {
        error: 'マスタデータ作成中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// マスタデータの更新
export async function PUT(request: NextRequest) {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id, category, key, value, description } = body;

    // 入力検証
    if (!id || !category || !key || !value) {
      return NextResponse.json(
        { error: 'id, category, key, value は必須項目です' },
        { status: 400 }
      );
    }

    // マスタデータ更新
    const { data, error } = await supabase
      .from('master_data')
      .update({
        category,
        key,
        value,
        description: description || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Master data update error:', error);
      return NextResponse.json(
        { error: 'マスタデータの更新に失敗しました' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'マスタデータが見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'マスタデータが更新されました',
      data,
    });

  } catch (error) {
    console.error('Master data update API error:', error);
    return NextResponse.json(
      {
        error: 'マスタデータ更新中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// マスタデータの削除
export async function DELETE(request: NextRequest) {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'id パラメータが必要です' },
        { status: 400 }
      );
    }

    // マスタデータ削除
    const { error } = await supabase
      .from('master_data')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Master data deletion error:', error);
      return NextResponse.json(
        { error: 'マスタデータの削除に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'マスタデータが削除されました',
    });

  } catch (error) {
    console.error('Master data deletion API error:', error);
    return NextResponse.json(
      {
        error: 'マスタデータ削除中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
