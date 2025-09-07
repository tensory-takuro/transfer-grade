import { NextResponse } from 'next/server';

export async function GET() {
  try {
    console.log('=== 環境変数デバッグ ===');
    
    const envCheck = {
      hasSupabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      supabaseUrlLength: process.env.NEXT_PUBLIC_SUPABASE_URL?.length || 0,
      serviceKeyLength: process.env.SUPABASE_SERVICE_ROLE_KEY?.length || 0,
      supabaseUrlPrefix: process.env.NEXT_PUBLIC_SUPABASE_URL?.substring(0, 30) || 'undefined',
      nodeEnv: process.env.NODE_ENV,
      allEnvKeys: Object.keys(process.env).filter(key => 
        key.includes('SUPABASE') || key.includes('NEXT_PUBLIC')
      )
    };

    console.log('環境変数チェック結果:', envCheck);

    return NextResponse.json({
      success: true,
      envCheck,
      message: '環境変数チェック完了'
    });

  } catch (error) {
    console.error('環境変数チェックエラー:', error);
    
    return NextResponse.json({
      success: false,
      error: 'API実行エラー',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
