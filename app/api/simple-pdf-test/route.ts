import React from 'react';
import { NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { Document, Page, Text, StyleSheet } from '@react-pdf/renderer';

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
      React.createElement(Text, { style: styles.title }, "シンプルPDFテスト"),
      React.createElement(Text, {}, "このPDFが生成されれば、基本的なPDF機能は動作しています。"),
      React.createElement(Text, {}, `生成時刻: ${new Date().toLocaleString('ja-JP')}`)
    )
  );
};

export async function GET() {
  try {
    console.log('シンプルPDFテスト開始...');
    
    const testPDF = createTestPDF();
    const pdfBuffer = await renderToBuffer(testPDF);
    
    console.log('シンプルPDFテスト成功:', pdfBuffer.length, 'bytes');

    return new Response(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="simple_test.pdf"',
      },
    });
  } catch (error) {
    console.error('シンプルPDFテストエラー:', error);
    return NextResponse.json(
      { error: 'シンプルPDF生成に失敗しました', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
