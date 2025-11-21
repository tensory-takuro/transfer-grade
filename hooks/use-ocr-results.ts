"use client";

import { useState, useEffect } from 'react';
import { type OCRProcessingResult } from '@/lib/types/ocr';

export function useOCRResults() {
  const [results, setResults] = useState<OCRProcessingResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // OCR結果を取得
  const fetchResults = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/ocr/results');
      if (!response.ok) {
        throw new Error('OCR結果の取得に失敗しました');
      }
      
      const data = await response.json();
      console.log('=== OCR結果取得成功 ===');
      console.log('取得件数:', data.count);
      console.log('結果:', data.results);
      
      setResults(data.results || []);
    } catch (err) {
      console.error('OCR結果取得エラー:', err);
      setError(err instanceof Error ? err.message : '不明なエラー');
    } finally {
      setLoading(false);
    }
  };

  // 初回読み込み
  useEffect(() => {
    fetchResults();
  }, []);

  // 結果を更新
  const updateResult = (fileId: string, updatedData: any) => {
    setResults(prev => prev.map(result => 
      result.file_id === fileId 
        ? { ...result, structured_data: updatedData }
        : result
    ));
  };

  // 結果を追加
  const addResult = (newResult: OCRProcessingResult) => {
    setResults(prev => [newResult, ...prev]);
  };

  return {
    results,
    loading,
    error,
    fetchResults,
    updateResult,
    addResult,
  };
}





















