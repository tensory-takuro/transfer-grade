import { IssueDetail } from '@/components/issues/issue-detail';
import { createClient } from '@/lib/supabase/client';
import { notFound, redirect } from 'next/navigation';
import { Issue } from '@/lib/types/issues';

interface IssuePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function IssuePage({ params }: IssuePageProps) {
  const resolvedParams = await params;
  const supabase = createClient();
  
  // 認証確認
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    redirect('/');
  }

  // Issue詳細取得
  const { data: issue, error } = await supabase
    .from('issues')
    .select(`
      *,
      created_by_profile:user_profiles!issues_created_by_fkey(display_name, email),
      assigned_to_profile:user_profiles!issues_assigned_to_fkey(display_name, email),
      inspection_record:acceptance_inspection_records(record_title, status, inspection_date),
      comments:issue_comments(
        *,
        user_profile:user_profiles(display_name, email)
      ),
      attachments:issue_attachments(*)
    `)
    .eq('id', resolvedParams.id)
    .single();

  if (error || !issue) {
    notFound();
  }

  // ユーザーの権限確認
  const { data: userProfile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('user_id', user.id)
    .single();

  const canEdit = issue.created_by === user.id || 
                  issue.assigned_to === user.id || 
                  ['admin', 'inspector'].includes(userProfile?.role || '');
  
  const canDelete = ['admin', 'inspector'].includes(userProfile?.role || '');

  return (
    <IssueDetail 
      issue={issue as unknown as Issue}
      currentUserId={user.id}
      canEdit={canEdit}
      canDelete={canDelete}
    />
  );
}

export async function generateMetadata({ params }: IssuePageProps) {
  const resolvedParams = await params;
  const supabase = createClient();
  
  const { data: issue } = await supabase
    .from('issues')
    .select('title')
    .eq('id', resolvedParams.id)
    .single();

  return {
    title: issue ? `${issue.title} | Issue管理` : 'Issue詳細',
    description: 'Issue の詳細情報を表示します',
  };
}
