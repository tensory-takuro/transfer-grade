"use client";

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { MasterDataDashboard } from '@/components/inspection/master-data-dashboard';
import { AcceptanceRecordDetail } from '@/components/inspection/acceptance-record-detail';
import { MasterDataEditor } from '@/components/inspection/master-data-editor';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { useState } from 'react';

interface AcceptanceRecord {
  id: string;
  record_title: string;
  record_description: string | null;
  product_grade: string | null;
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
}

interface AcceptanceStandard {
  id: string;
  product_grade: string;
  standard_dimension_drawing: string | null;
  standard_assembly_drawing: string | null;
  shell_part_name: string | null;
  shell_standard_material: string | null;
  shell_flange_part_name: string | null;
  shell_flange_standard_material: string | null;
  cover_ring_part_name: string | null;
  cover_ring_standard_material: string | null;
  dimension_a_method: string | null;
  dimension_a_tolerance: any;
  dimension_a_range: any;
  dimension_a_frequency: string | null;
  dimension_b_method: string | null;
  dimension_b_tolerance: any;
  dimension_b_range: any;
  dimension_b_frequency: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [currentView, setCurrentView] = useState<'dashboard' | 'admin' | 'record-detail' | 'master-edit'>('dashboard');
  const [selectedRecord, setSelectedRecord] = useState<AcceptanceRecord | null>(null);
  const [selectedMaster, setSelectedMaster] = useState<AcceptanceStandard | null>(null);

  // マスタデータから検査記録開始
  const handleStartInspection = async (masterData: AcceptanceStandard) => {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('認証が必要です');
      }

      // マスタデータを基に新しい受入検査記録表を作成
      const { data, error } = await supabase
        .from('acceptance_inspection_records')
        .insert({
          record_title: `${masterData.product_grade} 受入検査記録 #${Date.now()}`,
          record_description: `${masterData.product_grade}の受入検査記録表`,
          product_grade: masterData.product_grade,
          dimension_drawing_no: masterData.standard_dimension_drawing,
          assembly_drawing_no: masterData.standard_assembly_drawing,
          // マスタデータから材質情報を初期設定
          shell_material_spec: masterData.shell_standard_material,
          shell_flange_a_material_spec: masterData.shell_flange_standard_material,
          shell_flange_b_material_spec: masterData.shell_flange_standard_material,
          cover_ring_material_spec: masterData.cover_ring_standard_material,
          // デフォルト値
          shell_material_consistency: false,
          shell_flange_a_material_consistency: false,
          shell_flange_b_material_consistency: false,
          cover_ring_material_consistency: false,
          dimension_result_abnormal: false,
          ndt_result_abnormal: false,
          appearance_result_abnormal: false,
          color_tone_result_abnormal: false,
          status: 'draft',
          ocr_status: 'pending',
          approval_status: 'pending',
          inspection_date: new Date().toISOString().split('T')[0],
        })
        .select()
        .single();

      if (error) {
        throw new Error('検査記録の作成に失敗しました');
      }

      // 作成した記録表を選択して詳細画面に移動
      setSelectedRecord(data as AcceptanceRecord);
      setCurrentView('record-detail');

    } catch (error: any) {
      console.error('Inspection start error:', error);
      alert(`検査記録作成エラー: ${error.message}`);
    }
  };

  // マスタデータ編集
  const handleEditMaster = (masterData: AcceptanceStandard) => {
    setSelectedMaster(masterData);
    setCurrentView('master-edit');
  };

  // 新規マスタデータ作成
  const handleNewMaster = () => {
    setSelectedMaster(null);
    setCurrentView('master-edit');
  };

  // 記録表更新時のコールバック
  const handleRecordUpdate = (updatedRecord: AcceptanceRecord) => {
    setSelectedRecord(updatedRecord);
  };

  // マスタデータ保存時のコールバック
  const handleMasterSave = (updatedMaster: AcceptanceStandard) => {
    setCurrentView('dashboard');
    setSelectedMaster(null);
  };

  // 管理画面
  if (currentView === 'admin') {
    return (
      <div className="h-screen flex flex-col">
        <header className="border-b bg-white px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">システム管理</h1>
            <p className="text-sm text-muted-foreground">システム設定とデータ管理</p>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setCurrentView('dashboard')}
            >
              ダッシュボードに戻る
            </Button>
            <Button variant="outline" onClick={signOut} size="sm">
              ログアウト
            </Button>
          </div>
        </header>
        <div className="flex-1">
          <AdminDashboard onBack={() => setCurrentView('dashboard')} />
        </div>
      </div>
    );
  }

  // マスタデータ編集画面
  if (currentView === 'master-edit') {
    return (
      <div className="h-screen flex flex-col">
        <header className="border-b bg-white px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">
              {selectedMaster ? 'マスタデータ編集' : '新規マスタデータ作成'}
            </h1>
            <p className="text-sm text-muted-foreground">受入規格標準書の管理</p>
          </div>
          <Button variant="outline" onClick={signOut} size="sm">
            ログアウト
          </Button>
        </header>
        <div className="flex-1 p-4 overflow-y-auto">
          <MasterDataEditor
            masterData={selectedMaster}
            onSave={handleMasterSave}
            onCancel={() => {
              setCurrentView('dashboard');
              setSelectedMaster(null);
            }}
            isNew={!selectedMaster}
          />
        </div>
      </div>
    );
  }

  // 受入検査記録表詳細画面
  if (currentView === 'record-detail' && selectedRecord) {
    return (
      <div className="h-screen flex flex-col">
        <AcceptanceRecordDetail
          record={selectedRecord}
          onBack={() => {
            setCurrentView('dashboard');
            setSelectedRecord(null);
          }}
          onRecordUpdate={handleRecordUpdate}
        />
      </div>
    );
  }

  // メインダッシュボード（受入検査記録表一覧）
  return (
    <div className="h-screen flex flex-col">
      {/* ヘッダー */}
      <header className="border-b bg-white px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">受入検査自動化システム</h1>
          <p className="text-sm text-muted-foreground">
            ようこそ、{user?.email}さん
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={() => setCurrentView('admin')}
            variant="outline" 
            size="sm"
          >
            管理画面
          </Button>
          <Button variant="outline" onClick={signOut} size="sm">
            ログアウト
          </Button>
        </div>
      </header>

      {/* メインコンテンツ */}
      <div className="flex-1 p-4 overflow-hidden">
        <MasterDataDashboard
          onStartInspection={handleStartInspection}
          onEditMaster={handleEditMaster}
          onNewMaster={handleNewMaster}
        />
      </div>
    </div>
  );
}


