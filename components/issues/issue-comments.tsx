'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { IssueComment } from '@/lib/types/issues';
import { MessageSquare, Send } from 'lucide-react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';

interface IssueCommentsProps {
  issueId: string;
  currentUserId: string;
  initialComments: IssueComment[];
}

export function IssueComments({ issueId, currentUserId, initialComments }: IssueCommentsProps) {
  const [comments, setComments] = useState<IssueComment[]>(initialComments);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/issues/${issueId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: newComment,
          user_id: currentUserId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create comment');
      }

      const data = await response.json();
      setComments(prev => [...prev, data.comment]);
      setNewComment('');
    } catch (error) {
      console.error('Error creating comment:', error);
      alert('コメントの投稿に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    return email.split('@')[0].slice(0, 2).toUpperCase();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          コメント ({comments.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 既存のコメント */}
        <div className="space-y-4">
          {comments.length === 0 ? (
            <p className="text-gray-500 text-center py-4">
              まだコメントがありません
            </p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs">
                    {getInitials(
                      comment.user_profile?.display_name || null,
                      comment.user_profile?.email || 'U'
                    )}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {comment.user_profile?.display_name || 
                       comment.user_profile?.email || 
                       'Unknown User'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {format(new Date(comment.created_at), 'yyyy/MM/dd HH:mm', { locale: ja })}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">
                    {comment.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* 新しいコメント入力 */}
        <form onSubmit={handleSubmitComment} className="space-y-3">
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="コメントを入力してください..."
            rows={3}
            disabled={loading}
          />
          <div className="flex justify-end">
            <Button 
              type="submit" 
              disabled={!newComment.trim() || loading}
              size="sm"
            >
              <Send className="h-4 w-4 mr-2" />
              {loading ? '投稿中...' : 'コメント投稿'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}








