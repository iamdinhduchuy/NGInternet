'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Clock3, Lock } from 'lucide-react';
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
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ShiftStatusPill } from '@/components/ui/status-pill';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatDateTimeShort, formatVnd } from '@/lib/format';
import { rustApi } from '@/lib/rust-api';

export default function ShiftsPage() {
  const { snapshot } = useFloorStore();
  const activeShift = snapshot?.active_shift ?? null;
  const history = snapshot?.shift_history ?? [];

  const [openDialog, setOpenDialog] = React.useState(false);
  const [cashierName, setCashierName] = React.useState('Cashier Night Shift');
  const [openingCash, setOpeningCash] = React.useState('500000');

  const [closeConfirmOpen, setCloseConfirmOpen] = React.useState(false);
  const [actualCash, setActualCash] = React.useState('');
  const [closeNote, setCloseNote] = React.useState('');

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await rustApi.openShift(
        cashierName,
        Number.parseInt(openingCash, 10) || 0
      );
      toast.success('Opened new cashier shift');
      setOpenDialog(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open shift');
    }
  };

  const handleCloseShift = async () => {
    if (!activeShift) return;
    try {
      const closed = await rustApi.closeShift(
        Number.parseInt(actualCash, 10) || 0,
        closeNote.trim() || undefined
      );
      toast.success(
        `Shift closed (${formatVnd(closed.actual_cash_vnd ?? 0)} counted)`
      );
      setCloseConfirmOpen(false);
      setCloseNote('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to close shift');
    }
  };

  const variance = activeShift
    ? (Number.parseInt(actualCash, 10) || 0) - activeShift.expected_cash_vnd
    : 0;

  return (
    <div className="space-y-6">
      {activeShift ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>{activeShift.cashier_name}</CardTitle>
                <ShiftStatusPill status={activeShift.status} />
              </div>
              <CardDescription>
                Started at {formatDateTimeShort(activeShift.opened_at)}
              </CardDescription>
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                setActualCash(String(activeShift.expected_cash_vnd));
                setCloseConfirmOpen(true);
              }}
            >
              <Lock className="mr-1.5 size-4" />
              Close & Reconcile Shift
            </Button>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Opening Float</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                {formatVnd(activeShift.opening_cash_vnd)}
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Cash Top-Ups</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                +{formatVnd(activeShift.cash_topup_vnd)}
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Cash F&B Sales</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                +{formatVnd(activeShift.cash_fnb_vnd)}
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Cash Guest PCs</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                +{formatVnd(activeShift.cash_guest_vnd)}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-xs text-muted-foreground">Expected Drawer</p>
              <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums">
                {formatVnd(activeShift.expected_cash_vnd)}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <Clock3 className="size-8 text-muted-foreground" />
            <div>
              <p className="font-semibold">No Active Shift Open</p>
              <p className="text-sm text-muted-foreground">
                Open a cashier shift to track cash drawer totals.
              </p>
            </div>
            <Button onClick={() => setOpenDialog(true)}>Open New Shift</Button>
          </CardContent>
        </Card>
      )}

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle className="text-base">Closed Shift History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Cashier</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead>Closed</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Actual</TableHead>
                <TableHead className="text-right">Variance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No closed shifts in this session yet.
                  </TableCell>
                </TableRow>
              ) : (
                history.map((s) => {
                  const diff = (s.actual_cash_vnd ?? 0) - s.expected_cash_vnd;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">
                        {s.cashier_name}
                      </TableCell>
                      <TableCell>{formatDateTimeShort(s.opened_at)}</TableCell>
                      <TableCell>
                        {s.closed_at ? formatDateTimeShort(s.closed_at) : '--'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatVnd(s.expected_cash_vnd)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatVnd(s.actual_cash_vnd ?? 0)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono font-semibold ${
                          diff === 0
                            ? 'text-emerald-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {diff >= 0 ? '+' : ''}
                        {formatVnd(diff)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Open Cashier Shift</DialogTitle>
            <DialogDescription>
              Record opening drawer cash before accepting transactions.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleOpenShift} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="shift-name">Cashier / Shift Label</Label>
              <Input
                id="shift-name"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-cash">Opening Cash (VND)</Label>
              <Input
                id="shift-cash"
                type="number"
                min={0}
                step={1000}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Open Shift</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={closeConfirmOpen} onOpenChange={setCloseConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close & Reconcile Shift</AlertDialogTitle>
            <AlertDialogDescription>
              Expected drawer cash:{' '}
              <span className="font-semibold text-foreground">
                {formatVnd(activeShift?.expected_cash_vnd ?? 0)}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="actual-cash">Actual Counted Cash (VND)</Label>
              <Input
                id="actual-cash"
                type="number"
                min={0}
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
              />
            </div>
            <div className="text-xs">
              Variance:{' '}
              <span
                className={
                  variance === 0
                    ? 'font-semibold text-emerald-500'
                    : 'font-semibold text-amber-500'
                }
              >
                {variance >= 0 ? '+' : ''}
                {formatVnd(variance)}
              </span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="close-note">Handover Note (optional)</Label>
              <Input
                id="close-note"
                value={closeNote}
                onChange={(e) => setCloseNote(e.target.value)}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleCloseShift()}>
              Confirm Close Shift
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
