// Derived chore status for the card stack. This is a view concept (computed
// from completions + period), not a stored column.

import { colors } from '@/lib/theme';

export type ChoreStatus = 'overdue' | 'pending' | 'done';

/** Sort weight so the stack orders overdue → pending → done. */
export const STATUS_ORDER: Record<ChoreStatus, number> = {
  overdue: 0,
  pending: 1,
  done: 2,
};

export function statusColor(status: ChoreStatus): string {
  return colors.status[status];
}

export function statusTint(status: ChoreStatus): string {
  return colors.statusTint[status];
}

export function statusLabel(status: ChoreStatus): string {
  switch (status) {
    case 'overdue':
      return 'Overdue';
    case 'pending':
      return 'To do';
    case 'done':
      return 'Done';
  }
}
