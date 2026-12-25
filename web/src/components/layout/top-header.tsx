'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { CirclePlus, Moon, Sun } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatVnd } from '@/lib/format';

const PAGE_LABELS: Record<string, string> = {
  '/floor': 'Floor Map',
  '/members': 'Members & Wallets',
  '/orders': 'F&B POS & Orders',
  '/shifts': 'Cashier Shifts',
  '/reports': 'Reports',
  '/settings': 'Settings & Rates',
};

export function TopHeader({
  onOpenCommand,
}: {
  onOpenCommand: () => void;
}) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { connection, snapshot } = useFloorStore();
  const pageTitle = PAGE_LABELS[pathname] ?? 'Dashboard';

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-2.5">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mx-1 h-4" />
        <h1 className="text-sm font-medium tracking-tight">{pageTitle}</h1>
      </div>

      <div className="flex items-center gap-2.5">
        {snapshot?.active_shift && (
          <Badge
            variant="outline"
            className="hidden gap-1.5 font-normal text-muted-foreground md:inline-flex tabular-nums"
          >
            Drawer: {formatVnd(snapshot.active_shift.expected_cash_vnd)}
          </Badge>
        )}

        <Badge
          variant="outline"
          className="hidden gap-1.5 font-normal text-muted-foreground sm:inline-flex"
        >
          <span
            className={`size-1.5 rounded-full ${
              connection === 'live'
                ? 'bg-emerald-500'
                : connection === 'connecting'
                  ? 'bg-muted-foreground'
                  : 'bg-destructive'
            }`}
          />
          {connection === 'live'
            ? 'Core Live'
            : connection === 'connecting'
              ? 'Connecting'
              : 'Offline'}
        </Badge>

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Toggle color theme"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Sun className="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
        </Button>

        <Button size="sm" onClick={onOpenCommand} className="h-7 gap-1.5 px-2.5 text-xs">
          <CirclePlus className="size-3.5" />
          <span>Quick Action</span>
        </Button>
      </div>
    </header>
  );
}
