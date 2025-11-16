"use client";

import { useAuth } from '@/components/auth/auth-provider';
import { MasterDataDashboard } from '@/components/inspection/master-data-dashboard';
import { AcceptanceRecordDetail } from '@/components/inspection/acceptance-record-detail';
import { MasterDataEditor } from '@/components/inspection/master-data-editor';
import { SidebarNavigation } from '../layout/sidebar-navigation';
import { AcceptanceRecordDashboard } from '../inspection/acceptance-record-dashboard';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { ManagementDashboard } from '../management/management-dashboard';
import { IssueList } from '@/components/issues/issue-list';
import { AcceptanceInspectionRecord } from '@/lib/types/database';
import { useState } from 'react';

// 共通の型定義を使用
type AcceptanceRecord = AcceptanceInspectionRecord;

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
  const [currentView, setCurrentView] = useState<'inspection' | 'records' | 'issues' | 'management' | 'record-detail' | 'master-edit'>('inspection');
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
          dimension_result_abnormal: null,  // 未検査
          ndt_result_abnormal: null,        // 未検査
          appearance_result_abnormal: null, // 未検査
          color_tone_result_abnormal: null, // 未検査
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
      setSelectedRecord(data as any);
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

  // 記録選択ハンドラー
  const handleSelectRecord = (record: AcceptanceRecord) => {
    setSelectedRecord(record);
    setCurrentView('record-detail');
  };

  // 新規記録作成ハンドラー
  const handleNewRecord = () => {
    setCurrentView('inspection'); // 検査記録画面に移動
  };

  // ナビゲーション変更ハンドラー
  const handleViewChange = (view: string) => {
    setCurrentView(view as any);
    setSelectedRecord(null);
    setSelectedMaster(null);
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">認証が必要です</h1>
          <p className="text-gray-600">ログインしてください</p>
        </div>
      </div>
    );
  }

  // 受入検査記録表詳細画面
  if (currentView === 'record-detail' && selectedRecord) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <SidebarNavigation
          currentView="records"
          onViewChange={handleViewChange}
          onLogout={signOut}
          userName={user.email}
        />
        <div className="flex-1 p-6">
          <AcceptanceRecordDetail
            record={selectedRecord as any}
            onBack={() => setCurrentView('records')}
            onRecordUpdate={(updatedRecord) => {
              setSelectedRecord(updatedRecord as any);
            }}
          />
        </div>
      </div>
    );
  }

  // マスタデータ編集画面
  if (currentView === 'master-edit') {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <SidebarNavigation
          currentView="inspection"
          onViewChange={handleViewChange}
          onLogout={signOut}
          userName={user.email}
        />
        <div className="flex-1 p-6">
          <MasterDataEditor
            masterData={selectedMaster}
            onSave={(updatedMaster) => {
              console.log('マスタデータ保存完了:', updatedMaster);
              setCurrentView('inspection');
              setSelectedMaster(null);
            }}
            onCancel={() => {
              setCurrentView('inspection');
              setSelectedMaster(null);
            }}
            isNew={!selectedMaster}
          />
        </div>
      </div>
    );
  }

  // メインレイアウト（サイドバー付き）
  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* 左サイドバーナビゲーション */}
      <SidebarNavigation
        currentView={currentView}
        onViewChange={handleViewChange}
        onLogout={signOut}
        userName={user.email}
      />
      
      {/* メインコンテンツエリア */}
      <div className="flex-1 p-6">
        {currentView === 'inspection' && (
          <MasterDataDashboard
            onStartInspection={(masterData) => handleStartInspection(masterData as any)}
            onEditMaster={(masterData) => handleEditMaster(masterData as any)}
            onNewMaster={handleNewMaster}
          />
        )}
        
        {currentView === 'records' && (
          <AcceptanceRecordDashboard
            onSelectRecord={(record) => handleSelectRecord(record as any)}
            onNewRecord={handleNewRecord}
          />
        )}
        
        {currentView === 'issues' && (
          <IssueList />
        )}
        
        {currentView === 'management' && (
          <ManagementDashboard onBack={() => setCurrentView('inspection')} />
        )}
      </div>
    </div>
  );
}
