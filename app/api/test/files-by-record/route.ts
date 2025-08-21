import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get('recordId');
    
    if (!recordId) {
      return NextResponse.json({ error: 'recordId is required' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient<Database>(supabaseUrl, supabaseKey);

    console.log('Testing file fetch for recordId:', recordId);

    // recordIdに関連するファイルを取得
    const { data: files, error } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('related_record_id', recordId)
      .eq('file_type', 'inspection_report')
      .order('created_at', { ascending: false });

    console.log('Query result:', { files, error, count: files?.length });

    if (error) {
      console.error('Database query error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 各ファイルの詳細情報
    const fileDetails = files?.map(file => ({
      id: file.id,
      filename: file.filename,
      storage_path: file.storage_path,
      file_type: file.file_type,
      ocr_processing_status: file.ocr_processing_status,
      related_record_id: file.related_record_id,
      created_at: file.created_at,
      hasId: !!file.id,
      idType: typeof file.id
    })) || [];

    return NextResponse.json({
      recordId,
      filesCount: files?.length || 0,
      files: fileDetails,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Test API error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
