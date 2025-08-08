import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // 環境変数の確認
    const checks = {
      supabase_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      supabase_anon_key: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      gemini_api_key: !!process.env.GEMINI_API_KEY,
    };

    // Supabase接続テスト
    let supabaseConnected = false;
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      );
      
      // 簡単な接続テスト
      const { error } = await supabase.from('uploaded_files').select('count').limit(1);
      supabaseConnected = !error;
    } catch (error) {
      console.error('Supabase connection test failed:', error);
    }

    // Gemini API テスト
    let geminiConnected = false;
    let geminiError = null;
    if (process.env.GEMINI_API_KEY) {
      try {
        const { GoogleGenerativeAI } = await import('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });
        
        // 簡単なテスト
        const result = await model.generateContent("Hello");
        geminiConnected = true;
      } catch (error) {
        console.error('Gemini API test failed:', error);
        geminiError = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    const result = {
      timestamp: new Date().toISOString(),
      environment_variables: checks,
      connections: {
        supabase: supabaseConnected,
        gemini: geminiConnected,
      },
      errors: {
        gemini_error: geminiError,
      },
      overall_status: checks.supabase_url && checks.supabase_anon_key && supabaseConnected ? 'partial' : 'failed',
    };

    // Gemini が動作していれば success
    if (geminiConnected) {
      result.overall_status = 'success';
    }

    return NextResponse.json(result, { status: 200 });

  } catch (error) {
    console.error('Environment test error:', error);
    return NextResponse.json(
      {
        error: 'Environment test failed',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
