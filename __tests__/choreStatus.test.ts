import {
  STATUS_ORDER,
  statusColor,
  statusTint,
  statusLabel,
  type ChoreStatus,
} from '@/lib/choreStatus';
import { colors } from '@/lib/theme';

describe('STATUS_ORDER', () => {
  it('sorts overdue before pending before done', () => {
    const shuffled: ChoreStatus[] = ['done', 'overdue', 'pending'];
    const sorted = [...shuffled].sort((a, b) => STATUS_ORDER[a] - STATUS_ORDER[b]);
    expect(sorted).toEqual(['overdue', 'pending', 'done']);
  });
});

describe('statusLabel', () => {
  it.each([
    ['overdue', 'Overdue'],
    ['pending', 'To do'],
    ['done', 'Done'],
  ] as const)('labels %s as "%s"', (status, label) => {
    expect(statusLabel(status)).toBe(label);
  });
});

describe('statusColor / statusTint', () => {
  it('maps each status to its theme color and tint', () => {
    (['overdue', 'pending', 'done'] as const).forEach((s) => {
      expect(statusColor(s)).toBe(colors.status[s]);
      expect(statusTint(s)).toBe(colors.statusTint[s]);
    });
  });
});
