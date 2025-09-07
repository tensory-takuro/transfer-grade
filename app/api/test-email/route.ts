import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    console.log('=== テストメールAPI開始 ===');
    
    const body = await request.json();
    console.log('リクエストボディ:', body);
    
    const mockEmailDraft = {
      subject: 'テストメール件名',
      body: `テストメール本文

宛先: ${body.emailInput?.recipient || '未設定'}
目的: ${body.emailInput?.purpose || '未設定'}
緊急度: ${body.emailInput?.urgency || '未設定'}

これはテスト用のメールドラフトです。`,
      generatedAt: new Date().toISOString()
    };

    console.log('テストメールドラフト生成完了:', mockEmailDraft.subject);

    return NextResponse.json({
      success: true,
      emailDraft: mockEmailDraft,
      recordInfo: {
        id: 'test123',
        record_no: 'テスト記録',
        judgment_status: 'pass',
        product_name: 'テスト製品'
      }
    });

  } catch (error) {
    console.error('テストメールAPIエラー:', error);
    return NextResponse.json(
      { error: 'テストメール生成中にエラーが発生しました', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
