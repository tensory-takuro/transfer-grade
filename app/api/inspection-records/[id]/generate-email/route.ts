import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

// Gemini APIキーの確認
const geminiApiKey = process.env.GEMINI_API_KEY;
console.log('Gemini APIキー確認:', { hasKey: !!geminiApiKey, keyLength: geminiApiKey?.length || 0 });

// 動的インポート用の関数
async function createGeminiClient() {
  if (!geminiApiKey) {
    console.log('Gemini APIキーが設定されていません');
    return null;
  }
  
  try {
    console.log('GoogleGenerativeAIを動的インポート中...');
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    console.log('Gemini APIクライアント初期化成功');
    return genAI;
  } catch (error) {
    console.error('Gemini API初期化エラー:', error);
    return null;
  }
}

interface EmailDraftInput {
  recipient: string;
  purpose: string;
  urgency: 'low' | 'normal' | 'high';
  additionalContext?: string;
  attachPDF: boolean;
}

interface EmailDraftResult {
  subject: string;
  body: string;
  generatedAt: string;
}

// メール生成プロンプト
const generateEmailPrompt = (input: EmailDraftInput, record: any, judgment: any) => `
あなたは品質管理部門の検査員です。以下の検査記録に基づいて、適切なビジネスメールのドラフトを作成してください。

【検査記録情報】
- 記録番号: ${record.record_title || record.id}
- 品名: ${record.product_name || '未設定'}
- 規格グレード: ${record.standard_grade || '未設定'}
- 検査日: ${record.inspection_date || '未設定'}
- 検査員: ${record.inspector_name || '未設定'}
- 判定結果: ${judgment.status === 'pass' ? '合格' : judgment.status === 'fail' ? '不合格' : '要修正'}

【検査結果詳細】
- 寸法検査: ${record.dimension_result_abnormal === null ? '未検査' : record.dimension_result_abnormal ? '異常' : '正常'}
- 非破壊検査: ${record.ndt_result_abnormal === null ? '未検査' : record.ndt_result_abnormal ? '異常' : '正常'}
- 外観検査: ${record.appearance_result_abnormal === null ? '未検査' : record.appearance_result_abnormal ? '異常' : '正常'}
- 色調検査: ${record.color_tone_result_abnormal === null ? '未検査' : record.color_tone_result_abnormal ? '異常' : '正常'}

【メール要件】
- 宛先: ${input.recipient}
- 目的: ${input.purpose}
- 緊急度: ${input.urgency === 'high' ? '高' : input.urgency === 'normal' ? '通常' : '低'}
- 追加情報: ${input.additionalContext || 'なし'}
- PDF添付: ${input.attachPDF ? 'あり' : 'なし'}

【出力要件】
以下のJSON形式で出力してください：
{
  "subject": "適切な件名",
  "body": "丁寧で簡潔なビジネスメール本文"
}

【メール作成ガイドライン】
1. 敬語を適切に使用し、ビジネスマナーに沿った文面にする
2. 検査結果を明確かつ簡潔に記載する
3. 緊急度に応じた適切なトーンを使用する
4. 必要に応じて次のアクションを提案する
5. ${judgment.status === 'fail' ? '不合格の場合は、改善提案や対応方法も含める' : ''}
6. ${input.attachPDF ? 'PDF添付について言及する' : ''}
7. 件名は内容が一目でわかるよう簡潔にまとめる

【注意事項】
- 専門用語は必要に応じて説明を加える
- 相手の立場を考慮した適切な表現を使用する
- 緊急度が高い場合は、迅速な対応を求める表現を含める
- 判定結果に応じて適切な次のステップを提案する
`;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: recordId } = await params;
    const { emailInput }: { emailInput: EmailDraftInput } = await request.json();

    // 認証チェック（デバッグ用に一時的に無効化）
    const authHeader = request.headers.get('authorization');
    console.log('認証ヘッダー確認:', { hasAuthHeader: !!authHeader });
    
    // デバッグ用: 認証チェックをスキップ
    // if (!authHeader) {
    //   return NextResponse.json(
    //     { error: '認証トークンが必要です' },
    //     { status: 401 }
    //   );
    // }

    // 入力値検証
    if (!emailInput.recipient || !emailInput.purpose) {
      return NextResponse.json(
        { error: '宛先と目的は必須です' },
        { status: 400 }
      );
    }

    // デバッグ用: モックデータを使用
    console.log('デバッグ: モックデータを使用してメール生成をテスト');
    
    const record = {
      id: recordId,
      record_title: 'NM-810FC 受入検査記録 #テスト',
      product_name: 'NM-810FC',
      standard_grade: 'NM-810FC',
      inspection_date: '2025-01-26',
      inspector_name: 'テスト検査員',
      dimension_result_abnormal: false,
      ndt_result_abnormal: false,
      appearance_result_abnormal: false,
      color_tone_result_abnormal: false,
      ai_judgment_result: {
        status: 'pass',
        message: '全ての検査項目が正常です（テスト）',
        timestamp: new Date().toISOString(),
        hasAbnormal: false,
        canExportPDF: true,
        missingFields: [],
        abnormalFields: []
      }
    };

    const judgment = record.ai_judgment_result;
    console.log('モックレコード準備完了:', { recordId: record.id, title: record.record_title });

    // Gemini APIまたはモックでメールドラフトを生成
    let emailDraft: EmailDraftResult;
    
    console.log('Gemini APIクライアントを作成中...');
    const genAI = await createGeminiClient();
    
    if (genAI) {
      console.log('Gemini APIでメールドラフトを生成');
      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });
        const prompt = generateEmailPrompt(emailInput, record, judgment);

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // JSONレスポンスをパース
        try {
          // JSON部分を抽出（```json と ``` で囲まれている場合に対応）
          const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);
          const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : text;
          
          const parsed = JSON.parse(jsonText);
          emailDraft = {
            subject: parsed.subject || '検査記録について',
            body: parsed.body || text,
            generatedAt: new Date().toISOString()
          };
        } catch (parseError) {
          console.warn('JSON解析失敗、テキストをそのまま使用:', parseError);
          // JSONパースに失敗した場合は、テキストを適切に分割
          const lines = text.split('\n').filter(line => line.trim());
          const subject = lines.find(line => line.includes('件名') || line.includes('Subject'))?.replace(/.*[:：]\s*/, '') || 
                        `検査記録 ${record.record_title || record.id} について`;
          const body = lines.filter(line => 
            !line.includes('件名') && 
            !line.includes('Subject') && 
            line.trim().length > 0
          ).join('\n');

          emailDraft = {
            subject,
            body: body || text,
            generatedAt: new Date().toISOString()
          };
        }
      } catch (geminiError) {
        console.error('Gemini API呼び出しエラー:', geminiError);
        // Gemini APIエラー時はモックを使用
        emailDraft = createMockEmailDraft(emailInput, record, judgment);
      }
    } else {
      console.log('Gemini API未設定、モックメールドラフトを生成');
      emailDraft = createMockEmailDraft(emailInput, record, judgment);
    }
    
    console.log('メールドラフト生成完了:', { subject: emailDraft.subject });

    // 監査ログ記録（デバッグ用に一時的に無効化）
    console.log('監査ログ記録をスキップ（デバッグモード）:', {
      recordId,
      subject: emailDraft.subject,
      judgmentStatus: judgment.status
    });

    return NextResponse.json({
      success: true,
      emailDraft,
      recordInfo: {
        id: record.id,
        record_no: record.record_title || record.id,
        judgment_status: judgment.status,
        product_name: record.product_name
      }
    });

  } catch (error) {
    console.error('メールドラフト生成エラー:', error);
    return NextResponse.json(
      { error: 'メールドラフト生成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// モックメールドラフト生成関数
function createMockEmailDraft(emailInput: EmailDraftInput, record: any, judgment: any): EmailDraftResult {
  return {
    subject: `【${judgment.status === 'pass' ? '合格' : judgment.status === 'fail' ? '不合格' : '要修正'}】${record.record_title} - 検査結果報告`,
    body: `${emailInput.recipient} 様

いつもお世話になっております。

検査記録について、以下の通りご報告いたします。

■ 検査記録情報
・記録番号: ${record.record_title}
・品名: ${record.product_name}
・検査日: ${record.inspection_date}
・検査員: ${record.inspector_name}

■ 検査結果
・寸法検査: ${record.dimension_result_abnormal ? '異常' : '正常'}
・非破壊検査: ${record.ndt_result_abnormal ? '異常' : '正常'}
・外観検査: ${record.appearance_result_abnormal ? '異常' : '正常'}
・色調検査: ${record.color_tone_result_abnormal ? '異常' : '正常'}

■ 総合判定
${judgment.status === 'pass' ? '合格' : judgment.status === 'fail' ? '不合格' : '要修正'}

${judgment.status === 'pass' 
  ? '全ての検査項目において基準を満たしており、品質に問題ございません。' 
  : judgment.status === 'fail' 
    ? '一部の検査項目で基準を満たさない結果となりました。詳細については添付の検査記録をご確認ください。'
    : '検査記録に不備があるため、修正が必要です。'
}

${emailInput.attachPDF ? '詳細な検査記録をPDFファイルにて添付いたします。' : ''}

${emailInput.additionalContext ? `
■ 補足事項
${emailInput.additionalContext}
` : ''}

ご不明な点がございましたら、お気軽にお問い合わせください。

よろしくお願いいたします。`,
    generatedAt: new Date().toISOString()
  };
}
