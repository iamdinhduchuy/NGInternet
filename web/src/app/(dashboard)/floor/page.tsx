'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  LayoutGrid,
  List,
  Lock,
  MessageSquare,
  MoreVertical,
  Play,
  Power,
  RefreshCw,
  Search,
  TrendingUp,
  UserCheck,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MachineStatusPill } from '@/components/ui/status-pill';
import { OccupancyChart } from '@/components/floor/occupancy-chart';
import {
  MachineDetailSheet,
  OpenMemberDialog,
  SendMessageDialog,
  TransferMachineDialog,
} from '@/components/floor/machine-dialogs';
import { TopUpDialog } from '@/components/members/topup-dialog';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatDuration, formatVnd } from '@/lib/format';
import { rustApi } from '@/lib/rust-api';
import type {
  MachineView,
  MemberView,
  SessionView,
} from '@/types/nginternet';

export default function FloorPage() {
  const { snapshot, error, nowMs, refresh } = useFloorStore();

  const [zoneFilter, setZoneFilter] = React.useState('ALL');
  const [search, setSearch] = React.useState('');
  const [viewMode, setViewMode] = React.useState<'table' | 'grid'>('table');

  const [detailMachineId, setDetailMachineId] = React.useState<string | null>(
    null
  );
  const [openMemberMachine, setOpenMemberMachine] =
    React.useState<MachineView | null>(null);
  const [topUpMember, setTopUpMember] = React.useState<MemberView | null>(null);
  const [transferSession, setTransferSession] =
    React.useState<SessionView | null>(null);
  const [messageMachine, setMessageMachine] =
    React.useState<MachineView | null>(null);
  const [pendingPower, setPendingPower] = React.useState<{
    machine: MachineView;
    action: 'LOCK' | 'SHUTDOWN' | 'RESTART' | 'MAINTENANCE';
  } | null>(null);

  if (!snapshot) {
    return (
      <div className="space-y-4">
        {error && (
          <Card>
            <CardContent className="flex items-center justify-between py-4 text-sm">
              <span>Rust Core Server unreachable: {error}</span>
              <Button size="sm" variant="outline" onClick={() => void refresh()}>
                <RefreshCw className="mr-1.5 size-3.5" />
                Retry
              </Button>
            </CardContent>
          </Card>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  const sessionByMachine = new Map<string, SessionView>();
  for (const s of snapshot.active_sessions) {
    sessionByMachine.set(s.machine_id, s);
  }

  const memberById = new Map<string, MemberView>();
  for (const m of snapshot.members) {
    memberById.set(m.id, m);
  }

  const filteredMachines = snapshot.machines.filter((m) => {
    if (zoneFilter !== 'ALL' && m.group_code !== zoneFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const s = sessionByMachine.get(m.id);
      const matchCode = m.code.toLowerCase().includes(q);
      const matchPlayer = s?.member_username?.toLowerCase().includes(q) ?? false;
      if (!matchCode && !matchPlayer) return false;
    }
    return true;
  });

  const inUseCount = snapshot.machines.filter(
    (m) => m.status === 'IN_USE'
  ).length;
  const lockedCount = snapshot.machines.filter(
    (m) => m.status === 'LOCKED'
  ).length;
  const occupancyPct = Math.round(
    (inUseCount / Math.max(1, snapshot.machines.length)) * 100
  );
  const activeSessionRevenue = snapshot.active_sessions.reduce(
    (acc, s) => acc + s.total_charged_vnd,
    0
  );
  const pendingOrdersCount = snapshot.orders.filter(
    (o) => o.status === 'PENDING' || o.status === 'PREPARING'
  ).length;

  const detailMachine =
    snapshot.machines.find((m) => m.id === detailMachineId) ?? null;
  const detailSession = detailMachine
    ? sessionByMachine.get(detailMachine.id) ?? null
    : null;
  const detailMember = detailSession?.member_id
    ? memberById.get(detailSession.member_id) ?? null
    : null;

  const handleOpenGuest = async (machine: MachineView) => {
    try {
      await rustApi.openGuestSession(machine.id);
      toast.success(`Opened guest session on ${machine.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open guest');
    }
  };

  const handleCloseSession = async (session: SessionView) => {
    try {
      await rustApi.closeSession(session.id);
      toast.success(`Closed session on ${session.machine_code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to close session');
    }
  };

  const handleWake = async (machine: MachineView) => {
    try {
      const ack = await rustApi.wakeMachine(machine.id);
      toast.success(ack.detail);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'WOL failed');
    }
  };

  const executePower = async () => {
    if (!pendingPower) return;
    try {
      const ack = await rustApi.machinePower(
        pendingPower.machine.id,
        pendingPower.action
      );
      toast.success(ack.detail);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Power command failed');
    } finally {
      setPendingPower(null);
    }
  };

  const renderMachineMenu = (
    machine: MachineView,
    session: SessionView | null,
    member: MemberView | null
  ) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={(e) => e.stopPropagation()}
          />
        }
      >
        <MoreVertical className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {machine.status === 'LOCKED' && (
          <>
            <DropdownMenuItem onClick={() => void handleOpenGuest(machine)}>
              <Play className="size-4" />
              Open Guest Session
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setOpenMemberMachine(machine)}>
              <UserCheck className="size-4" />
              Unlock for Member
            </DropdownMenuItem>
          </>
        )}

        {session && (
          <>
            {member && (
              <DropdownMenuItem onClick={() => setTopUpMember(member)}>
                <Wallet className="size-4" />
                Top Up {member.username}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setTransferSession(session)}>
              <ArrowRightLeft className="size-4" />
              Transfer Machine
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMessageMachine(machine)}>
              <MessageSquare className="size-4" />
              Send Message
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => void handleCloseSession(session)}
            >
              <Lock className="size-4" />
              Close Session
            </DropdownMenuItem>
          </>
        )}

        {(machine.status === 'OFFLINE' ||
          machine.status === 'DISCONNECTED') && (
          <DropdownMenuItem onClick={() => void handleWake(machine)}>
            <Power className="size-4" />
            Wake-on-LAN
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => setPendingPower({ machine, action: 'MAINTENANCE' })}
        >
          <Wrench className="size-4" />
          {machine.status === 'MAINTENANCE'
            ? 'Exit Maintenance'
            : 'Set Maintenance'}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setPendingPower({ machine, action: 'SHUTDOWN' })}
        >
          <Power className="size-4" />
          Shutdown PC
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6">
      {/* Official shadcn dashboard-01 Monochrome KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-4 bg-gradient-to-t from-primary/[0.03] to-card dark:from-primary/[0.05] dark:to-card">
          <CardHeader className="gap-1.5">
            <CardDescription className="truncate">Shift Drawer</CardDescription>
            <CardTitle className="whitespace-nowrap text-2xl font-semibold tabular-nums">
              {formatVnd(snapshot.active_shift?.expected_cash_vnd ?? 0)}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="gap-1 font-normal tabular-nums">
                <TrendingUp className="size-3" />
                Active
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              Live cash reconciliation <TrendingUp className="size-3.5" />
            </div>
            <div className="text-muted-foreground">
              {snapshot.active_shift?.cashier_name ?? 'No open shift'}
            </div>
          </CardFooter>
        </Card>

        <Card className="gap-4 bg-gradient-to-t from-primary/[0.03] to-card dark:from-primary/[0.05] dark:to-card">
          <CardHeader className="gap-1.5">
            <CardDescription className="truncate">
              Active Workstations
            </CardDescription>
            <CardTitle className="whitespace-nowrap text-2xl font-semibold tabular-nums">
              {inUseCount} / {snapshot.machines.length}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="font-normal tabular-nums">
                {occupancyPct}%
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0 text-xs">
            <div className="font-medium text-foreground">
              {lockedCount} stations available
            </div>
            <div className="text-muted-foreground">
              Across {snapshot.groups.length} pricing zones
            </div>
          </CardFooter>
        </Card>

        <Card className="gap-4 bg-gradient-to-t from-primary/[0.03] to-card dark:from-primary/[0.05] dark:to-card">
          <CardHeader className="gap-1.5">
            <CardDescription className="truncate">
              Session Billing
            </CardDescription>
            <CardTitle className="whitespace-nowrap text-2xl font-semibold tabular-nums">
              {formatVnd(activeSessionRevenue)}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="font-normal tabular-nums">
                {snapshot.active_sessions.length} live
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0 text-xs">
            <div className="font-medium text-foreground">
              Auto-billed every tick
            </div>
            <div className="text-muted-foreground">
              Bonus deducted before main wallet
            </div>
          </CardFooter>
        </Card>

        <Card className="gap-4 bg-gradient-to-t from-primary/[0.03] to-card dark:from-primary/[0.05] dark:to-card">
          <CardHeader className="gap-1.5">
            <CardDescription className="truncate">
              Pending F&B Orders
            </CardDescription>
            <CardTitle className="whitespace-nowrap text-2xl font-semibold tabular-nums">
              {pendingOrdersCount}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="font-normal">
                Queue
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0 text-xs">
            <div className="font-medium text-foreground">
              {snapshot.orders.length} total orders today
            </div>
            <div className="text-muted-foreground">
              Synced over LAN WebSocket
            </div>
          </CardFooter>
        </Card>
      </div>

      {/* Monochrome Area Chart */}
      <OccupancyChart currentInUse={inUseCount} />

      {/* Tabs + Toolbar matching official shadcn dashboard-01 */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={zoneFilter} onValueChange={setZoneFilter}>
            <TabsList>
              <TabsTrigger value="ALL" className="gap-1.5">
                All
                <span className="rounded-full bg-muted-foreground/15 px-1.5 py-0 text-[11px] tabular-nums">
                  {snapshot.machines.length}
                </span>
              </TabsTrigger>
              {snapshot.groups.map((g) => {
                const count = snapshot.machines.filter(
                  (m) => m.group_code === g.code
                ).length;
                return (
                  <TabsTrigger key={g.id} value={g.code} className="gap-1.5">
                    {g.name.replace(' Zone', '')}
                    <span className="rounded-full bg-muted-foreground/15 px-1.5 py-0 text-[11px] tabular-nums">
                      {count}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Filter workstation or player..."
                className="h-8 pl-8 text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
              <Button
                type="button"
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="icon-sm"
                className="h-7 w-7"
                title="Table View"
                onClick={() => setViewMode('table')}
              >
                <List className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                size="icon-sm"
                className="h-7 w-7"
                title="Card Grid View"
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Workstation</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Player / Session</TableHead>
                  <TableHead className="text-right">Elapsed</TableHead>
                  <TableHead className="text-right">Balance / Charge</TableHead>
                  <TableHead className="text-right">Quick Action</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMachines.map((machine) => {
                  const session = sessionByMachine.get(machine.id) ?? null;
                  const member = session?.member_id
                    ? memberById.get(session.member_id) ?? null
                    : null;

                  return (
                    <TableRow
                      key={machine.id}
                      onClick={() => setDetailMachineId(machine.id)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="font-medium whitespace-nowrap">
                          {machine.code}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {machine.local_ip}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="font-normal text-muted-foreground"
                        >
                          {machine.group_code}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <MachineStatusPill status={machine.status} />
                      </TableCell>
                      <TableCell>
                        {session ? (
                          <div>
                            <div className="font-medium">
                              {session.member_username ?? 'Guest (Postpaid)'}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {formatVnd(session.hourly_rate_vnd)}/h
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {session
                          ? formatDuration(session.started_at, nowMs)
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {session ? (
                          <div>
                            <div className="font-medium text-foreground">
                              {member
                                ? formatVnd(
                                    member.main_balance_vnd +
                                      member.bonus_balance_vnd
                                  )
                                : formatVnd(session.total_charged_vnd)}
                            </div>
                            <div className="text-muted-foreground">
                              -{formatVnd(session.total_charged_vnd)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">
                            {machine.cpu_temp_c !== null
                              ? `${machine.cpu_temp_c}°C`
                              : '—'}
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {machine.status === 'LOCKED' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => void handleOpenGuest(machine)}
                          >
                            Open Guest
                          </Button>
                        ) : session && member ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => setTopUpMember(member)}
                          >
                            Top Up
                          </Button>
                        ) : session ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => void handleCloseSession(session)}
                          >
                            Settle
                          </Button>
                        ) : machine.status === 'OFFLINE' ||
                          machine.status === 'DISCONNECTED' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => void handleWake(machine)}
                          >
                            Wake WOL
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {renderMachineMenu(machine, session, member)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredMachines.map((machine) => {
              const session = sessionByMachine.get(machine.id) ?? null;
              const member = session?.member_id
                ? memberById.get(session.member_id) ?? null
                : null;

              return (
                <Card
                  key={machine.id}
                  size="sm"
                  onClick={() => setDetailMachineId(machine.id)}
                  className="cursor-pointer gap-3 transition-colors hover:bg-muted/30"
                >
                  <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-0">
                    <span className="whitespace-nowrap text-base font-semibold tracking-tight">
                      {machine.code}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <MachineStatusPill status={machine.status} />
                      {renderMachineMenu(machine, session, member)}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs">
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      {machine.group_code} · {machine.local_ip}
                    </p>
                    {session ? (
                      <div className="space-y-1.5 border-t pt-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-foreground">
                            {session.member_username ?? 'Guest (Postpaid)'}
                          </span>
                          <span className="shrink-0 font-mono font-medium tabular-nums text-foreground">
                            {formatDuration(session.started_at, nowMs)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-muted-foreground tabular-nums">
                          <span className="truncate">
                            {member
                              ? `Bal: ${formatVnd(member.main_balance_vnd + member.bonus_balance_vnd)}`
                              : `${formatVnd(session.hourly_rate_vnd)}/h`}
                          </span>
                          <span className="shrink-0 font-mono">
                            -{formatVnd(session.total_charged_vnd)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between border-t pt-2.5 text-muted-foreground">
                        <span>
                          {machine.status === 'LOCKED'
                            ? 'Ready at lock screen'
                            : machine.status === 'MAINTENANCE'
                              ? 'Under maintenance'
                              : 'Offline / unreachable'}
                        </span>
                        {machine.cpu_temp_c !== null && (
                          <span className="font-mono tabular-nums">
                            {machine.cpu_temp_c}°C
                          </span>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Side Sheet & Modals */}
      <MachineDetailSheet
        machine={detailMachine}
        session={detailSession}
        member={detailMember}
        nowMs={nowMs}
        open={Boolean(detailMachine)}
        onOpenChange={(open) => !open && setDetailMachineId(null)}
        onOpenGuest={(m) => void handleOpenGuest(m)}
        onOpenMember={(m) => setOpenMemberMachine(m)}
        onTopUp={(mem) => setTopUpMember(mem)}
        onTransfer={(s) => setTransferSession(s)}
        onCloseSession={(s) => void handleCloseSession(s)}
        onMessage={(m) => setMessageMachine(m)}
        onWake={(m) => void handleWake(m)}
        onPowerAction={(machine, action) => setPendingPower({ machine, action })}
      />

      <OpenMemberDialog
        machine={openMemberMachine}
        members={snapshot.members}
        activeSessions={snapshot.active_sessions}
        open={Boolean(openMemberMachine)}
        onOpenChange={(open) => !open && setOpenMemberMachine(null)}
      />

      <TopUpDialog
        member={topUpMember}
        open={Boolean(topUpMember)}
        onOpenChange={(open) => !open && setTopUpMember(null)}
      />

      <TransferMachineDialog
        session={transferSession}
        machines={snapshot.machines}
        open={Boolean(transferSession)}
        onOpenChange={(open) => !open && setTransferSession(null)}
      />

      <SendMessageDialog
        machine={messageMachine}
        open={Boolean(messageMachine)}
        onOpenChange={(open) => !open && setMessageMachine(null)}
      />

      <AlertDialog
        open={Boolean(pendingPower)}
        onOpenChange={(open) => !open && setPendingPower(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm {pendingPower?.action} on {pendingPower?.machine.code}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Any active session on this workstation will be settled and closed immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void executePower()}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
