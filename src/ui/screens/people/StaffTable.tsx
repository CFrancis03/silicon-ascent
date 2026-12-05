// The staff grid shared by the People screen and the product team panel (DataTable + StaffRow columns).
import { memo, useMemo } from 'react';
import type { GameState, StaffRow } from '../../../sim';
import { DataTable } from '../../components/DataTable';
import type { DataTableProps, FilterChip, SortKey } from '../../components/DataTable';
import { staffColumns, useColumnCtx } from './staffColumns';
import type { StaffColumnId } from './staffColumns';

interface StaffTableProps extends Omit<DataTableProps<StaffRow>, 'columns' | 'rowKey'> {
  game: GameState;
  columnIds?: readonly StaffColumnId[];
  filters?: readonly FilterChip<StaffRow>[];
  defaultSort?: readonly SortKey[];
}

const rowKey = (r: StaffRow): string => r.id;

function StaffTableImpl({ game, columnIds, ...rest }: StaffTableProps) {
  const ctx = useColumnCtx(game);
  const columns = useMemo(() => staffColumns(ctx, columnIds), [ctx, columnIds]);
  return <DataTable<StaffRow> {...rest} columns={columns} rowKey={rowKey} rowClassName={(r) => (r.leaveWeeksLeft > 0 ? 'is-dim' : undefined)} />;
}
export const StaffTable = memo(StaffTableImpl);

