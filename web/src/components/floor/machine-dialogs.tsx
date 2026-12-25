'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  Cpu,
  Lock,
  MessageSquare,
  Play,
  Power,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MachineStatusPill } from '@/components/ui/status-pill';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { rustApi } from '@/lib/rust-api';
import { formatDuration, formatVnd } from '@/lib/format';
import type {
  MachineView,
  MemberView,
  SessionView,
} from '@/types/nginternet';

export function OpenMemberDialog({
  machine,
  members,
  activeSessions,
  open,
  onOpenChange,
}: {
  machine: MachineView | null;
  members: MemberView[];
  activeSessions: SessionView[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [selectedMemberId, setSelectedMemberId] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const busyMemberIds = React.useMemo(
    () => new Set(activeSessions.map((s) => s.member_id).filter(Boolean)),
    [activeSessions]
  );

  const eligibleMembers = members.filter(
    (m) =>
      !m.is_locked &&
      !busyMemberIds.has(m.id) &&
      m.main_balance_vnd + m.bonus_balance_vnd > 0
  );

  const effectiveMemberId = eligibleMembers.some(
    (m) => m.id === selectedMemberId
  )
    ? selectedMemberId
    : (eligibleMembers[0]?.id ?? '');

  if (!machine) return null;

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMemberId) {
      toast.error('Select an eligible member first.');
      return;
    }
    setSubmitting(true);
    try {
      const s = await rustApi.openMemberSession(machine.id, effectiveMemberId);
      toast.success(`Unlocked ${machine.code} for ${s.member_username}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open session');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Unlock {machine.code} for Member</DialogTitle>
          <DialogDescription>
            Choose a member with positive balance who is not currently logged in elsewhere.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleOpen} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Member Account</Label>
            <Select
              value={effectiveMemberId}
              onValueChange={(val) => setSelectedMemberId(val ?? '')}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select member..." />
              </SelectTrigger>
              <SelectContent>
                {eligibleMembers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.username} ({formatVnd(m.main_balance_vnd + m.bonus_balance_vnd)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || eligibleMembers.length === 0}
            >
              {submitting ? 'Unlocking...' : 'Start Member Session'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TransferMachineDialog({
  session,
  machines,
  open,
  onOpenChange,
}: {
  session: SessionView | null;
  machines: MachineView[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [targetId, setTargetId] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const availableTargets = machines.filter(
    (m) => m.status === 'LOCKED' && m.id !== session?.machine_id
  );

  const effectiveTargetId = availableTargets.some((m) => m.id === targetId)
    ? targetId
    : (availableTargets[0]?.id ?? '');

  if (!session) return null;

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTargetId) {
      toast.error('Select a target workstation.');
      return;
    }
    setSubmitting(true);
    try {
      const updated = await rustApi.transferSession(
        session.id,
        effectiveTargetId
      );
      toast.success(
        `Transferred session from ${session.machine_code} to ${updated.machine_code}`
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Transfer Session from {session.machine_code}</DialogTitle>
          <DialogDescription>
            Atomically locks {session.machine_code} and unlocks the destination workstation.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Destination Workstation (LOCKED)</Label>
            <Select
              value={effectiveTargetId}
              onValueChange={(val) => setTargetId(val ?? '')}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select destination..." />
              </SelectTrigger>
              <SelectContent>
                {availableTargets.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.code} ({m.group_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || availableTargets.length === 0}
            >
              {submitting ? 'Transferring...' : 'Confirm Transfer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SendMessageDialog({
  machine,
  open,
  onOpenChange,
}: {
  machine: MachineView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [text, setText] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  if (!machine) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      const ack = await rustApi.messageMachine(machine.id, text.trim());
      toast.success(ack.detail);
      setText('');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send notice');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setText('');
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send Notice to {machine.code}</DialogTitle>
          <DialogDescription>
            Displays an overlay notification on the workstation screen.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSend} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-notice">Message</Label>
            <Input
              id="admin-notice"
              placeholder="Your instant noodles are ready at counter..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !text.trim()}>
              Send Notice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const SESSION_TYPE_LABEL: Record<string, string> = {
  PREPAID_MEMBER: 'Prepaid Member',
  POSTPAID_GUEST: 'Postpaid Guest',
};

export function MachineDetailSheet({
  machine,
  session,
  member,
  nowMs,
  open,
  onOpenChange,
  onOpenGuest,
  onOpenMember,
  onTopUp,
  onTransfer,
  onCloseSession,
  onMessage,
  onWake,
  onPowerAction,
}: {
  machine: MachineView | null;
  session: SessionView | null;
  member: MemberView | null;
  nowMs: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenGuest: (machine: MachineView) => void;
  onOpenMember: (machine: MachineView) => void;
  onTopUp: (member: MemberView) => void;
  onTransfer: (session: SessionView) => void;
  onCloseSession: (session: SessionView) => void;
  onMessage: (machine: MachineView) => void;
  onWake: (machine: MachineView) => void;
  onPowerAction: (
    machine: MachineView,
    action: 'LOCK' | 'SHUTDOWN' | 'RESTART' | 'MAINTENANCE'
  ) => void;
}) {
  if (!machine) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-4 overflow-y-auto data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <div className="flex items-center justify-between pr-8">
            <SheetTitle className="text-lg font-semibold tracking-tight">
              {machine.code}
            </SheetTitle>
            <MachineStatusPill status={machine.status} />
          </div>
          <SheetDescription>
            {machine.group_code} · {machine.local_ip} · {machine.mac_address}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 px-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
            <div className="flex items-center gap-2">
              <Cpu className="size-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground">CPU / GPU Temp</p>
                <p className="font-medium">
                  {machine.cpu_temp_c ?? '--'}°C / {machine.gpu_temp_c ?? '--'}°C
                </p>
              </div>
            </div>
            <div>
              <p className="text-muted-foreground">Agent Link</p>
              <p className="font-medium">
                {machine.agent_connected ? 'WebSocket Online' : 'Disconnected'}
              </p>
            </div>
          </div>

          <Separator />

          {session ? (
            <div className="space-y-3 rounded-lg border p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  ACTIVE SESSION
                </span>
                <span className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">
                  {SESSION_TYPE_LABEL[session.session_type] ?? session.session_type}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Player</p>
                  <p className="font-semibold">
                    {session.member_username ?? 'Guest (Postpaid)'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Elapsed</p>
                  <p className="font-mono font-semibold">
                    {formatDuration(session.started_at, nowMs)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Hourly Rate</p>
                  <p className="font-medium">
                    {formatVnd(session.hourly_rate_vnd)}/h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Accrued Charge</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {formatVnd(session.total_charged_vnd)}
                  </p>
                </div>
              </div>

              {member && (
                <div className="rounded-md bg-muted/50 p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Wallet Total</span>
                    <span className="font-semibold">
                      {formatVnd(member.main_balance_vnd + member.bonus_balance_vnd)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-muted-foreground">
                    <span>Main: {formatVnd(member.main_balance_vnd)}</span>
                    <span>Bonus: {formatVnd(member.bonus_balance_vnd)}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                {member && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onTopUp(member)}
                  >
                    <Wallet className="mr-1.5 size-3.5" />
                    Top Up
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onTransfer(session)}
                >
                  <ArrowRightLeft className="mr-1.5 size-3.5" />
                  Transfer PC
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onMessage(machine)}
                >
                  <MessageSquare className="mr-1.5 size-3.5" />
                  Message
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => onCloseSession(session)}
                >
                  <Lock className="mr-1.5 size-3.5" />
                  Close Session
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-dashed p-4 text-center">
              <p className="text-sm font-medium">No Active Session</p>
              <p className="text-xs text-muted-foreground">
                {machine.status === 'LOCKED'
                  ? 'Ready to unlock for a member or postpaid guest.'
                  : 'Machine is currently offline or in maintenance.'}
              </p>
              {machine.status === 'LOCKED' && (
                <div className="flex justify-center gap-2 pt-2">
                  <Button size="sm" onClick={() => onOpenGuest(machine)}>
                    <Play className="mr-1.5 size-3.5" />
                    Open Guest
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onOpenMember(machine)}
                  >
                    <UserCheck className="mr-1.5 size-3.5" />
                    Unlock Member
                  </Button>
                </div>
              )}
              {(machine.status === 'OFFLINE' ||
                machine.status === 'DISCONNECTED') && (
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={() => onWake(machine)}
                >
                  <Power className="mr-1.5 size-3.5" />
                  Wake-on-LAN
                </Button>
              )}
            </div>
          )}
        </div>

        <SheetFooter className="border-t">
          <div className="grid w-full grid-cols-3 gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onPowerAction(machine, 'MAINTENANCE')}
            >
              {machine.status === 'MAINTENANCE' ? 'End Maint.' : 'Maint.'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onPowerAction(machine, 'RESTART')}
            >
              Restart
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onPowerAction(machine, 'SHUTDOWN')}
            >
              Shutdown
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
