import { Badge } from '@/components/ui/badge';
import { 
  IssueStatus, 
  IssuePriority, 
  IssueCategory,
  IssueStatusConfig,
  IssuePriorityConfig,
  IssueCategoryConfig
} from '@/lib/types/issues';

interface IssueStatusBadgeProps {
  status: IssueStatus;
}

export function IssueStatusBadge({ status }: IssueStatusBadgeProps) {
  const config = IssueStatusConfig[status];
  
  return (
    <Badge 
      variant="secondary" 
      className={`${config.bgColor} ${config.textColor} border-0`}
    >
      {config.label}
    </Badge>
  );
}

interface IssuePriorityBadgeProps {
  priority: IssuePriority;
}

export function IssuePriorityBadge({ priority }: IssuePriorityBadgeProps) {
  const config = IssuePriorityConfig[priority];
  
  return (
    <Badge 
      variant="secondary" 
      className={`${config.bgColor} ${config.textColor} border-0`}
    >
      {config.label}
    </Badge>
  );
}

interface IssueCategoryBadgeProps {
  category: IssueCategory;
}

export function IssueCategoryBadge({ category }: IssueCategoryBadgeProps) {
  const config = IssueCategoryConfig[category];
  
  return (
    <Badge 
      variant="secondary" 
      className={`${config.bgColor} ${config.textColor} border-0`}
    >
      {config.label}
    </Badge>
  );
}








