'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Clock3,
  Coffee,
  Monitor,
  Settings,
  Users,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatVnd } from '@/lib/format';

export function CommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { snapshot } = useFloorStore();

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cashier Command Palette"
      description="Jump to pages, machines, or member wallets."
    >
      <CommandInput placeholder="Search page, workstation (MAY-01), or member..." />
      <CommandList>
        <CommandEmpty>No matching results.</CommandEmpty>
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => navigate('/floor')}>
            <Monitor className="mr-2 size-4" />
            Live Floor Map
          </CommandItem>
          <CommandItem onSelect={() => navigate('/members')}>
            <Users className="mr-2 size-4" />
            Members & Wallets
          </CommandItem>
          <CommandItem onSelect={() => navigate('/orders')}>
            <Coffee className="mr-2 size-4" />
            F&B POS & Order Queue
          </CommandItem>
          <CommandItem onSelect={() => navigate('/shifts')}>
            <Clock3 className="mr-2 size-4" />
            Cashier Shifts
          </CommandItem>
          <CommandItem onSelect={() => navigate('/reports')}>
            <BarChart3 className="mr-2 size-4" />
            Revenue Reports
          </CommandItem>
          <CommandItem onSelect={() => navigate('/settings')}>
            <Settings className="mr-2 size-4" />
            Settings & Rate Plans
          </CommandItem>
        </CommandGroup>

        {snapshot && (
          <CommandGroup heading="Workstations">
            {snapshot.machines.map((m) => (
              <CommandItem
                key={m.id}
                value={`${m.code} ${m.group_code} ${m.status}`}
                onSelect={() => navigate(`/floor?focus=${m.id}`)}
              >
                <Monitor className="mr-2 size-4" />
                <span className="font-medium">{m.code}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {m.group_code} · {m.status}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {snapshot && (
          <CommandGroup heading="Members">
            {snapshot.members.map((member) => (
              <CommandItem
                key={member.id}
                value={`${member.username} ${member.full_name} ${member.phone}`}
                onSelect={() => navigate(`/members?search=${member.username}`)}
              >
                <Users className="mr-2 size-4" />
                <span className="font-medium">{member.username}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {formatVnd(member.main_balance_vnd + member.bonus_balance_vnd)}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
