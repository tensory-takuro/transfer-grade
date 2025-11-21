import { IssueForm } from '@/components/issues/issue-form';
import { createClient } from '@/lib/supabase/client';
import { notFound, redirect } from 'next/navigation';
import { Issue } from '@/lib/types/issues';

interface EditIssuePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditIssuePage({ params }: EditIssuePageProps) {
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
      inspection_record:acceptance_inspection_records(record_title, status)
    `)
    .eq('id', resolvedParams.id)
    .single();

  if (error || !issue) {
    notFound();
  }

  // 編集権限確認
  const { data: userProfile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('user_id', user.id)
    .single();

  const canEdit = issue.created_by === user.id || 
                  issue.assigned_to === user.id || 
                  ['admin', 'inspector'].includes(userProfile?.role || '');

  if (!canEdit) {
    redirect(`/issues/${resolvedParams.id}`);
  }

  return (
    <IssueForm 
      issue={issue as unknown as Issue}
      mode="edit"  
      currentUserId={user.id}
    />
  );
}

export async function generateMetadata({ params }: EditIssuePageProps) {
  const resolvedParams = await params;
  const supabase = createClient();
  
  const { data: issue } = await supabase
    .from('issues')
    .select('title')
    .eq('id', resolvedParams.id)
    .single();

  return {
    title: issue ? `${issue.title}を編集 | Issue管理` : 'Issue編集',
    description: 'Issue の情報を編集します',
  };
}
