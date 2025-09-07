import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';

// フォント登録（日本語対応）- エラー時はデフォルトフォントを使用
try {
  Font.register({
    family: 'NotoSansJP',
    src: 'https://fonts.gstatic.com/s/notosansjp/v52/nwpBtK2oNhxV0q2bfuXbMqEqSwdVZVBG.ttf'
  });
} catch (fontError) {
  console.warn('日本語フォントの読み込みに失敗しました:', fontError);
}

// スタイル定義
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30,
    fontFamily: 'Helvetica', // デフォルトフォントに変更
    fontSize: 10,
  },
  header: {
    marginBottom: 20,
    textAlign: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 12,
    marginBottom: 5,
  },
  section: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
    backgroundColor: '#f0f0f0',
    padding: 5,
  },
  table: {
    display: 'flex',
    width: '100%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#000000',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#000000',
    borderBottomStyle: 'solid',
  },
  tableCell: {
    flex: 1,
    padding: 5,
    borderRightWidth: 1,
    borderRightColor: '#000000',
    borderRightStyle: 'solid',
  },
  tableCellHeader: {
    backgroundColor: '#e0e0e0',
    fontWeight: 'bold',
  },
  tableCellLast: {
    borderRightWidth: 0,
  },
  judgmentPass: {
    backgroundColor: '#e8f5e8',
    color: '#2d5a2d',
    padding: 3,
    textAlign: 'center',
    fontWeight: 'bold',
  },
  judgmentFail: {
    backgroundColor: '#ffe8e8',
    color: '#8b0000',
    padding: 3,
    textAlign: 'center',
    fontWeight: 'bold',
  },
  statusNormal: {
    color: '#2d5a2d',
  },
  statusAbnormal: {
    color: '#8b0000',
  },
  statusUninspected: {
    color: '#666666',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 30,
    right: 30,
    textAlign: 'center',
    fontSize: 8,
    color: '#666666',
  },
});

interface PDFData {
  recordNo: string;
  generatedDate: string;
  judgmentResult: 'pass' | 'fail' | 'incomplete';
  basicInfo: {
    receiptDate: string;
    productName: string;
    standardGrade: string;
    inspectedGrade: string;
    quantity: number;
    inspectorName: string;
    inspectionDate: string;
    containerSerialNo: string;
    dimensionDrawingNo: string;
    assemblyDrawingNo: string;
  };
  inspectionResults: {
    dimension: { status: string; abnormal: boolean | null };
    ndt: { status: string; abnormal: boolean | null };
    appearance: { status: string; abnormal: boolean | null };
    colorTone: { status: string; abnormal: boolean | null };
  };
  partsInfo: {
    shell: { manufacturingNo: string; materialSpec: string; consistency: boolean | null };
    shellFlangeA: { manufacturingNo: string; materialSpec: string; consistency: boolean | null };
    shellFlangeB: { manufacturingNo: string; materialSpec: string; consistency: boolean | null };
    coverRing: { manufacturingNo: string; materialSpec: string; consistency: boolean | null };
  };
  aiJudgment: any;
  approval: {
    status: string;
    approvedBy: string;
    approvedAt: string;
    rejectionReason: string;
  };
  attachedFiles: {
    inspectionReport: string;
    millSheet: string;
    materialReport: string;
  };
}

interface InspectionReportPDFProps {
  data: PDFData;
}

// ステータス表示用のヘルパー関数
const getStatusText = (status: string) => {
  switch (status) {
    case 'normal': return '正常';
    case 'abnormal': return '異常';
    case 'uninspected': return '未検査';
    default: return '未設定';
  }
};

const getStatusStyle = (status: string) => {
  switch (status) {
    case 'normal': return styles.statusNormal;
    case 'abnormal': return styles.statusAbnormal;
    case 'uninspected': return styles.statusUninspected;
    default: return {};
  }
};

const getJudgmentText = (result: string) => {
  switch (result) {
    case 'pass': return '合格';
    case 'fail': return '不合格';
    case 'incomplete': return '要修正';
    default: return '未判定';
  }
};

const getConsistencyText = (consistency: boolean | null) => {
  if (consistency === null) return '未確認';
  return consistency ? '一致' : '不一致';
};

