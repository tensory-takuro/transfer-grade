"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
// 統一型定義をインポート
import { FIELD_MAPPINGS, INSPECTION_RESULT_MAPPING, type FileType } from '@/lib/types/ocr';
import { 
  ArrowLeft, 
  Save, 
  FileText, 
  Scan,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Upload,
  Eye,
  Clock,
  Brain,
  Mail
} from 'lucide-react';
import { OCRTransferPanel } from './ocr-transfer-panel-fixed';
import { InspectionStatusSelect } from '@/components/ui/inspection-status-select';
import { DataFieldWithStatus } from '@/components/ui/data-field-with-status';
import { AcceptanceStandardAccordion } from './acceptance-standard-accordion';
import { DimensionDetailModal } from '../ocr/dimension-detail-modal';
import { FieldClassificationConfig, DEFAULT_FIELD_CLASSIFICATION } from '@/lib/types/field-classification';
import { AIJudgmentCard } from './ai-judgment-card';
import { EmailDraftModal } from './email-draft-modal';

interface AcceptanceRecord {
  id: string;
  record_title: string;
  record_description: string | null;
  product_grade: string | null;
  product_name?: string | null;
  standard_grade?: string | null;
  inspected_grade?: string | null;
  receipt_date?: string | null;
  container_serial_no: string | null;
  quantity: number | null;
  dimension_drawing_no: string | null;
  assembly_drawing_no: string | null;
  inspection_date: string | null;
  inspector_name: string | null;
  status: string;
  ocr_status: string;
  approval_status: string;
  dimension_result_abnormal: boolean | null;
  ndt_result_abnormal: boolean | null;
  appearance_result_abnormal: boolean | null;
  color_tone_result_abnormal: boolean | null;
  inspection_report_file_id: string | null;
  mill_sheet_file_id: string | null;
  material_report_file_id: string | null;
  created_at: string;
  updated_at: string;
  // 追加フィールド
  shell_manufacturing_no?: string | null;
  shell_material_spec?: string | null;
  shell_material_consistency?: boolean | null;
  shell_flange_a_manufacturing_no?: string | null;
  shell_flange_a_material_spec?: string | null;
  shell_flange_a_material_consistency?: boolean | null;
  shell_flange_b_manufacturing_no?: string | null;
  shell_flange_b_material_spec?: string | null;
  shell_flange_b_material_consistency?: boolean | null;
  cover_ring_manufacturing_no?: string | null;
  cover_ring_material_spec?: string | null;
  cover_ring_material_consistency?: boolean | null;
  approved_by?: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
  ocr_processed_at?: string | null;
  ai_judgment_result?: any;
  ai_judgment_timestamp?: string | null;
}

interface AcceptanceRecordDetailProps {
  record: AcceptanceRecord;
  onBack: () => void;
  onRecordUpdate: (updatedRecord: AcceptanceRecord) => void;
}

