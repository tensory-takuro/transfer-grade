"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  FolderOpen, 
  Users, 
  LogOut,
  ChevronRight,
  Menu,
  X,
  AlertTriangle
} from 'lucide-react';

interface SidebarNavigationProps {
  currentView: string;
  onViewChange: (view: string) => void;
  onLogout: () => void;
  userName?: string;
}

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
  badge?: string;
}

const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'inspection',
    label: '検査記録',
    icon: <FileText className="h-5 w-5" />,
    description: '受入検査記録表の作成・管理',
  },
  {
    id: 'records',
    label: '記録管理',
    icon: <FolderOpen className="h-5 w-5" />,
    description: '検査記録の一覧・検索・管理',
  },
  {
    id: 'issues',
    label: 'Issue管理',
    icon: <AlertTriangle className="h-5 w-5" />,
    description: '検査過程で発生した問題・課題の管理',
  },
  {
    id: 'management',
    label: '管理',
    icon: <Users className="h-5 w-5" />,
    description: '職員管理・ユーザー権限管理',
    badge: 'Admin'
  },
];

export function SidebarNavigation({ 
  currentView, 
  onViewChange, 
  onLogout, 
  userName
}: SidebarNavigationProps) {
  
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  
  return (
    <div className="w-[250px] min-h-screen bg-white border-r border-gray-200 flex flex-col mr-6">
      {/* ヘッダー */}
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <FileText className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-gray-900">検査記録システム</h1>
            <p className="text-xs text-gray-500">Transfer Grade</p>
          </div>
        </div>
      </div>
      
      {/* ユーザー情報 */}
      {userName && (
        <div className="p-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center">
              <Users className="h-3 w-3 text-gray-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-900">{userName}</p>
              <p className="text-xs text-gray-500">検査員</p>
            </div>
          </div>
        </div>
      )}
      
      {/* ナビゲーションメニュー */}
      <nav className="flex-1 p-3 flex flex-col">
        <div className="space-y-1 flex-1">
          {NAVIGATION_ITEMS.map((item) => {
            const isActive = currentView === item.id;
            const isHovered = hoveredItem === item.id;
            
            return (
              <Button
                key={item.id}
                variant={isActive ? "default" : "ghost"}
                className={`
                  w-full justify-start h-auto p-3 transition-all duration-200
                  ${isActive 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'hover:bg-gray-50 text-gray-700'
                  }
                  ${isHovered && !isActive ? 'bg-gray-50 shadow-sm' : ''}
                `}
                onClick={() => onViewChange(item.id)}
                onMouseEnter={() => setHoveredItem(item.id)}
                onMouseLeave={() => setHoveredItem(null)}
              >
                <div className="flex items-center gap-3 w-full">
                  <div className="flex-shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-1">
                      <span className="font-medium text-sm">{item.label}</span>
                      {item.badge && (
                        <Badge 
                          variant="secondary" 
                          className={`text-xs ${isActive ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700'}`}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {(isHovered || isActive) && (
                    <ChevronRight className={`h-3 w-3 flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                  )}
                </div>
              </Button>
            );
          })}
        </div>
        
        {/* フッター：ログアウトボタン（ナビゲーション内の下部） */}
        <div className="mt-auto pt-3 border-t border-gray-100">
          <Button
            variant="outline"
            onClick={onLogout}
            className="w-full justify-start gap-2 h-10 text-gray-700 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            <span className="text-sm">ログアウト</span>
          </Button>
        </div>
      </nav>
    </div>
  );
}
