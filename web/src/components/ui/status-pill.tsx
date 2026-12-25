import {
  AlertCircle,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { MachineStatus, OrderStatus, ShiftStatus } from '@/types/nginternet';

/**
 * Monochrome shadcn/ui dashboard-01 status badge: neutral outline container
 * with muted text and a subtle icon indicator so color never overwhelms the UI.
 */
export function MachineStatusPill({ status }: { status: MachineStatus }) {
  switch (status) {
    case 'IN_USE':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <CheckCircle2 className="size-3 fill-emerald-500 text-background dark:fill-emerald-400" />
          In Use
        </Badge>
      );
    case 'LOCKED':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <Circle className="size-2.5 text-muted-foreground" />
          Available
        </Badge>
      );
    case 'OFFLINE':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground/70 whitespace-nowrap"
        >
          <CircleDashed className="size-3 text-muted-foreground/60" />
          Offline
        </Badge>
      );
    case 'DISCONNECTED':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <AlertCircle className="size-3 text-amber-500" />
          Disconnected
        </Badge>
      );
    case 'MAINTENANCE':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <Wrench className="size-3 text-muted-foreground" />
          Maintenance
        </Badge>
      );
  }
}

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'DELIVERED':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <CheckCircle2 className="size-3 fill-emerald-500 text-background dark:fill-emerald-400" />
          Delivered
        </Badge>
      );
    case 'PREPARING':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
        >
          <Clock className="size-3 text-foreground" />
          Preparing
        </Badge>
      );
    case 'PENDING':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-foreground whitespace-nowrap"
        >
          <CircleDashed className="size-3 text-muted-foreground" />
          Pending
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge
          variant="outline"
          className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground/60 whitespace-nowrap"
        >
          <Circle className="size-2.5 text-muted-foreground/50" />
          Cancelled
        </Badge>
      );
  }
}

export function ShiftStatusPill({ status }: { status: ShiftStatus }) {
  return (
    <Badge
      variant="outline"
      className="gap-1.5 px-2 py-0.5 font-normal text-muted-foreground whitespace-nowrap"
    >
      {status === 'OPEN' ? (
        <CheckCircle2 className="size-3 fill-emerald-500 text-background dark:fill-emerald-400" />
      ) : (
        <Circle className="size-2.5 text-muted-foreground/60" />
      )}
      {status === 'OPEN' ? 'Open' : 'Closed'}
    </Badge>
  );
}
