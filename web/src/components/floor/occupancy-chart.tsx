'use client';

import * as React from 'react';
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

const HOURLY_DATA = [
  { label: '08:00', active: 2, members: 2 },
  { label: '10:00', active: 4, members: 3 },
  { label: '12:00', active: 6, members: 4 },
  { label: '14:00', active: 8, members: 6 },
  { label: '16:00', active: 10, members: 7 },
  { label: '18:00', active: 9, members: 6 },
  { label: '20:00', active: 11, members: 9 },
  { label: '22:00', active: 7, members: 5 },
  { label: '00:00', active: 5, members: 4 },
];

const WEEK_DATA = [
  { label: 'Mon', active: 7, members: 5 },
  { label: 'Tue', active: 8, members: 6 },
  { label: 'Wed', active: 6, members: 5 },
  { label: 'Thu', active: 9, members: 7 },
  { label: 'Fri', active: 11, members: 8 },
  { label: 'Sat', active: 12, members: 10 },
  { label: 'Sun', active: 11, members: 9 },
];

const MONTH_DATA = [
  { label: 'Wk 1', active: 8, members: 6 },
  { label: 'Wk 2', active: 9, members: 7 },
  { label: 'Wk 3', active: 10, members: 8 },
  { label: 'Wk 4', active: 11, members: 9 },
];

const chartConfig = {
  active: {
    label: 'Active PCs',
    color: 'var(--chart-1)',
  },
  members: {
    label: 'Prepaid Members',
    color: 'var(--chart-3)',
  },
} satisfies ChartConfig;

export function OccupancyChart({ currentInUse }: { currentInUse: number }) {
  const [range, setRange] = React.useState<'today' | '7d' | '30d'>('today');

  const data = React.useMemo(() => {
    if (range === '7d') return WEEK_DATA;
    if (range === '30d') return MONTH_DATA;
    return HOURLY_DATA.map((pt, idx) =>
      idx === HOURLY_DATA.length - 1
        ? { ...pt, active: Math.max(pt.active, currentInUse) }
        : pt
    );
  }, [range, currentInUse]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">
            Workstation Occupancy
          </CardTitle>
          <CardDescription>
            {range === 'today'
              ? 'Hourly floor utilization today'
              : range === '7d'
                ? 'Peak active PCs over the last 7 days'
                : 'Weekly occupancy trend over the last 30 days'}
          </CardDescription>
        </div>

        <CardAction>
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
            {(
              [
                ['today', 'Today'],
                ['7d', 'Last 7 days'],
                ['30d', 'Last 30 days'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  range === key
                    ? 'bg-background font-medium text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="pt-0">
        <ChartContainer config={chartConfig} className="h-[250px] w-full">
          <AreaChart data={data} margin={{ left: 12, right: 12, top: 12, bottom: 4 }}>
            <defs>
              <linearGradient id="fillActive" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-active)"
                  stopOpacity={0.45}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-active)"
                  stopOpacity={0.02}
                />
              </linearGradient>
              <linearGradient id="fillMembers" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-members)"
                  stopOpacity={0.35}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-members)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent indicator="dot" />}
            />
            <Area
              dataKey="members"
              type="natural"
              fill="url(#fillMembers)"
              stroke="var(--color-members)"
              strokeWidth={1.5}
              stackId="a"
              animationDuration={300}
            />
            <Area
              dataKey="active"
              type="natural"
              fill="url(#fillActive)"
              stroke="var(--color-active)"
              strokeWidth={1.75}
              animationDuration={300}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
