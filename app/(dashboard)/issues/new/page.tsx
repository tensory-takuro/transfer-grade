import { IssueForm } from '@/components/issues/issue-form';
import { createClient } from '@/lib/supabase/client';
import { redirect } from 'next/navigation';

export default async function NewIssuePage() {
  const supabase = createClient();
  
  // 認証確認
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    redirect('/');
  }

  return (
    <IssueForm 
      mode="create" 
      currentUserId={user.id}
    />
  );
}

export const metadata = {
  title: '新規Issue作成 | 品質管理システム',
  description: '新しいIssueを作成します',
};