export function AcceptanceRecordDetail({ record: initialRecord, onBack, onRecordUpdate }: AcceptanceRecordDetailProps) {
  const [record, setRecord] = useState<AcceptanceRecord>(initialRecord);
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [transferredFields, setTransferredFields] = useState<Set<string>>(new Set());
  const [comparisonResults, setComparisonResults] = useState<Record<string, 'match' | 'mismatch' | 'pending'>>({});
  const [cachedOCRData, setCachedOCRData] = useState<any>(null); // OCRデータのローカルキャッシュ
  const [showDimensionDetail, setShowDimensionDetail] = useState(false);
  const [fieldClassification, setFieldClassification] = useState<FieldClassificationConfig>(DEFAULT_FIELD_CLASSIFICATION);
  
  // AI判定関連の状態
  const [aiJudgment, setAiJudgment] = useState<any>(null);
  const [judging, setJudging] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // 初期化時にAI判定結果を読み込み
  useEffect(() => {
    if (record.ai_judgment_result) {
      setAiJudgment(record.ai_judgment_result);
    }
  }, [record.ai_judgment_result]);

  // 項目分類設定の取得
  useEffect(() => {
    const fetchFieldClassification = async () => {
      try {
        if (!record.product_grade) return;

        // TODO: acceptance_standardsテーブルが利用可能になったら有効化
        // const { supabase } = await import('@/lib/supabase/client');
        // const { data, error } = await supabase
        //   .from('acceptance_standards')
        //   .select('field_classification')
        //   .eq('product_grade', record.product_grade)
        //   .eq('is_active', true)
        //   .maybeSingle();
        
        const data = null;
        const error = null;

        if (!error && data && (data as any).field_classification) {
          try {
            // JSONStringの場合はパースする
            const rawClassification = (data as any).field_classification;
            const classification = typeof rawClassification === 'string' 
              ? JSON.parse(rawClassification)
              : rawClassification;
            
            setFieldClassification(classification as FieldClassificationConfig);
            console.log('項目分類設定を取得:', classification);
          } catch (parseError) {
            console.error('項目分類設定パースエラー:', parseError);
            setFieldClassification(DEFAULT_FIELD_CLASSIFICATION);
          }
        } else {
          console.log('項目分類設定が見つからないため、デフォルトを使用');
          setFieldClassification(DEFAULT_FIELD_CLASSIFICATION);
        }
      } catch (error) {
        console.error('項目分類設定取得エラー:', error);
      }
    };

    fetchFieldClassification();
  }, [record.product_grade]);

  // フィールド値の更新
  const handleFieldChange = (field: string, value: any) => {
    console.log(`📝 フィールド更新: ${field} = ${value} (type: ${typeof value})`);
    
    setRecord(prev => {
      const updated = {
        ...prev,
        [field]: value
      };
      
      // 重要フィールドの更新を特別にログ出力
      if (['container_serial_no', 'quantity', 'ndt_result_abnormal', 'appearance_result_abnormal', 'color_tone_result_abnormal'].includes(field)) {
        console.log(`🎯 重要フィールド更新後の状態:`, {
          field,
          oldValue: (prev as any)[field],
          newValue: value,
          recordId: prev.id
        });
      }
      
      return updated;
    });
    setHasChanges(true);
  };

  // OCRデータ転記処理
  const handleOCRDataTransfer = (extractedData: any) => {
    console.log('=== OCRデータ転記処理開始 ===');
    console.log('受信したOCRデータ:', extractedData);
    
    // OCRデータをローカルキャッシュに保存
    setCachedOCRData(extractedData);
    console.log('OCRデータをローカルキャッシュに保存');
    
    // 統一されたフィールドマッピングを使用
    const fileType = extractedData.file_type as FileType || 'inspection_report';
    const fieldMappings = FIELD_MAPPINGS[fileType] || FIELD_MAPPINGS.inspection_report;

    let updatedFields: string[] = [];
    
    // マッピングに基づいてデータを転記
    Object.entries(fieldMappings).forEach(([sourceKey, targetKey]) => {
      if (extractedData[sourceKey] !== null && extractedData[sourceKey] !== undefined) {
        let value = extractedData[sourceKey];
        
        // 特定フィールドの特別処理
        if (sourceKey === 'container_numbers' && Array.isArray(value)) {
          // 配列を文字列に変換
          value = value.join(', ');
        } else if (sourceKey === 'measurements' && Array.isArray(value)) {
          // 寸法測定データは別途処理（後で実装）
          console.log('寸法測定データを検出:', value.length, '件');
          // ここではスキップし、後でperformInspectionJudgmentで処理
          return;
        } else if (targetKey.endsWith('_abnormal')) {
          // 統一された検査結果変換ロジックを使用
          if (typeof value === 'string') {
            const normalizedValue = value.trim();
            value = INSPECTION_RESULT_MAPPING[normalizedValue as keyof typeof INSPECTION_RESULT_MAPPING] ?? 
                   (normalizedValue.includes('不良') || normalizedValue.includes('異常') || normalizedValue.includes('NG'));
          } else if (typeof value === 'boolean') {
            value = !value; // true=合格, false=不合格 なので反転
          }
        } else if (typeof value === 'number' && targetKey === 'quantity') {
          // 数量は数値として保持
          value = Math.max(0, Math.floor(value)); // 正の整数に制限
        }
        
        handleFieldChange(targetKey, value);
        updatedFields.push(targetKey);
        
        // 転記されたフィールドを記録
        setTransferredFields(prev => new Set([...prev, targetKey]));
        
        console.log(`✅ 転記成功: ${sourceKey} -> ${targetKey} = ${value} (type: ${typeof value})`);
        
        // 重要フィールドの転記を特別にログ出力
        if (['container_serial_no', 'quantity', 'ndt_result_abnormal', 'appearance_result_abnormal', 'color_tone_result_abnormal'].includes(targetKey)) {
          console.log(`🔥 重要フィールド転記: ${targetKey} = ${value}`);
        }
      }
    });
    
    // 化学成分データの特別処理
    if (extractedData.chemical_composition && typeof extractedData.chemical_composition === 'object') {
      console.log('化学成分データを検出:', extractedData.chemical_composition);
      // 化学成分はコメント欄に記録
      const chemicalInfo = Object.entries(extractedData.chemical_composition)
        .filter(([_, value]) => value !== null && value !== undefined)
        .map(([element, value]) => `${element}: ${value}%`)
        .join(', ');
      
      if (chemicalInfo) {
        const currentComments = (record as any).comments || '';
        const newComments = currentComments ? `${currentComments}\n化学成分: ${chemicalInfo}` : `化学成分: ${chemicalInfo}`;
        handleFieldChange('comments', newComments);
        updatedFields.push('comments (化学成分)');
      }
    }
    
    // 機械的性質データの特別処理
    if (extractedData.mechanical_properties && typeof extractedData.mechanical_properties === 'object') {
      console.log('機械的性質データを検出:', extractedData.mechanical_properties);
      const mechanicalInfo = Object.entries(extractedData.mechanical_properties)
        .filter(([_, value]) => value !== null && value !== undefined)
        .map(([property, value]) => {
          const label = {
            tensile_strength: '引張強さ',
            yield_strength: '耐力',
            elongation: '伸び'
          }[property] || property;
          const unit = property === 'elongation' ? '%' : 'N/mm²';
          return `${label}: ${value}${unit}`;
        })
        .join(', ');
      
      if (mechanicalInfo) {
        const currentComments = (record as any).comments || '';
        const newComments = currentComments ? `${currentComments}\n機械的性質: ${mechanicalInfo}` : `機械的性質: ${mechanicalInfo}`;
        handleFieldChange('comments', newComments);
        updatedFields.push('comments (機械的性質)');
      }
    }
    
    // OCRステータスを更新
    handleFieldChange('ocr_status', 'completed');
    
    // 照合処理を実行（照合対象項目について）
    performComparison(extractedData);
    
    // 検査結果の自動判定を実行
    performInspectionJudgment(extractedData);
    
    console.log('転記完了フィールド:', updatedFields);
    toast.success(`OCRデータを転記しました（${updatedFields.length}項目）。保存ボタンを押して確定してください。`);
  };

  // 照合処理（受入規格標準書との比較）
  const performComparison = async (extractedData: any) => {
    try {
      console.log('=== 照合処理開始 ===');
      
      // 受入規格標準書データを取得
      if (!record.product_grade) {
        console.log('グレード情報がないため照合をスキップ');
        return;
      }

      // TODO: acceptance_standardsテーブルが利用可能になったら有効化
      // const { supabase } = await import('@/lib/supabase/client');
      // const { data: standardData, error } = await supabase
      //   .from('acceptance_standards')
      //   .select('*')
      //   .eq('product_grade', record.product_grade)
      //   .single();

      // if (error || !standardData) {
      //   console.log('受入規格標準書が見つからないため照合をスキップ');
      //   return;
      // }

      console.log('受入規格標準書機能は一時的に無効化されています');
      return;

      // 照合対象項目の比較
      // const comparisonFields = {
      //   'product_grade': { ocr: extractedData.product_grade, standard: standardData.product_grade },
      //   'dimension_drawing_no': { ocr: extractedData.dimension_drawing_no, standard: standardData.standard_dimension_drawing },
      //   'assembly_drawing_no': { ocr: extractedData.assembly_drawing_no, standard: standardData.standard_assembly_drawing },
      //   'shell_material_spec': { ocr: extractedData.shell_material_spec, standard: standardData.shell_standard_material },
      //   'shell_flange_a_material_spec': { ocr: extractedData.shell_flange_a_material_spec, standard: standardData.shell_flange_standard_material },
      //   'shell_flange_b_material_spec': { ocr: extractedData.shell_flange_b_material_spec, standard: standardData.shell_flange_standard_material },
      //   'cover_ring_material_spec': { ocr: extractedData.cover_ring_material_spec, standard: standardData.cover_ring_standard_material }
      // };

      // 照合処理は一時的に無効化
      // const newComparisonResults: Record<string, 'match' | 'mismatch' | 'pending'> = {};
      
      // Object.entries(comparisonFields).forEach(([fieldName, { ocr, standard }]) => {
      //   if (ocr && standard) {
      //     newComparisonResults[fieldName] = ocr === standard ? 'match' : 'mismatch';
      //     console.log(`照合結果 ${fieldName}: OCR[${ocr}] vs 標準[${standard}] = ${newComparisonResults[fieldName]}`);
      //   } else {
      //     newComparisonResults[fieldName] = 'pending';
      //   }
      // });

      // setComparisonResults(newComparisonResults);
      // console.log('照合処理完了:', newComparisonResults);

    } catch (error) {
      console.error('照合処理エラー:', error);
    }
  };

  // 検査結果の自動判定
  const performInspectionJudgment = async (extractedData: any) => {
    try {
      console.log('=== 検査結果自動判定開始 ===');
      
      // 1. 寸法検査の自動判定
      await performDimensionInspectionJudgment(extractedData);
      
      // 2. 外観・非破壊・色調検査の自動判定
      performOtherInspectionJudgments(extractedData);
      
      console.log('検査結果自動判定完了');
      
    } catch (error) {
      console.error('検査結果自動判定エラー:', error);
    }
  };

  // 寸法検査の自動判定
  const performDimensionInspectionJudgment = async (extractedData: any) => {
    try {
      // OCRで読み取った寸法データがあるかチェック
      if (!extractedData.measurements || extractedData.measurements.length === 0) {
        console.log('寸法データが不足しているため、OCRから再取得を試行');
        
        // 検査成績表ファイルから寸法データを再取得
        const dimensionData = await fetchDimensionDataFromOCR();
        if (dimensionData && dimensionData.length > 0) {
          extractedData.measurements = dimensionData;
          console.log('OCRから寸法データを取得:', dimensionData);
        } else {
          console.log('寸法データが取得できないため寸法検査は未検査のまま');
          return;
        }
      }

      // 受入規格標準書から寸法範囲を取得
      if (!record.product_grade) {
        console.log('グレード情報がないため寸法検査は未検査のまま');
        return;
      }

      // TODO: acceptance_standardsテーブルが利用可能になったら有効化
      // const { supabase } = await import('@/lib/supabase/client');
      // const { data: standardData, error } = await supabase
      //   .from('acceptance_standards')
      //   .select('*')
      //   .eq('product_grade', record.product_grade)
      //   .single();

      // if (error || !standardData) {
      console.log('受入規格標準書機能は一時的に無効化されているため寸法検査は未検査のまま');
      return;
    } catch (error) {
      console.error('寸法検査判定エラー:', error);
    }
  };

  // 保存処理
  const handleSave = async () => {
    try {
      setLoading(true);
      
      // デバッグ: 保存前のレコード状態をログ出力
      console.log('=== 保存処理開始 ===');
      console.log('保存対象レコード:', {
        id: record.id,
        product_grade: record.product_grade,
        container_serial_no: record.container_serial_no,
        quantity: record.quantity,
        inspector_name: record.inspector_name,
        dimension_result_abnormal: record.dimension_result_abnormal,
        ndt_result_abnormal: record.ndt_result_abnormal,
        appearance_result_abnormal: record.appearance_result_abnormal,
        color_tone_result_abnormal: record.color_tone_result_abnormal,
      });
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch(`/api/inspection-records/${record.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(record),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '保存に失敗しました');
      }

      const result = await response.json();
      setRecord(result.record);
      setHasChanges(false);
      onRecordUpdate(result.record);
      
      toast.success('検査記録が更新されました');

    } catch (error: any) {
      console.error('保存エラー:', error);
      toast.error(`保存中にエラーが発生しました: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 外観・非破壊・色調検査の自動判定
  const performOtherInspectionJudgments = (extractedData: any) => {
    try {
      // 非破壊検査の判定
      if (extractedData.ndt_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.ndt_inspection_result);
        handleFieldChange('ndt_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'ndt_result_abnormal']));
        console.log(`非破壊検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.ndt_inspection_result})`);
      }
      
      // 外観検査の判定
      if (extractedData.appearance_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.appearance_inspection_result);
        handleFieldChange('appearance_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'appearance_result_abnormal']));
        console.log(`外観検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.appearance_inspection_result})`);
      }
      
      // 色調検査の判定
      if (extractedData.color_tone_inspection_result) {
        const hasAbnormal = judgeInspectionResult(extractedData.color_tone_inspection_result);
        handleFieldChange('color_tone_result_abnormal', hasAbnormal);
        setTransferredFields(prev => new Set([...prev, 'color_tone_result_abnormal']));
        console.log(`色調検査結果: ${hasAbnormal ? '異常' : '正常'} (${extractedData.color_tone_inspection_result})`);
      }
      
    } catch (error) {
      console.error('その他検査判定エラー:', error);
    }
  };

  // 検査結果文字列から異常判定を行う
  const judgeInspectionResult = (resultText: string): boolean => {
    if (!resultText || typeof resultText !== 'string') return false;
    
    const normalizedText = resultText.toLowerCase().trim();
    
    // 「有」が含まれている場合は異常
    if (normalizedText.includes('有')) {
      return true;
    }
    
    // 「無」のみの場合は正常
    if (normalizedText.includes('無') && !normalizedText.includes('有')) {
      return false;
    }
    
    // 明示的に異常を示すキーワード
    const abnormalKeywords = ['異常', '不良', 'ng', '×', 'fail', 'error'];
    if (abnormalKeywords.some(keyword => normalizedText.includes(keyword))) {
      return true;
    }
    
    // 明示的に正常を示すキーワード
    const normalKeywords = ['正常', '良好', 'ok', '○', 'pass', 'good'];
    if (normalKeywords.some(keyword => normalizedText.includes(keyword))) {
      return false;
    }
    
    // 判定できない場合はログに記録して未検査のまま（falseを返す）
    console.log(`検査結果判定不能: "${resultText}"`);
    return false;
  };



  // OCRから寸法データを取得
  const fetchDimensionDataFromOCR = async (): Promise<any[] | null> => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.log('セッションがないため寸法データ取得をスキップ');
        return null;
      }

      // 検査成績表ファイルを探す
      const { data: files, error: filesError } = await supabase
        .from('uploaded_files')
        .select('*')
        .eq('related_record_id', record.id)
        .eq('file_type', 'inspection_report')
        .order('created_at', { ascending: false })
        .limit(1);

      if (filesError || !files || files.length === 0) {
        console.log('検査成績表ファイルが見つからない');
        return null;
      }

      const inspectionFile = files[0];
      console.log('検査成績表ファイル発見:', inspectionFile.filename);

      // OCR処理を実行
      const ocrResponse = await fetch('/api/ocr/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          fileId: inspectionFile.id,
          fileType: 'inspection_report'
        }),
      });

      if (!ocrResponse.ok) {
        console.error('OCR処理失敗:', ocrResponse.status, ocrResponse.statusText);
        return null;
      }

      const ocrResult = await ocrResponse.json();
      console.log('OCR処理結果:', ocrResult);

      // 単一ファイル処理のレスポンス構造（POSTリクエスト）
      if (ocrResult.structured_data && ocrResult.structured_data.measurements) {
        console.log('寸法データ取得成功:', ocrResult.structured_data.measurements.length, '件');
        return ocrResult.structured_data.measurements;
      }
      
      // バッチ処理のレスポンス構造（PUTリクエスト）にも対応
      if (ocrResult.results && ocrResult.results.length > 0) {
        const firstResult = ocrResult.results[0];
        if (firstResult.structured_data && firstResult.structured_data.measurements) {
          console.log('寸法データ取得成功（バッチ）:', firstResult.structured_data.measurements.length, '件');
          return firstResult.structured_data.measurements;
        }
      }

      console.log('寸法データが見つかりませんでした');
      return null;

    } catch (error) {
      console.error('寸法データ取得エラー:', error);
      return null;
    }
  };

  // フィールドのステータスを取得
  const getFieldStatus = (fieldName: string): 'pending' | 'completed' | 'failed' => {
    // 転記されたフィールドの場合
    if (transferredFields.has(fieldName)) {
      // 照合対象項目の場合は照合結果も考慮
      if (comparisonResults[fieldName]) {
        return comparisonResults[fieldName] === 'match' ? 'completed' : 'failed';
      }
      // 転記対象項目の場合は転記完了
      return 'completed';
    }
    
    return 'pending';
  };

  // AI判定実行
  const handleAIJudgment = async () => {
    try {
      setJudging(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      console.log('セッション確認:', {
        hasSession: !!session,
        hasUser: !!session?.user,
        hasToken: !!session?.access_token,
        sessionError,
        userId: session?.user?.id,
        tokenLength: session?.access_token?.length
      });
      
      if (sessionError) {
        console.error('セッション取得エラー:', sessionError);
        throw new Error(`認証エラー: ${sessionError.message}`);
      }
      
      if (!session || !session.access_token) {
        throw new Error('認証トークンが必要です。再ログインしてください。');
      }

      const apiUrl = `/api/inspection-records/${record.id}/ai-judgment`;
      console.log('AI判定API呼び出し開始:', {
        url: apiUrl,
        fullUrl: `${window.location.origin}${apiUrl}`,
        recordId: record.id,
        hasToken: !!session.access_token,
        tokenPreview: session.access_token.substring(0, 20) + '...'
      });

      let response;
      try {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
        });
        console.log('fetch成功:', response.status, response.statusText);
      } catch (fetchError) {
        console.error('fetch失敗:', fetchError);
        console.error('fetchエラー詳細:', {
          name: fetchError instanceof Error ? fetchError.name : 'Unknown',
          message: fetchError instanceof Error ? fetchError.message : 'Unknown error',
          stack: fetchError instanceof Error ? fetchError.stack : 'No stack trace'
        });
        const errorMessage = fetchError instanceof Error ? fetchError.message : 'Unknown error';
        throw new Error(`ネットワークエラー: ${errorMessage}`);
      }

      if (!response.ok) {
        let errorMessage = 'AI判定に失敗しました';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (parseError) {
          // JSONパースに失敗した場合はレスポンステキストを取得
          const responseText = await response.text();
          console.error('レスポンスパースエラー:', parseError);
          console.error('レスポンス内容:', responseText);
          errorMessage = `サーバーエラー (${response.status}): ${responseText.substring(0, 200)}...`;
        }
        throw new Error(errorMessage);
      }

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        const responseText = await response.text();
        console.error('成功レスポンスのJSONパースエラー:', parseError);
        console.error('レスポンス内容:', responseText);
        throw new Error(`レスポンスの解析に失敗しました: ${responseText.substring(0, 200)}...`);
      }
      setAiJudgment(result.judgment);
      
      // レコードの状態も更新
      setRecord(prev => ({
        ...prev,
        ai_judgment_result: result.judgment,
        ai_judgment_timestamp: result.judgment.timestamp,
        overall_pass_fail: result.record.overall_pass_fail
      }));

      toast.success('AI判定が完了しました');

    } catch (error: any) {
      console.error('AI判定エラー:', error);
      toast.error(`AI判定中にエラーが発生しました: ${error.message}`);
    } finally {
      setJudging(false);
    }
  };

  // PDF出力処理
  const handleExportPDF = async () => {
    try {
      setExporting(true);
      
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証トークンが必要です');
      }

      const response = await fetch(`/api/inspection-records/${record.id}/export-pdf`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        throw new Error('PDF生成に失敗しました');
      }

      // PDFファイルをダウンロード
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inspection_record_${record.record_title || record.id}_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success('PDFファイルをダウンロードしました');

    } catch (error: any) {
      console.error('PDF出力エラー:', error);
      toast.error(`PDF出力中にエラーが発生しました: ${error.message}`);
    } finally {
      setExporting(false);
    }
  };

  // メール作成処理
  const handleCreateEmail = () => {
    setShowEmailModal(true);
  };



  // ステータス表示（修正版）
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">下書き</Badge>;
      case 'completed':
        return <Badge className="bg-green-600 text-white border border-green-600">完了</Badge>;
      case 'archived':
        return <Badge className="bg-gray-100 text-gray-600 border border-gray-300">アーカイブ</Badge>;
      default:
        return <Badge className="bg-transparent text-gray-600 border border-gray-300">未完了</Badge>;
    }
  };

  // 検査結果表示（修正版）
  const getInspectionResultBadge = (abnormal: boolean | null) => {
    if (abnormal === null) {
      return (
        <Badge className="bg-transparent text-gray-600 border border-gray-300">
          <Clock className="h-3 w-3 mr-1" />
          未完了
        </Badge>
      );
    }
    return abnormal ? (
      <Badge className="bg-red-100 text-red-800 border border-red-200">
        <XCircle className="h-3 w-3 mr-1" />
        異常
      </Badge>
    ) : (
      <Badge className="bg-green-100 text-green-800 border border-green-200">
        <CheckCircle className="h-3 w-3 mr-1" />
        正常
      </Badge>
    );
  };

  // 検査結果の選択肢変更
  const handleInspectionStatusChange = (
    field: 'dimension_result_abnormal' | 'ndt_result_abnormal' | 'appearance_result_abnormal' | 'color_tone_result_abnormal',
    status: 'uninspected' | 'normal' | 'abnormal'
  ) => {
    let abnormalValue: boolean | null;
    switch (status) {
      case 'uninspected':
        abnormalValue = null;
        break;
      case 'normal':
        abnormalValue = false;
        break;
      case 'abnormal':
        abnormalValue = true;
        break;
    }
    
    handleFieldChange(field, abnormalValue);
  };

  // 異常フラグから表示用ステータスに変換
  const getDisplayStatus = (abnormal: boolean | null): 'uninspected' | 'normal' | 'abnormal' => {
    if (abnormal === null) return 'uninspected';
    return abnormal ? 'abnormal' : 'normal';
  };

  return (
    <div className="h-full flex flex-col">
      {/* ヘッダー */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            戻る
          </Button>
          <div>
            <h1 className="text-xl font-bold">{record.record_title}</h1>
            <div className="flex items-center gap-2 mt-1">
              {getStatusBadge(record.status)}
              <span className="text-sm text-muted-foreground">
                更新: {new Date(record.updated_at).toLocaleString('ja-JP')}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline">未保存の変更あり</Badge>
          )}
          <Button
            onClick={handleSave}
            disabled={loading || !hasChanges}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                保存中...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-1" />
                保存
              </>
            )}
          </Button>
          
          {/* AI審査ボタン */}
          <Button
            onClick={handleAIJudgment}
            disabled={judging}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {judging ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                AI審査中...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-1" />
                AI審査
              </>
            )}
          </Button>
          
          {/* PDF出力ボタン - AI審査後に表示 */}
          {aiJudgment?.canExportPDF && (
            <Button
              onClick={handleExportPDF}
              disabled={exporting}
              variant="outline"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  出力中...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4 mr-1" />
                  PDF出力
                </>
              )}
            </Button>
          )}
          
          {/* メール作成ボタン - PDF出力可能時に表示 */}
          {aiJudgment?.canExportPDF && (
            <Button
              onClick={handleCreateEmail}
              variant="outline"
            >
              <Mail className="h-4 w-4 mr-1" />
              メール作成
            </Button>
          )}
        </div>
      </div>

      {/* メインコンテンツ - 左右分割 */}
      <div className="flex-1 flex">
        {/* 左側: 受入検査記録表 */}
        <div className="w-1/2 p-4 border-r overflow-y-auto">
          {/* AI判定結果表示 */}
          {aiJudgment && (
            <AIJudgmentCard 
              judgment={aiJudgment} 
              onDismiss={() => setAiJudgment(null)}
            />
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                受入検査記録表
              </CardTitle>
              <CardDescription>
                基本情報と検査結果の管理
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 基本情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">基本情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="record_title">記録表名</Label>
                    <Input
                      id="record_title"
                      value={record.record_title}
                      onChange={(e) => handleFieldChange('record_title', e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div>
                    <Label htmlFor="status">ステータス</Label>
                    <Select value={record.status} onValueChange={(value) => handleFieldChange('status', value)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">下書き</SelectItem>
                        <SelectItem value="in_progress">進行中</SelectItem>
                        <SelectItem value="completed">完了</SelectItem>
                        <SelectItem value="archived">アーカイブ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="record_description">説明</Label>
                  <Textarea
                    id="record_description"
                    value={record.record_description || ''}
                    onChange={(e) => handleFieldChange('record_description', e.target.value)}
                    placeholder="記録表の説明を入力してください"
                    className="h-20 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="検査日"
                      value={record.inspection_date}
                      onChange={(value) => handleFieldChange('inspection_date', value)}
                      type={fieldClassification.inspection_date === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('inspection_date')}
                      placeholder="YYYY-MM-DD"
                      disabled={fieldClassification.inspection_date === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="検査員"
                      value={record.inspector_name}
                      onChange={(value) => handleFieldChange('inspector_name', value)}
                      type={fieldClassification.inspector_name === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('inspector_name')}
                      placeholder="検査員名を入力"
                      disabled={fieldClassification.inspector_name === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                </div>
              </div>

              {/* 製品情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">製品情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="グレード"
                      value={record.product_grade}
                      onChange={(value) => handleFieldChange('product_grade', value)}
                      type={fieldClassification.product_grade === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('product_grade')}
                      disabled={true}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="数量"
                      value={record.quantity}
                      onChange={(value) => handleFieldChange('quantity', parseInt(value) || null)}
                      type={fieldClassification.quantity === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('quantity')}
                      placeholder="数量を入力"
                      isEditMode={false}
                    />
                  </div>
                </div>

                <div>
                  <DataFieldWithStatus
                    label="容器番号"
                    value={record.container_serial_no}
                    onChange={(value) => handleFieldChange('container_serial_no', value)}
                    type={fieldClassification.container_serial_no === 'comparison' ? 'comparison' : 'transfer'}
                    status={getFieldStatus('container_serial_no')}
                    placeholder="容器番号を入力"
                    isEditMode={false}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="寸法図面番号"
                      value={record.dimension_drawing_no}
                      onChange={(value) => handleFieldChange('dimension_drawing_no', value)}
                      type={fieldClassification.dimension_drawing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('dimension_drawing_no')}
                      disabled={fieldClassification.dimension_drawing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="組立図面番号"
                      value={record.assembly_drawing_no}
                      onChange={(value) => handleFieldChange('assembly_drawing_no', value)}
                      type={fieldClassification.assembly_drawing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('assembly_drawing_no')}
                      disabled={fieldClassification.assembly_drawing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                </div>
              </div>

              {/* ミルシート・材料番号情報 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">ミルシート・材料番号情報</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="シェル製造番号"
                      value={record.shell_manufacturing_no || null}
                      onChange={(value) => handleFieldChange('shell_manufacturing_no', value)}
                      type={fieldClassification.shell_manufacturing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_manufacturing_no')}
                      placeholder="例: MS-001234"
                      disabled={fieldClassification.shell_manufacturing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="シェル材質"
                      value={record.shell_material_spec || null}
                      onChange={(value) => handleFieldChange('shell_material_spec', value)}
                      type={fieldClassification.shell_material_spec === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_material_spec')}
                      disabled={fieldClassification.shell_material_spec === 'comparison'}
                      placeholder="例: A5052TD-H32"
                      isEditMode={false}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="フランジA製造番号"
                      value={record.shell_flange_a_manufacturing_no || null}
                      onChange={(value) => handleFieldChange('shell_flange_a_manufacturing_no', value)}
                      type={fieldClassification.shell_flange_a_manufacturing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_flange_a_manufacturing_no')}
                      placeholder="例: FA-001234"
                      disabled={fieldClassification.shell_flange_a_manufacturing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="フランジA材質"
                      value={record.shell_flange_a_material_spec || null}
                      onChange={(value) => handleFieldChange('shell_flange_a_material_spec', value)}
                      type={fieldClassification.shell_flange_a_material_spec === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_flange_a_material_spec')}
                      disabled={fieldClassification.shell_flange_a_material_spec === 'comparison'}
                      placeholder="例: A5052BE-H112"
                      isEditMode={false}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="フランジB製造番号"
                      value={record.shell_flange_b_manufacturing_no || null}
                      onChange={(value) => handleFieldChange('shell_flange_b_manufacturing_no', value)}
                      type={fieldClassification.shell_flange_b_manufacturing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_flange_b_manufacturing_no')}
                      placeholder="例: FB-001234"
                      disabled={fieldClassification.shell_flange_b_manufacturing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="フランジB材質"
                      value={record.shell_flange_b_material_spec || null}
                      onChange={(value) => handleFieldChange('shell_flange_b_material_spec', value)}
                      type={fieldClassification.shell_flange_b_material_spec === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('shell_flange_b_material_spec')}
                      disabled={fieldClassification.shell_flange_b_material_spec === 'comparison'}
                      placeholder="例: A5052BE-H112"
                      isEditMode={false}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <DataFieldWithStatus
                      label="カバーリング製造番号"
                      value={record.cover_ring_manufacturing_no || null}
                      onChange={(value) => handleFieldChange('cover_ring_manufacturing_no', value)}
                      type={fieldClassification.cover_ring_manufacturing_no === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('cover_ring_manufacturing_no')}
                      placeholder="例: CR-001234"
                      disabled={fieldClassification.cover_ring_manufacturing_no === 'comparison'}
                      isEditMode={false}
                    />
                  </div>
                  <div>
                    <DataFieldWithStatus
                      label="カバーリング材質"
                      value={record.cover_ring_material_spec || null}
                      onChange={(value) => handleFieldChange('cover_ring_material_spec', value)}
                      type={fieldClassification.cover_ring_material_spec === 'comparison' ? 'comparison' : 'transfer'}
                      status={getFieldStatus('cover_ring_material_spec')}
                      disabled={fieldClassification.cover_ring_material_spec === 'comparison'}
                      placeholder="例: A5052TD-H32"
                      isEditMode={false}
                    />
                  </div>
                </div>
              </div>

              {/* 検査結果 */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground">検査結果</h3>
                
                <div className="space-y-3">
                  {/* 寸法検査 */}
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-sm font-medium text-gray-700">寸法検査</div>
                    <div className="flex-1">
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.dimension_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('dimension_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                        className="w-32"
                      />
                    </div>
                    {cachedOCRData?.measurements && cachedOCRData.measurements.length > 0 && (
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => setShowDimensionDetail(true)}
                        className="h-9"
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        寸法詳細
                      </Button>
                    )}
                  </div>
                  
                  {/* 非破壊検査 */}
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-sm font-medium text-gray-700">非破壊検査</div>
                    <div className="flex-1">
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.ndt_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('ndt_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                        className="w-32"
                    />
                    </div>
                  </div>
                  
                  {/* 外観検査 */}
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-sm font-medium text-gray-700">外観検査</div>
                    <div className="flex-1">
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.appearance_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('appearance_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                        className="w-32"
                    />
                    </div>
                  </div>
                  
                  {/* 色調検査 */}
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-sm font-medium text-gray-700">色調検査</div>
                    <div className="flex-1">
                    <InspectionStatusSelect
                      value={getDisplayStatus(record.color_tone_result_abnormal)}
                      onValueChange={(status) => handleInspectionStatusChange('color_tone_result_abnormal', status)}
                      disabled={record.ocr_status !== 'completed'}
                        className="w-32"
                    />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 受入規格標準書詳細 */}
          {record.product_grade && (
            <AcceptanceStandardAccordion 
              productGrade={record.product_grade}
              className="mt-4"
            />
          )}
        </div>

        {/* 右側: OCR転記機能 */}
        <div className="w-1/2 p-4 overflow-y-auto">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Scan className="h-5 w-5" />
                OCR転記機能
              </CardTitle>
              <CardDescription>
                検査成績表からのデータ抽出・転記
              </CardDescription>
            </CardHeader>
            <CardContent className="h-full p-0">
              <OCRTransferPanel
                recordId={record.id}
                onDataTransfer={handleOCRDataTransfer}
              />
            </CardContent>
          </Card>
        </div>
      </div>
      
      {/* 寸法データ詳細モーダル */}
      <DimensionDetailModal
        isOpen={showDimensionDetail}
        onClose={() => setShowDimensionDetail(false)}
        measurements={cachedOCRData?.measurements || []}
        fileName="OCR抽出データ"
      />

      {/* メールドラフト作成モーダル */}
      <EmailDraftModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        recordId={record.id}
        recordInfo={{
          record_no: record.record_title || record.id,
          product_name: record.product_name || '未設定',
          judgment_status: aiJudgment?.status || 'incomplete'
        }}
      />
    </div>
  );
}
