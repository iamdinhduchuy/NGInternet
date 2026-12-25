'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { rustApi } from '@/lib/rust-api';
import { formatVnd } from '@/lib/format';
import type { MemberView } from '@/types/nginternet';

const PRESET_AMOUNTS = [10_000, 20_000, 50_000, 100_000, 200_000];

export function TopUpDialog({
  member,
  open,
  onOpenChange,
}: {
  member: MemberView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!member) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <TopUpDialogForm
          key={member.id}
          member={member}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  );
}

function TopUpDialogForm({
  member,
  onClose,
}: {
  member: MemberView;
  onClose: () => void;
}) {
  const [mainAmount, setMainAmount] = React.useState('50000');
  const [bonusAmount, setBonusAmount] = React.useState('0');
  const [note, setNote] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [idemKey] = React.useState(() => crypto.randomUUID());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const main = Number.parseInt(mainAmount, 10) || 0;
    const bonus = Number.parseInt(bonusAmount, 10) || 0;
    if (main <= 0 && bonus <= 0) {
      toast.error('Enter a positive top-up amount.');
      return;
    }

    setSubmitting(true);
    try {
      const tx = await rustApi.topupMember(member.id, {
        main_amount_vnd: main,
        bonus_amount_vnd: bonus,
        note: note.trim() || undefined,
        idempotency_key: idemKey,
      });
      toast.success(
        `Topped up ${member.username}: ${formatVnd(tx.main_after_vnd + tx.bonus_after_vnd)} total`
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Top-up failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Top Up Member Wallet</DialogTitle>
        <DialogDescription>
          Account <span className="font-semibold text-foreground">{member.username}</span> · Current:{' '}
          {formatVnd(member.main_balance_vnd + member.bonus_balance_vnd)}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label>Quick Presets (Main VND)</Label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_AMOUNTS.map((amt) => (
              <Button
                key={amt}
                type="button"
                size="sm"
                variant={Number(mainAmount) === amt ? 'default' : 'outline'}
                onClick={() => setMainAmount(String(amt))}
              >
                {formatVnd(amt)}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="topup-main">Main Amount (VND)</Label>
            <Input
              id="topup-main"
              type="number"
              min={0}
              step={1000}
              value={mainAmount}
              onChange={(e) => setMainAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="topup-bonus">Bonus Amount (VND)</Label>
            <Input
              id="topup-bonus"
              type="number"
              min={0}
              step={1000}
              value={bonusAmount}
              onChange={(e) => setBonusAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="topup-note">Note (optional)</Label>
          <Input
            id="topup-note"
            placeholder="Cash at counter, promo..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Processing...' : 'Confirm Top-Up'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
