import React from 'react';
import { NextRequest, NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { Document, Page, Text, StyleSheet } from '@react-pdf/renderer';

// 最小限のテスト用PDFコンポーネント
const createTestPDF = () => {
  const styles = StyleSheet.create({
    page: {
      flexDirection: 'column',
      backgroundColor: '#FFFFFF',
      padding: 30,
      fontSize: 12,
    },
    title: {
      fontSize: 18,
      marginBottom: 20,
      textAlign: 'center',
    },
  });

  return React.createElement(Document, {},
    React.createElement(Page, { size: "A4", style: styles.page },
      React.createElement(Text, { style: styles.title }, "PDF生成テスト"),
      React.createElement(Text, {}, "このPDFが正常に生成されれば、@react-pdf/rendererは動作しています。"),
      React.createElement(Text, {}, `日時: ${new Date().toLocaleString('ja-JP')}`)
    )
  );
};

export async function GET() {
  try {
    console.log('テストPDF生成開始...');
    
    const testPDF = createTestPDF();
    const pdfBuffer = await renderToBuffer(testPDF);
    console.log('テストPDF生成成功:', pdfBuffer.length, 'bytes');

    return new Response(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="test.pdf"',
        'Content-Length': pdfBuffer.length.toString(),
      },
    });

  } catch (error) {
    console.error('テストPDF生成エラー:', error);
    return NextResponse.json(
      { 
        error: 'テストPDF生成に失敗しました',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