export const InspectionReportPDF: React.FC<InspectionReportPDFProps> = ({ data }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      {/* ヘッダー */}
      <View style={styles.header}>
        <Text style={styles.title}>受入検査記録表</Text>
        <Text style={styles.subtitle}>記録番号: {data.recordNo}</Text>
        <Text style={styles.subtitle}>出力日: {data.generatedDate}</Text>
        <View style={data.judgmentResult === 'pass' ? styles.judgmentPass : styles.judgmentFail}>
          <Text>AI判定結果: {getJudgmentText(data.judgmentResult)}</Text>
        </View>
      </View>

      {/* 基本情報セクション */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>基本情報</Text>
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>受入日</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.basicInfo.receiptDate}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>品名</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.basicInfo.productName}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>規格グレード</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>検査グレード</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>{data.basicInfo.standardGrade}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.basicInfo.inspectedGrade}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>数量</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>容器シリアル番号</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>{data.basicInfo.quantity}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.basicInfo.containerSerialNo}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>検査日</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>検査員</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>{data.basicInfo.inspectionDate}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.basicInfo.inspectorName}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 検査結果セクション */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>検査結果</Text>
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>検査項目</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader, styles.tableCellLast]}>
              <Text>結果</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>寸法検査</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text style={getStatusStyle(data.inspectionResults.dimension.status)}>
                {getStatusText(data.inspectionResults.dimension.status)}
              </Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>非破壊検査</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text style={getStatusStyle(data.inspectionResults.ndt.status)}>
                {getStatusText(data.inspectionResults.ndt.status)}
              </Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>外観検査</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text style={getStatusStyle(data.inspectionResults.appearance.status)}>
                {getStatusText(data.inspectionResults.appearance.status)}
              </Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>色調検査</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text style={getStatusStyle(data.inspectionResults.colorTone.status)}>
                {getStatusText(data.inspectionResults.colorTone.status)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* 部品情報セクション */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>部品情報</Text>
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>部品名</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>製造番号</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>材質仕様</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellHeader, styles.tableCellLast]}>
              <Text>照合結果</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>シェル</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shell.manufacturingNo}</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shell.materialSpec}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{getConsistencyText(data.partsInfo.shell.consistency)}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>シェルフランジA</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shellFlangeA.manufacturingNo}</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shellFlangeA.materialSpec}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{getConsistencyText(data.partsInfo.shellFlangeA.consistency)}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>シェルフランジB</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shellFlangeB.manufacturingNo}</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.shellFlangeB.materialSpec}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{getConsistencyText(data.partsInfo.shellFlangeB.consistency)}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCell}>
              <Text>カバーリング</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.coverRing.manufacturingNo}</Text>
            </View>
            <View style={styles.tableCell}>
              <Text>{data.partsInfo.coverRing.materialSpec}</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{getConsistencyText(data.partsInfo.coverRing.consistency)}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* AI判定詳細 */}
      {data.aiJudgment && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI判定詳細</Text>
          <View style={styles.table}>
            <View style={styles.tableRow}>
              <View style={[styles.tableCell, styles.tableCellHeader]}>
                <Text>判定時刻</Text>
              </View>
              <View style={[styles.tableCell, styles.tableCellLast]}>
                <Text>{new Date(data.aiJudgment.timestamp).toLocaleString('ja-JP')}</Text>
              </View>
            </View>
            <View style={styles.tableRow}>
              <View style={[styles.tableCell, styles.tableCellHeader]}>
                <Text>判定メッセージ</Text>
              </View>
              <View style={[styles.tableCell, styles.tableCellLast]}>
                <Text>{data.aiJudgment.message}</Text>
              </View>
            </View>
            {data.aiJudgment.abnormalFields && data.aiJudgment.abnormalFields.length > 0 && (
              <View style={styles.tableRow}>
                <View style={[styles.tableCell, styles.tableCellHeader]}>
                  <Text>異常項目</Text>
                </View>
                <View style={[styles.tableCell, styles.tableCellLast]}>
                  <Text style={styles.statusAbnormal}>
                    {data.aiJudgment.abnormalFields.join(', ')}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      )}

      {/* 添付ファイル情報 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>添付ファイル</Text>
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>検査成績表</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.attachedFiles.inspectionReport || '未添付'}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>ミルシート</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.attachedFiles.millSheet || '未添付'}</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.tableCellHeader]}>
              <Text>材料検査成績表</Text>
            </View>
            <View style={[styles.tableCell, styles.tableCellLast]}>
              <Text>{data.attachedFiles.materialReport || '未添付'}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* フッター */}
      <Text style={styles.footer}>
        このPDFは受入検査記録システムにより自動生成されました - {data.generatedDate}
      </Text>
    </Page>
  </Document>
);
