/**
 * マスタデータ参照サービス
 * ハードコーディングを排除し、データベースからテンプレートデータを取得
 */

/**
 * Supabaseクライアントの取得（クライアントサイド対応）
 */
async function getSupabaseClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const { supabase } = await import('@/lib/supabase/client');
  return supabase;
}

// 公差テンプレート
export interface ToleranceTemplate {
  key: string;
  value: {
    plus: number;
    minus: number;
  };
  description: string;
}

// 測定法テンプレート
export interface MeasurementMethodTemplate {
  key: string;
  value: string;
  description: string;
}

// 検査頻度テンプレート
export interface FrequencyTemplate {
  key: string;
  value: string;
  description: string;
}

/**
 * 公差テンプレートの取得
 */
export async function getToleranceTemplates(): Promise<ToleranceTemplate[]> {
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('master_data')
      .select('key, value, description')
      .eq('category', 'dimension_tolerance_templates')
      .order('key');

    if (error) {
      console.error('公差テンプレート取得エラー:', error);
      return [];
    }

    return (data || []).map(item => ({
      key: item.key,
      value: typeof item.value === 'string' ? JSON.parse(item.value) : item.value,
      description: item.description || ''
    }));

  } catch (error) {
    console.error('公差テンプレート取得エラー:', error);
    return [];
  }
}

/**
 * 測定法テンプレートの取得
 */
export async function getMeasurementMethodTemplates(): Promise<MeasurementMethodTemplate[]> {
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('master_data')
      .select('key, value, description')
      .eq('category', 'measurement_method_templates')
      .order('key');

    if (error) {
      console.error('測定法テンプレート取得エラー:', error);
      return [];
    }

    return (data || []).map(item => ({
      key: item.key,
      value: item.value,
      description: item.description || ''
    }));

  } catch (error) {
    console.error('測定法テンプレート取得エラー:', error);
    return [];
  }
}

/**
 * 検査頻度テンプレートの取得
 */
export async function getFrequencyTemplates(): Promise<FrequencyTemplate[]> {
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('master_data')
      .select('key, value, description')
      .eq('category', 'dimension_frequency_templates')
      .order('key');

    if (error) {
      console.error('検査頻度テンプレート取得エラー:', error);
      return [];
    }

    return (data || []).map(item => ({
      key: item.key,
      value: item.value,
      description: item.description || ''
    }));

  } catch (error) {
    console.error('検査頻度テンプレート取得エラー:', error);
    return [];
  }
}

/**
 * 全テンプレートの一括取得
 */
export async function getAllTemplates(): Promise<{
  tolerances: ToleranceTemplate[];
  methods: MeasurementMethodTemplate[];
  frequencies: FrequencyTemplate[];
}> {
  const [tolerances, methods, frequencies] = await Promise.all([
    getToleranceTemplates(),
    getMeasurementMethodTemplates(),
    getFrequencyTemplates()
  ]);

  return {
    tolerances,
    methods,
    frequencies
  };
}

/**
 * 特定の公差テンプレートを取得
 */
export async function getToleranceTemplate(key: string): Promise<ToleranceTemplate | null> {
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('master_data')
      .select('key, value, description')
      .eq('category', 'dimension_tolerance_templates')
      .eq('key', key)
      .single();

    if (error || !data) {
      return null;
    }

    return {
      key: data.key,
      value: typeof data.value === 'string' ? JSON.parse(data.value) : data.value,
      description: data.description || ''
    };

  } catch (error) {
    console.error('公差テンプレート取得エラー:', error);
    return null;
  }
}

/**
 * デフォルト寸法設定の生成（データベースベース）
 */
export async function generateDefaultDimensionSettings(): Promise<any> {
  const templates = await getAllTemplates();
  
  const defaultSettings: any = {};
  
  // A～J寸法のデフォルト設定
  const dimensions = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  
  for (const dim of dimensions) {
    defaultSettings[`dimension_${dim}_method`] = '';
    defaultSettings[`dimension_${dim}_tolerance`] = null;
    defaultSettings[`dimension_${dim}_range`] = null;
    defaultSettings[`dimension_${dim}_frequency`] = '';
  }
  
  return defaultSettings;
}
