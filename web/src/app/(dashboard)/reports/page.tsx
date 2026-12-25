'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatDateTimeShort, formatVnd } from '@/lib/format';

export default function ReportsPage() {
  const { snapshot } = useFloorStore();
  const txs = snapshot?.recent_transactions ?? [];

  const totalTopupMain = txs
    .filter((t) => t.tx_type === 'TOPUP')
    .reduce((acc, t) => acc + t.main_delta_vnd, 0);
  const totalSessionCharges = txs
    .filter((t) => t.tx_type === 'SESSION_CHARGE')
    .reduce((acc, t) => acc + Math.abs(t.main_delta_vnd + t.bonus_delta_vnd), 0);
  const totalFnb = (snapshot?.orders ?? [])
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + o.total_vnd, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Member Cash Top-Ups
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tabular-nums">
              {formatVnd(totalTopupMain)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ledger Session Charges
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              {formatVnd(totalSessionCharges)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              F&B Gross Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              {formatVnd(totalFnb)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle className="text-base">
            Recent Immutable Wallet Ledger ({txs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Main Delta</TableHead>
                <TableHead className="text-right">Bonus Delta</TableHead>
                <TableHead>Idempotency Key</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txs.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell className="font-mono text-xs">#{tx.id}</TableCell>
                  <TableCell className="text-xs">
                    {formatDateTimeShort(tx.created_at)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {tx.member_username}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{tx.tx_type}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {tx.main_delta_vnd >= 0 ? '+' : ''}
                    {formatVnd(tx.main_delta_vnd)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-muted-foreground">
                    {tx.bonus_delta_vnd >= 0 ? '+' : ''}
                    {formatVnd(tx.bonus_delta_vnd)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {tx.idempotency_key}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
