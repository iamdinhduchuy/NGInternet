'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { History, Plus, Search, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TopUpDialog } from '@/components/members/topup-dialog';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatDateTimeShort, formatVnd } from '@/lib/format';
import { rustApi } from '@/lib/rust-api';
import type { MemberView, WalletTxView } from '@/types/nginternet';

export default function MembersPage() {
  const { snapshot } = useFloorStore();
  const [search, setSearch] = React.useState('');
  const [topUpMember, setTopUpMember] = React.useState<MemberView | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  const [ledgerMember, setLedgerMember] = React.useState<MemberView | null>(
    null
  );
  const [ledgerTxs, setLedgerTxs] = React.useState<WalletTxView[]>([]);

  const [username, setUsername] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [tier, setTier] = React.useState('STANDARD');
  const [creating, setCreating] = React.useState(false);

  const openLedger = async (member: MemberView) => {
    setLedgerMember(member);
    try {
      const txs = await rustApi.getMemberTransactions(member.id);
      setLedgerTxs(txs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load ledger');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await rustApi.createMember({
        username,
        full_name: fullName,
        phone,
        tier,
      });
      toast.success(`Created member '${created.username}'`);
      setCreateOpen(false);
      setUsername('');
      setFullName('');
      setPhone('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const members = (snapshot?.members ?? []).filter((m) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      m.username.toLowerCase().includes(q) ||
      m.full_name.toLowerCase().includes(q) ||
      m.phone.includes(q)
    );
  });

  const activeByMember = new Map<string, string>();
  for (const s of snapshot?.active_sessions ?? []) {
    if (s.member_id) activeByMember.set(s.member_id, s.machine_code);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search username, name, or phone..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1.5 size-4" />
          New Member
        </Button>
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle className="text-base">
            Member Directory ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Main Balance</TableHead>
                <TableHead className="text-right">Bonus</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const activePc = activeByMember.get(member.id);
                return (
                  <TableRow key={member.id}>
                    <TableCell className="font-semibold">
                      {member.username}
                    </TableCell>
                    <TableCell>
                      <div>{member.full_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {member.phone}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal text-muted-foreground">
                        {member.tier}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {activePc ? (
                        <Badge variant="outline" className="gap-1.5 font-normal text-muted-foreground">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          Playing @ {activePc}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Idle
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium">
                      {formatVnd(member.main_balance_vnd)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground">
                      {formatVnd(member.bonus_balance_vnd)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setTopUpMember(member)}
                        >
                          <Wallet className="mr-1 size-3.5" />
                          Top Up
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void openLedger(member)}
                        >
                          <History className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <TopUpDialog
        member={topUpMember}
        open={Boolean(topUpMember)}
        onOpenChange={(open) => !open && setTopUpMember(null)}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Register New Member</DialogTitle>
            <DialogDescription>
              Creates a member wallet with 0 VND starting balance.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-username">Username</Label>
              <Input
                id="new-username"
                placeholder="gamer123"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-fullname">Full Name</Label>
              <Input
                id="new-fullname"
                placeholder="Nguyen Van A"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-phone">Phone</Label>
                <Input
                  id="new-phone"
                  placeholder="090..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tier</Label>
                <Select value={tier} onValueChange={(v) => setTier(v ?? 'STANDARD')}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STANDARD">STANDARD</SelectItem>
                    <SelectItem value="VIP">VIP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating...' : 'Create Member'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet
        open={Boolean(ledgerMember)}
        onOpenChange={(open) => !open && setLedgerMember(null)}
      >
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Wallet Ledger — {ledgerMember?.username}</SheetTitle>
            <SheetDescription>
              Immutable transaction history (latest first).
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 p-4">
            {ledgerTxs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No transactions recorded yet.
              </p>
            ) : (
              ledgerTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{tx.tx_type}</Badge>
                      <span className="text-muted-foreground">
                        {formatDateTimeShort(tx.created_at)}
                      </span>
                    </div>
                    {tx.note && (
                      <p className="mt-1 text-muted-foreground">{tx.note}</p>
                    )}
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-semibold text-foreground">
                      {tx.main_delta_vnd >= 0 ? '+' : ''}
                      {formatVnd(tx.main_delta_vnd)}
                    </div>
                    <div className="text-muted-foreground">
                      After: {formatVnd(tx.main_after_vnd + tx.bonus_after_vnd)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
