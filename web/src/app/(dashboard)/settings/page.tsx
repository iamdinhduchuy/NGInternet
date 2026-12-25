'use client';

import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatVnd } from '@/lib/format';

export default function SettingsPage() {
  const { snapshot } = useFloorStore();

  return (
    <div className="space-y-6">
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle className="text-base">Machine Zones & Hourly Rates</CardTitle>
          <CardDescription>
            Configured hourly tariffs applied by the Rust billing engine (No Virtual Disk mode).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Zone Name</TableHead>
                <TableHead className="text-right">Hourly Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(snapshot?.groups ?? []).map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <Badge variant="outline">{g.code}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{g.name}</TableCell>
                  <TableCell className="text-right font-mono font-semibold">
                    {formatVnd(g.hourly_rate_vnd)} / h
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workstation Agent Endpoint</CardTitle>
          <CardDescription>
            Future C++ Windows workstation agents connect over TLS WebSocket to the Rust Core Server (`/ws/agent`).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Workstations never connect directly to PostgreSQL or hold Supabase{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-foreground">
              service_role
            </code>{' '}
            keys.
          </p>
          <p>
            To test a live workstation connection against this demo server, connect a WebSocket client to{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-foreground">
              ws://127.0.0.1:8080/ws/agent
            </code>{' '}
            and send{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-foreground">
              {`{"type":"AGENT_HELLO","payload":{"machine_code":"MAY-05","mac_address":"aa:bb:cc:00:01:05"}}`}
            </code>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
