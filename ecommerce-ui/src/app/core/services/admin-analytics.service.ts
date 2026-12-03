import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { Inventory, Order, Product } from '../models/api.models';

export interface AdminOrderRow extends Order {
  customerEmail: string;
  isDerivedEmail: boolean;
}

/**
 * Adapter service for admin-only derived views and client-side enrichments
 * where the backend microservice API does not yet expose dedicated endpoints:
 * - Customer email resolution (OrderResponse only includes userId; GET /api/v1/orders/my
 *   scopes to the authenticated user).
 * - Aggregated dashboard KPIs and time-series metrics derived from live orders,
 *   products, and inventory responses.
 *
 * Replace these helpers with real API calls when admin-wide order/user endpoints
 * are added to order-service / auth-service.
 */
@Injectable({ providedIn: 'root' })
export class AdminAnalyticsService {
  private readonly authService = inject(AuthService);

  resolveCustomerEmail(userId: number): { email: string; isDerived: boolean } {
    const current = this.authService.user();
    if (current && current.userId === userId) {
      return { email: current.email, isDerived: false };
    }
    return {
      email: `user-${userId}@customer.stockpulse.local`,
      isDerived: true
    };
  }

  enrichAdminOrders(orders: Order[]): AdminOrderRow[] {
    return orders.map((order) => {
      if (order.userEmail && order.userEmail.trim().length > 0) {
        return {
          ...order,
          customerEmail: order.userEmail,
          isDerivedEmail: false
        };
      }
      const resolved = this.resolveCustomerEmail(order.userId);
      return {
        ...order,
        customerEmail: resolved.email,
        isDerivedEmail: resolved.isDerived
      };
    });
  }

  computeDashboardStats(
    orders: Order[],
    products: Product[],
    stockBySku: Record<string, Inventory>
  ) {
    const confirmedOrders = orders.filter((o) => o.status === 'CONFIRMED');
    const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED');
    const pendingOrders = orders.filter((o) => o.status === 'PENDING');

    const totalRevenue = confirmedOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const ordersToday = orders.filter((o) => o.createdAt?.slice(0, 10) === todayStr).length;

    const settledCount = confirmedOrders.length + cancelledOrders.length;
    const confirmedRate =
      settledCount > 0 ? Math.round((confirmedOrders.length / settledCount) * 100) : 100;

    const lowStockProducts = products.filter((p) => {
      const inv = stockBySku[p.sku];
      return !inv || inv.availableQuantity < 5;
    });

    return {
      totalRevenue,
      ordersToday,
      confirmedRate,
      lowStockCount: lowStockProducts.length,
      confirmedCount: confirmedOrders.length,
      pendingCount: pendingOrders.length,
      cancelledCount: cancelledOrders.length,
      lowStockProducts
    };
  }

  buildOrdersOverTimeSeries(orders: Order[], days = 7): { labels: string[]; counts: number[]; revenue: number[] } {
    const labels: string[] = [];
    const counts: number[] = [];
    const revenue: number[] = [];

    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const dayOrders = orders.filter((o) => o.createdAt?.slice(0, 10) === isoDay);

      labels.push(label);
      counts.push(dayOrders.length);
      revenue.push(
        dayOrders
          .filter((o) => o.status === 'CONFIRMED')
          .reduce((sum, o) => sum + (o.totalPrice || 0), 0)
      );
    }

    return { labels, counts, revenue };
  }

  buildTopSellingProducts(
    orders: Order[],
    products: Product[],
    limit = 5
  ): { labels: string[]; units: number[] } {
    const unitsBySku = new Map<string, number>();
    for (const o of orders) {
      if (o.status !== 'CANCELLED') {
        unitsBySku.set(o.sku, (unitsBySku.get(o.sku) ?? 0) + o.quantity);
      }
    }

    const sorted = Array.from(unitsBySku.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    const nameMap = new Map(products.map((p) => [p.sku, p.name]));
    return {
      labels: sorted.map(([sku]) => nameMap.get(sku) ?? sku),
      units: sorted.map(([, units]) => units)
    };
  }
}
