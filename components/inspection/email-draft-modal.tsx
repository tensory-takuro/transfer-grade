"use client";

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { 
  Mail, 
  Loader2, 
  Copy, 
  ExternalLink, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Sparkles
} from 'lucide-react';

interface EmailDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordId: string;
  recordInfo: {
    record_no: string;
    product_name: string;
    judgment_status: 'pass' | 'fail' | 'incomplete';
  };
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

// 目的の選択肢
const PURPOSE_OPTIONS = [
  { value: 'report', label: '検査結果報告' },
  { value: 'approval_request', label: '承認依頼' },
  { value: 'failure_notification', label: '不合格通知' },
  { value: 'correction_request', label: '修正依頼' },
  { value: 'completion_notification', label: '完了通知' },
  { value: 'inquiry', label: '問い合わせ' },
  { value: 'other', label: 'その他' }
];

// 宛先の候補
const RECIPIENT_SUGGESTIONS = [
  '品質管理部',
  '製造部',
  '技術部',
  '営業部',
  '購買部',
  '検査責任者',
  '部門長',
  'お客様'
];

export function EmailDraftModal({ isOpen, onClose, recordId, recordInfo }: EmailDraftModalProps) {
  const [emailInput, setEmailInput] = useState<EmailDraftInput>({
    recipient: '',
    purpose: 'report',
    urgency: 'normal',
    additionalContext: '',
    attachPDF: true
  });
  
  const [emailDraft, setEmailDraft] = useState<EmailDraftResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [step, setStep] = useState<'input' | 'preview'>('input');

  // フォーム入力の更新
  const handleInputChange = (field: keyof EmailDraftInput, value: any) => {
    setEmailInput(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // メールドラフト生成
  const handleGenerateDraft = async () => {
    try {
      setGenerating(true);

      // 入力値検証
      if (!emailInput.recipient.trim()) {
        toast.error('宛先を入力してください');
        return;
      }

      // デバッグ用: 認証をスキップ
      console.log('デバッグ: 認証をスキップしてメール生成APIを呼び出し');

      const response = await fetch(`/api/inspection-records/${recordId}/generate-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ emailInput }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'メールドラフト生成に失敗しました');
      }

      const result = await response.json();
      setEmailDraft(result.emailDraft);
      setStep('preview');
      
      toast.success('メールドラフトを生成しました');

    } catch (error: any) {
      console.error('メールドラフト生成エラー:', error);
      toast.error(`メールドラフト生成中にエラーが発生しました: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  // メール本文をクリップボードにコピー
  const handleCopyToClipboard = async () => {
    if (!emailDraft) return;

    const emailText = `件名: ${emailDraft.subject}\n\n${emailDraft.body}`;
    
    try {
      await navigator.clipboard.writeText(emailText);
      toast.success('メール内容をクリップボードにコピーしました');
    } catch (error) {
      console.error('クリップボードコピーエラー:', error);
      toast.error('クリップボードへのコピーに失敗しました');
    }
  };

  // メーラーで開く
  const handleOpenInMailer = () => {
    if (!emailDraft) return;

    const subject = encodeURIComponent(emailDraft.subject);
    const body = encodeURIComponent(emailDraft.body);
    const to = encodeURIComponent(emailInput.recipient);
    
    const mailtoLink = `mailto:${to}?subject=${subject}&body=${body}`;
    window.open(mailtoLink, '_blank');
  };

  // モーダルを閉じる
  const handleClose = () => {
    setStep('input');
    setEmailDraft(null);
    setEmailInput({
      recipient: '',
      purpose: 'report',
      urgency: 'normal',
      additionalContext: '',
      attachPDF: true
    });
    onClose();
  };

  // 判定結果のアイコンとスタイル
  const getJudgmentConfig = () => {
    switch (recordInfo.judgment_status) {
      case 'pass':
        return {
          icon: CheckCircle,
          color: 'text-green-600',
          bgColor: 'bg-green-100',
          label: '合格'
        };
      case 'fail':
        return {
          icon: XCircle,
          color: 'text-red-600',
          bgColor: 'bg-red-100',
          label: '不合格'
        };
      case 'incomplete':
        return {
          icon: AlertTriangle,
          color: 'text-yellow-600',
          bgColor: 'bg-yellow-100',
          label: '要修正'
        };
      default:
        return {
          icon: AlertTriangle,
          color: 'text-gray-600',
          bgColor: 'bg-gray-100',
          label: '未判定'
        };
    }
  };

  const judgmentConfig = getJudgmentConfig();
  const JudgmentIcon = judgmentConfig.icon;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent 
        className="max-w-[1500px] w-full xl:w-[1500px] h-[90vh] flex flex-col"
        style={{ width: '1500px', maxWidth: '95vw' }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            メールドラフト作成
          </DialogTitle>
          <DialogDescription>
            検査記録に基づいてAIがメールドラフトを生成します
          </DialogDescription>
        </DialogHeader>

        {/* 検査記録情報 */}
        <Card className="mb-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">検査記録情報</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-sm font-medium">記録番号:</span>
                <span className="ml-2">{recordInfo.record_no}</span>
              </div>
              <div>
                <span className="text-sm font-medium">品名:</span>
                <span className="ml-2">{recordInfo.product_name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">判定結果:</span>
                <Badge className={`${judgmentConfig.bgColor} ${judgmentConfig.color}`}>
                  <JudgmentIcon className="h-3 w-3 mr-1" />
                  {judgmentConfig.label}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex-1 overflow-hidden">
          {step === 'input' ? (
            /* 入力フォーム */
            <div className="space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="recipient">宛先 *</Label>
                  <Input
                    id="recipient"
                    value={emailInput.recipient}
                    onChange={(e) => handleInputChange('recipient', e.target.value)}
                    placeholder="宛先を入力してください"
                    className="mt-1"
                  />
                  <div className="mt-2 flex flex-wrap gap-1">
                    {RECIPIENT_SUGGESTIONS.map(suggestion => (
                      <Button
                        key={suggestion}
                        variant="outline"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={() => handleInputChange('recipient', suggestion)}
                      >
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="purpose">目的 *</Label>
                  <Select value={emailInput.purpose} onValueChange={(value) => handleInputChange('purpose', value)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PURPOSE_OPTIONS.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="urgency">緊急度</Label>
                  <Select value={emailInput.urgency} onValueChange={(value: 'low' | 'normal' | 'high') => handleInputChange('urgency', value)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">低</SelectItem>
                      <SelectItem value="normal">通常</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="attachPDF"
                      checked={emailInput.attachPDF}
                      onCheckedChange={(checked) => handleInputChange('attachPDF', checked)}
                    />
                    <Label htmlFor="attachPDF" className="text-sm">
                      PDF添付について言及する
                    </Label>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="additionalContext">追加情報</Label>
                <Textarea
                  id="additionalContext"
                  value={emailInput.additionalContext}
                  onChange={(e) => handleInputChange('additionalContext', e.target.value)}
                  placeholder="特記事項や追加で伝えたい内容があれば入力してください"
                  className="mt-1 h-24"
                />
              </div>
            </div>
          ) : (
            /* プレビュー */
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-blue-500" />
                  生成されたメールドラフト
                </h3>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopyToClipboard}>
                    <Copy className="h-4 w-4 mr-1" />
                    コピー
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleOpenInMailer}>
                    <ExternalLink className="h-4 w-4 mr-1" />
                    メーラーで開く
                  </Button>
                </div>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">件名</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="p-3 bg-muted rounded-md">
                    <p className="font-medium">{emailDraft?.subject}</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">本文</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="p-3 bg-muted rounded-md">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                      {emailDraft?.body}
                    </pre>
                  </div>
                </CardContent>
              </Card>

              <div className="text-xs text-muted-foreground">
                生成日時: {emailDraft && new Date(emailDraft.generatedAt).toLocaleString('ja-JP')}
              </div>
            </div>
          )}
        </div>

        {/* フッター */}
        <div className="flex justify-between items-center pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {step === 'input' ? '必要な情報を入力してください' : 'メール内容を確認してください'}
          </div>
          <div className="flex gap-2">
            {step === 'preview' && (
              <Button variant="outline" onClick={() => setStep('input')}>
                戻る
              </Button>
            )}
            <Button variant="outline" onClick={handleClose}>
              閉じる
            </Button>
            {step === 'input' && (
              <Button 
                onClick={handleGenerateDraft}
                disabled={generating || !emailInput.recipient.trim()}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    生成中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-1" />
                    ドラフト生成
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
