"use client";

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  X, 
  Ruler,
  CheckCircle,
  AlertTriangle,
  Eye
} from 'lucide-react';

interface DimensionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  measurements: Array<{
    container_no: string;
    A?: number;
    B?: number;
    C?: number;
    D?: number;
    E?: number;
    F?: number;
    G?: number;
    H?: number;
    I?: number;
    J?: number;
  }>;
  fileName?: string;
}

export function DimensionDetailModal({ 
  isOpen, 
  onClose, 
  measurements, 
  fileName 
}: DimensionDetailModalProps) {
  
  const dimensionKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  
  // 統計情報の計算
  const calculateStats = () => {
    let totalMeasurements = 0;
    let filledMeasurements = 0;
    
    measurements.forEach(measurement => {
      dimensionKeys.forEach(key => {
        totalMeasurements++;
        if (measurement[key as keyof typeof measurement] !== null && 
            measurement[key as keyof typeof measurement] !== undefined) {
          filledMeasurements++;
        }
      });
    });
    
    const fillRate = totalMeasurements > 0 ? (filledMeasurements / totalMeasurements) * 100 : 0;
    
    return {
      totalContainers: measurements.length,
      totalMeasurements,
      filledMeasurements,
      missingMeasurements: totalMeasurements - filledMeasurements,
      fillRate: Math.round(fillRate)
    };
  };
  
  const stats = calculateStats();
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-hidden" style={{ width: '1500px', maxWidth: '95vw' }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ruler className="h-5 w-5" />
            寸法測定データ詳細（閲覧専用）
          </DialogTitle>
          <DialogDescription>
            {fileName && `ファイル: ${fileName}`}
          </DialogDescription>
        </DialogHeader>
        
        {/* 統計情報 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">容器数</div>
              <div className="text-lg font-bold text-gray-700">{stats.totalContainers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">測定データ</div>
              <div className="text-lg font-bold text-gray-700">{stats.filledMeasurements}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">欠損データ</div>
              <div className="text-lg font-bold text-gray-700">{stats.missingMeasurements}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-sm text-gray-600">データ充足率</div>
              <div className="text-lg font-bold text-gray-700">{stats.fillRate}%</div>
            </CardContent>
          </Card>
        </div>
        
        {/* 測定データテーブル */}
        <div className="flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">寸法測定結果</CardTitle>
              <CardDescription>
                各容器の測定データ（頻度1/5の測定箇所では欠損データは正常です）
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-2 text-left font-medium">容器番号</th>
                      {dimensionKeys.map((key) => (
                        <th key={key} className="p-2 text-center font-medium min-w-16">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {measurements.map((measurement, index) => (
                      <tr key={index} className="border-t hover:bg-gray-50">
                        <td className="p-2 font-medium">{measurement.container_no}</td>
                        {dimensionKeys.map((key) => {
                          const value = measurement[key as keyof typeof measurement];
                          return (
                            <td key={key} className="p-2 text-center">
                              {value !== null && value !== undefined ? (
                                <Badge variant="outline" className="bg-green-50 text-green-700">
                                  {value}
                                </Badge>
                              ) : (
                                <span className="text-gray-400 text-xs">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {measurements.length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <Ruler className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>寸法測定データがありません</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        
        {/* フッター */}
        <div className="flex justify-between items-center pt-4 border-t">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Eye className="h-4 w-4" />
            <span>欠損データは頻度1/5の測定箇所で正常です</span>
          </div>
          <Button onClick={onClose}>
            閉じる
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
