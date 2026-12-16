import { NS } from '@ns';
import React from '@react';
import { resolveColumns, TSTable, type ColumnDefinition } from './lib/TSTable';
import { ServerManager } from './lib/taskmanager/ServerManager';

interface Row {
  id: number;
  title: string;
  active: boolean;
  score: number;
}

const columns: ColumnDefinition<Row>[] = [
  { key: 'id', label: 'ID' },
  {
    key: 'title',
    label: 'Title',
    align: 'center',
    formatter: (_col, value) => String(value).toUpperCase(),
  },
  {
    key: 'active',
    label: 'Active',
    align: 'right',
    formatter: (_col, value) => (value === true ? 'Yes' : 'No'),
  },
];

const rows: Row[] = [
  { id: 0, title: 'Example', active: true, score: 10 },
  { id: 1, title: 'Demo', active: false, score: 40 },
  { id: 2, title: 'Zebra', active: true, score: 20 },
  { id: 3, title: 'Alpha', active: false, score: 30 },
];

function checkColumns() {
  const keys = (cols: { key: PropertyKey }[]) =>
    cols.map((col) => String(col.key)).join(',');
  const all = resolveColumns(rows, undefined);
  if (keys(all) !== 'id,title,active,score') throw new Error('columns: all');
  const explicit = resolveColumns(rows, [
    'id',
    { key: 'id', label: 'ID' },
    'title',
  ]);
  if (keys(explicit) !== 'id,title') throw new Error('columns: explicit');
  const unlabeled = resolveColumns(rows, [{ key: 'title' }]);
  if (unlabeled[0]?.label !== 'title') throw new Error('columns: label');
}

export async function main(ns: NS) {
  ns.disableLog('ALL');
  ns.clearLog();
  checkColumns();
  ns.printRaw(<TSTable data={rows} />);
  while (true) {
    await ns.sleep(2_000);
  }
}
