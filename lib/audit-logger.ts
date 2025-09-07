import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';

interface AuditLogData {
  user_id: string;
  action: string;
  table_name: string;
  record_id: string;
  old_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
  ip_address?: string;
  user_agent?: string;
}

export async function recordAuditLog(
  supabase: SupabaseClient<Database>,
  logData: AuditLogData
): Promise<void> {
  try {
    const { error } = await supabase
      .from('audit_logs')
      .insert({
        user_id: logData.user_id,
        action: logData.action,
        table_name: logData.table_name,
        record_id: logData.record_id,
        old_values: logData.old_values || {},
        new_values: logData.new_values || {},
        ip_address: logData.ip_address || '',
        user_agent: logData.user_agent || '',
        created_at: new Date().toISOString(),
      } as any);

    if (error) {
      console.error('Audit log recording failed:', error);
      // 監査ログの記録失敗は処理を停止しない
    }
  } catch (error) {
    console.error('Audit log recording error:', error);
    // 監査ログの記録失敗は処理を停止しない
  }
}

