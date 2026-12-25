'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Check, ChefHat, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OrderStatusPill } from '@/components/ui/status-pill';
import { useFloorStore } from '@/components/providers/floor-store-provider';
import { formatTimeShort, formatVnd } from '@/lib/format';
import { rustApi } from '@/lib/rust-api';
import type { OrderStatus, PaymentMethod } from '@/types/nginternet';

export default function OrdersPage() {
  const { snapshot } = useFloorStore();
  const [cart, setCart] = React.useState<Record<string, number>>({});
  const [selectedMachineId, setSelectedMachineId] = React.useState('COUNTER');
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>('CASH');
  const [note, setNote] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const products = snapshot?.products ?? [];
  const orders = snapshot?.orders ?? [];
  const inUseMachines = (snapshot?.machines ?? []).filter(
    (m) => m.status === 'IN_USE'
  );

  const addToCart = (productId: string) => {
    setCart((prev) => ({ ...prev, [productId]: (prev[productId] ?? 0) + 1 }));
  };

  const adjustQty = (productId: string, delta: number) => {
    setCart((prev) => {
      const next = (prev[productId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const cartEntries = Object.entries(cart)
    .map(([pid, qty]) => {
      const product = products.find((p) => p.id === pid);
      return product ? { product, qty } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const cartTotal = cartEntries.reduce(
    (acc, item) => acc + item.product.price_vnd * item.qty,
    0
  );

  const submitOrder = async () => {
    if (cartEntries.length === 0) return;
    setSubmitting(true);
    try {
      await rustApi.createOrder({
        machine_id: selectedMachineId === 'COUNTER' ? null : selectedMachineId,
        payment_method: paymentMethod,
        items: cartEntries.map((c) => ({
          product_id: c.product.id,
          qty: c.qty,
        })),
        note: note.trim() || undefined,
        idempotency_key: crypto.randomUUID(),
      });
      toast.success(`Placed F&B order (${formatVnd(cartTotal)})`);
      setCart({});
      setNote('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  const advanceOrder = async (orderId: string, status: OrderStatus) => {
    try {
      await rustApi.updateOrderStatus(orderId, status);
      toast.success(`Order updated to ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: F&B Product Catalog */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Menu & Inventory</h2>
          <Badge variant="outline">{products.length} items</Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {products.map((product) => (
            <Card
              key={product.id}
              size="sm"
              onClick={() => product.stock_qty > 0 && addToCart(product.id)}
              className="cursor-pointer transition-colors hover:bg-muted/30"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">
                    {product.name}
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                    {product.category}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  Stock: {product.stock_qty}
                </CardDescription>
              </CardHeader>
              <CardFooter className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-primary">
                  {formatVnd(product.price_vnd)}
                </span>
                <Button size="sm" variant="outline" disabled={product.stock_qty <= 0}>
                  <Plus className="mr-1 size-3.5" />
                  Add
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>

      {/* Right: POS Cart & Live Order Queue */}
      <div className="lg:col-span-5">
        <Tabs defaultValue="queue">
          <TabsList className="w-full">
            <TabsTrigger value="queue" className="flex-1">
              <ChefHat className="mr-1.5 size-4" />
              Live Queue ({orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length})
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex-1">
              <ShoppingCart className="mr-1.5 size-4" />
              POS Cart ({cartEntries.reduce((a, b) => a + b.qty, 0)})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="queue" className="mt-4 space-y-3">
            {orders.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No F&B orders yet.
                </CardContent>
              </Card>
            ) : (
              orders.map((order) => (
                <Card key={order.id} size="sm">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {order.machine_code ?? 'Walk-in Counter'}
                        </span>
                        <Badge variant="outline">{order.payment_method}</Badge>
                      </div>
                      <OrderStatusPill status={order.status} />
                    </div>
                    <CardDescription className="text-xs">
                      {formatTimeShort(order.created_at)}
                      {order.note ? ` · "${order.note}"` : ''}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>
                          {item.qty}x {item.product_name}
                        </span>
                        <span className="font-mono">
                          {formatVnd(item.unit_price_vnd * item.qty)}
                        </span>
                      </div>
                    ))}
                    <Separator className="my-2" />
                    <div className="flex items-center justify-between text-sm font-semibold">
                      <span>Total</span>
                      <span>{formatVnd(order.total_vnd)}</span>
                    </div>
                  </CardContent>
                  {(order.status === 'PENDING' || order.status === 'PREPARING') && (
                    <CardFooter className="gap-2">
                      {order.status === 'PENDING' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => void advanceOrder(order.id, 'PREPARING')}
                        >
                          Start Preparing
                        </Button>
                      )}
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => void advanceOrder(order.id, 'DELIVERED')}
                      >
                        <Check className="mr-1.5 size-3.5" />
                        Mark Delivered
                      </Button>
                    </CardFooter>
                  )}
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="pos" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">New Counter Order</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cartEntries.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Click items on the left menu to add to cart.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {cartEntries.map(({ product, qty }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="truncate pr-2">{product.name}</span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            onClick={() => adjustQty(product.id, -1)}
                          >
                            <Minus className="size-3" />
                          </Button>
                          <span className="w-6 text-center font-mono text-xs">
                            {qty}
                          </span>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            onClick={() => adjustQty(product.id, 1)}
                          >
                            <Plus className="size-3" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => adjustQty(product.id, -qty)}
                          >
                            <Trash2 className="size-3 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <Separator />

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Target PC</Label>
                    <Select
                      value={selectedMachineId}
                      onValueChange={(v) => setSelectedMachineId(v ?? 'COUNTER')}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="COUNTER">Counter (Walk-in)</SelectItem>
                        {inUseMachines.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Payment</Label>
                    <Select
                      value={paymentMethod}
                      onValueChange={(v) =>
                        setPaymentMethod((v as PaymentMethod) ?? 'CASH')
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CASH">CASH</SelectItem>
                        <SelectItem value="WALLET">MEMBER WALLET</SelectItem>
                        <SelectItem value="SESSION_TAB">SESSION TAB</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="order-note">Kitchen Note</Label>
                  <Input
                    id="order-note"
                    placeholder="No ice, extra egg..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </CardContent>
              <CardFooter className="flex items-center justify-between border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">Order Total</p>
                  <p className="text-lg font-bold">{formatVnd(cartTotal)}</p>
                </div>
                <Button
                  disabled={cartEntries.length === 0 || submitting}
                  onClick={() => void submitOrder()}
                >
                  {submitting ? 'Placing...' : 'Submit Order'}
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
