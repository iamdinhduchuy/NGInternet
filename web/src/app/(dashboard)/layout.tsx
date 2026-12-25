'use client';

import * as React from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { FloorStoreProvider } from '@/components/providers/floor-store-provider';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { TopHeader } from '@/components/layout/top-header';
import { CommandMenu } from '@/components/layout/command-menu';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [commandOpen, setCommandOpen] = React.useState(false);

  return (
    <FloorStoreProvider>
      <SidebarProvider>
        <AppSidebar onOpenCommand={() => setCommandOpen(true)} />
        <SidebarInset>
          <TopHeader onOpenCommand={() => setCommandOpen(true)} />
          <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 md:p-6">
            {children}
          </div>
        </SidebarInset>
        <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
      </SidebarProvider>
    </FloorStoreProvider>
  );
}
