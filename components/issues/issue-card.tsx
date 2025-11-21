import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IssueStatusBadge, IssuePriorityBadge, IssueCategoryBadge } from './issue-status-badge';
import { Issue } from '@/lib/types/issues';
import { Calendar, MessageSquare, User, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import Link from 'next/link';

interface IssueCardProps {
  issue: Issue;
}

export function IssueCard({ issue }: IssueCardProps) {
  const commentsCount = issue.comments_count?.[0]?.count || 0;
  
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg mb-2">
              <Link 
                href={`/issues/${issue.id}`}
                className="hover:text-blue-600 transition-colors"
              >
                {issue.title}
              </Link>
            </CardTitle>
            <div className="flex flex-wrap gap-2 mb-2">
              <IssueStatusBadge status={issue.status} />
              <IssuePriorityBadge priority={issue.priority} />
              <IssueCategoryBadge category={issue.category} />
            </div>
          </div>
          <Link href={`/issues/${issue.id}`}>
            <Button variant="ghost" size="sm">
              <ExternalLink className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        {issue.description && (
          <p className="text-sm text-gray-600 mb-3 line-clamp-2">
            {issue.description}
          </p>
        )}
        
        <div className="flex items-center justify-between text-sm text-gray-500">
          <div className="flex items-center gap-4">
            {issue.created_by_profile && (
              <div className="flex items-center gap-1">
                <User className="h-3 w-3" />
                <span>{issue.created_by_profile.display_name || issue.created_by_profile.email}</span>
              </div>
            )}
            
            {commentsCount > 0 && (
              <div className="flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                <span>{commentsCount}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            <span>
              {format(new Date(issue.created_at), 'MM/dd', { locale: ja })}
            </span>
          </div>
        </div>
        
        {issue.assigned_to_profile && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">担当者:</span>
              <Badge variant="outline" className="text-xs">
                {issue.assigned_to_profile.display_name || issue.assigned_to_profile.email}
              </Badge>
            </div>
          </div>
        )}
        
        {issue.due_date && (
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">期限:</span>
              <span className={`text-xs ${
                new Date(issue.due_date) < new Date() 
                  ? 'text-red-600 font-medium' 
                  : 'text-gray-600'
              }`}>
                {format(new Date(issue.due_date), 'yyyy/MM/dd', { locale: ja })}
              </span>
            </div>
          </div>
        )}
        
        {issue.inspection_record && (
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">関連検査:</span>
              <span className="text-xs text-blue-600 truncate">
                {issue.inspection_record.record_title || `検査記録 ${issue.inspection_record_id?.slice(0, 8)}`}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}








