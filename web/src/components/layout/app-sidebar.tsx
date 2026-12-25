'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Clock3,
  Coffee,
  Gamepad2,
  LogOut,
  Monitor,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useFloorStore } from '@/components/providers/floor-store-provider';

const OPERATIONS_ITEMS = [
  { title: 'Floor Map', href: '/floor', icon: Monitor },
  { title: 'Members & Wallets', href: '/members', icon: Users },
  { title: 'F&B POS & Orders', href: '/orders', icon: Coffee },
  { title: 'Cashier Shifts', href: '/shifts', icon: Clock3 },
];

const MANAGEMENT_ITEMS = [
  { title: 'Reports', href: '/reports', icon: BarChart3 },
];

export function AppSidebar({
  onOpenCommand,
}: {
  onOpenCommand: () => void;
}) {
  const pathname = usePathname();
  const { snapshot } = useFloorStore();

  const inUseCount =
    snapshot?.machines.filter((m) => m.status === 'IN_USE').length ?? 0;
  const totalMachines = snapshot?.machines.length ?? 0;
  const pendingOrdersCount =
    snapshot?.orders.filter(
      (o) => o.status === 'PENDING' || o.status === 'PREPARING'
    ).length ?? 0;

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="px-3 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/floor" />}
              className="hover:bg-transparent"
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-foreground text-background">
                <Gamepad2 className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold tracking-tight">
                  NGInternet
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {snapshot?.demo_mode ? 'HCM-01 · Demo' : 'HCM-01 · LAN'}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-2 px-1">
        <SidebarGroup>
          <SidebarGroupLabel className="mb-1 px-2">Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {OPERATIONS_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {item.href === '/floor' && totalMachines > 0 && (
                      <SidebarMenuBadge className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {inUseCount}/{totalMachines}
                      </SidebarMenuBadge>
                    )}
                    {item.href === '/orders' && pendingOrdersCount > 0 && (
                      <SidebarMenuBadge className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {pendingOrdersCount}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="mb-1 px-2">Analytics</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {MANAGEMENT_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Bottom utility navigation matching official shadcn dashboard-01 */}
        <SidebarGroup className="mt-auto pb-2">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname === '/settings'}
                  tooltip="Settings & Rates"
                  render={<Link href="/settings" />}
                >
                  <Settings />
                  <span>Settings</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Search (Ctrl+K)"
                  onClick={onOpenCommand}
                >
                  <Search />
                  <span>Search</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60 p-3">
        <div className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
              CD
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-xs font-medium text-foreground">
                {snapshot?.active_shift?.cashier_name ?? 'No Active Shift'}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                cashier@nginternet.local
              </p>
            </div>
          </div>
          <Link
            href="/login"
            title="Switch Staff Account"
            className="rounded-md p-1 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
          >
            <LogOut className="size-3.5" />
          </Link>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
