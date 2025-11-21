import { IssueList } from '@/components/issues/issue-list';
import { createClient } from '@/lib/supabase/client';
import { IssuesResponse, Issue } from '@/lib/types/issues';
import { redirect } from 'next/navigation';

export default async function IssuesPage() {
  const supabase = createClient();
  
  // 認証確認
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    redirect('/');
  }
  // 初期データを取得（サーバーサイド）
  const fetchInitialIssues = async (): Promise<IssuesResponse> => {
    try {
      const supabase = createClient();
      
      const { data: issues, error, count } = await supabase
        .from('issues')
        .select(`
          *,
          created_by_profile:user_profiles!issues_created_by_fkey(display_name, email),
          assigned_to_profile:user_profiles!issues_assigned_to_fkey(display_name, email),
          inspection_record:acceptance_inspection_records(record_title, status),
          comments_count:issue_comments(count)
        `, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(0, 19); // 最初の20件

      if (error) {
        console.error('Error fetching initial issues:', error);
        return {
          issues: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
          },
        };
      }

      return {
        issues: (issues as unknown as Issue[]) || [],
        pagination: {
          page: 1,
          limit: 20,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / 20),
        },
      };
    } catch (error) {
      console.error('Unexpected error fetching initial issues:', error);
      return {
        issues: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
        },
      };
    }
  };

  const { issues, pagination } = await fetchInitialIssues();

  return (
    <div className="container mx-auto px-4 py-8">
      <IssueList 
        initialIssues={issues} 
        initialPagination={pagination}
      />
    </div>
  );
}

export const metadata = {
  title: 'Issue管理 | 品質管理システム',
  description: '検査過程で発生した問題や課題を管理します',
};
