"use client";

import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  AlertTriangle, 
  Trash2, 
  FileText,
  XCircle,
  Loader2
} from 'lucide-react';

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  itemName: string;
  itemType?: string;
  isLoading?: boolean;
  isInUse?: boolean;
  usageInfo?: {
    count: number;
    sampleItems: string[];
  };
  dangerLevel?: 'low' | 'medium' | 'high';
}

export function DeleteConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  itemName,
  itemType = "アイテム",
  isLoading = false,
  isInUse = false,
  usageInfo,
  dangerLevel = 'medium'
}: DeleteConfirmationDialogProps) {
  
  const getDangerStyles = () => {
    switch (dangerLevel) {
      case 'high':
        return {
          alertClass: 'border-red-200 bg-red-50',
          iconColor: 'text-red-600',
          buttonClass: 'bg-red-600 hover:bg-red-700',
          badgeClass: 'bg-red-100 text-red-800'
        };
      case 'medium':
        return {
          alertClass: 'border-orange-200 bg-orange-50',
          iconColor: 'text-orange-600',
          buttonClass: 'bg-orange-600 hover:bg-orange-700',
          badgeClass: 'bg-orange-100 text-orange-800'
        };
      case 'low':
        return {
          alertClass: 'border-yellow-200 bg-yellow-50',
          iconColor: 'text-yellow-600',
          buttonClass: 'bg-yellow-600 hover:bg-yellow-700',
          badgeClass: 'bg-yellow-100 text-yellow-800'
        };
    }
  };
  
  const styles = getDangerStyles();
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className={`h-5 w-5 ${styles.iconColor}`} />
            {title}
          </DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* 削除対象の詳細 */}
          <div className="p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-gray-600" />
              <span className="font-medium text-sm">削除対象</span>
            </div>
            <div className="text-sm">
              <div className="font-medium">{itemName}</div>
              <div className="text-muted-foreground">{itemType}</div>
            </div>
          </div>

          {/* 使用中警告 */}
          {isInUse && usageInfo && (
            <Alert className={styles.alertClass}>
              <XCircle className={`h-4 w-4 ${styles.iconColor}`} />
              <AlertDescription>
                <div className="space-y-2">
                  <div className="font-medium">
                    このマスタデータは現在 {usageInfo.count} 件の検査記録で使用中です
                  </div>
                  {usageInfo.sampleItems.length > 0 && (
                    <div>
                      <div className="text-sm text-muted-foreground mb-1">使用中の検査記録例:</div>
                      <div className="space-y-1">
                        {usageInfo.sampleItems.map((item, index) => (
                          <div key={index} className="text-xs bg-white p-1 rounded border">
                            {item}
                          </div>
                        ))}
                        {usageInfo.count > usageInfo.sampleItems.length && (
                          <div className="text-xs text-muted-foreground">
                            他 {usageInfo.count - usageInfo.sampleItems.length} 件...
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="text-sm font-medium text-red-600">
                    削除すると関連する検査記録に影響が生じる可能性があります
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* 削除の影響 */}
          <Alert className={styles.alertClass}>
            <AlertTriangle className={`h-4 w-4 ${styles.iconColor}`} />
            <AlertDescription>
              <div className="space-y-1">
                <div className="font-medium">削除の影響</div>
                <ul className="text-sm space-y-1 ml-4">
                  <li>• 受入規格標準書詳細が表示されなくなります</li>
                  <li>• 新規検査記録でこのグレードを選択できなくなります</li>
                  <li>• 自動公差判定が実行できなくなります</li>
                  <li>• この操作は元に戻すことができます（無効化）</li>
                </ul>
              </div>
            </AlertDescription>
          </Alert>

          {/* 危険度バッジ */}
          <div className="flex items-center gap-2">
            <Badge className={styles.badgeClass}>
              {dangerLevel === 'high' ? '高リスク' : 
               dangerLevel === 'medium' ? '中リスク' : '低リスク'}
            </Badge>
            {isInUse && (
              <Badge className="bg-red-100 text-red-800">
                使用中
              </Badge>
            )}
          </div>
        </div>

        <DialogFooter className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            キャンセル
          </Button>
          <Button 
            className={styles.buttonClass}
            onClick={onConfirm}
            disabled={isLoading || isInUse}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                削除中...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4 mr-2" />
                {isInUse ? '削除不可' : '削除実行'}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
