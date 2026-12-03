import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ChartConfiguration, ChartData, Plugin } from 'chart.js';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  LucideAngularModule,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Warehouse
} from 'lucide-angular';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { EMPTY, catchError } from 'rxjs';
import { Inventory, Product } from '../../core/models/api.models';
import { AdminAnalyticsService, AdminOrderRow } from '../../core/services/admin-analytics.service';
import { InventoryService } from '../../core/services/inventory.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { LivePoller } from '../../core/utils/live-poller';
import { formatRelativeTime } from '../../core/utils/order-format.util';
import { OrderDetailsDrawerComponent } from '../../shared/components/order-details-drawer.component';
import {
  ButtonComponent,
  DrawerComponent,
  EmptyStateComponent,
  LiveIndicatorComponent,
  QuantityStepperComponent,
  SkeletonComponent,
  StatCardComponent,
  StatusPillComponent,
  StockBarComponent,
  ToastService
} from '../../shared/ui';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    RouterLinkActive,
    BaseChartDirective,
    LucideAngularModule,
    ButtonComponent,
    StatCardComponent,
    StatusPillComponent,
    StockBarComponent,
    SkeletonComponent,
    EmptyStateComponent,
    LiveIndicatorComponent,
    DrawerComponent,
    QuantityStepperComponent,
    OrderDetailsDrawerComponent
  ],
  providers: [provideCharts(withDefaultRegisterables())],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .ops-tabs {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px;
      background: #FAFAFA;
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      margin-bottom: var(--space-5);
    }

    .ops-tab {
      padding: 6px 14px;
      border-radius: 7px;
      font-size: var(--text-xs);
      font-weight: 600;
      color: var(--text-secondary);
      text-decoration: none;
      transition: background-color 150ms ease, color 150ms ease;
    }

    .ops-tab:hover {
      color: #111827;
      background: #F3F4F6;
      text-decoration: none;
    }

    .ops-tab.is-active {
      background: #111827;
      color: #FFFFFF;
    }
  `],
  template: `
    <div class="ops-tabs" role="navigation" aria-label="Admin operations">
      <a routerLink="/dashboard" routerLinkActive="is-active" class="ops-tab">Overview</a>
      <a routerLink="/admin/orders" routerLinkActive="is-active" class="ops-tab">Admin Orders</a>
      <a routerLink="/admin/inventory" routerLinkActive="is-active" class="ops-tab">Inventory Overview</a>
    </div>

    <div class="page-header">
      <div>
        <h1>Operations Dashboard</h1>
        <p class="subtitle">
          Live revenue, order throughput, and SKU inventory health across the platform.
        </p>
      </div>

      <div class="header-actions">
        <of-live-indicator [label]="poller.statusText()" [paused]="poller.isPaused()" />

        <button
          ofButton
          variant="secondary"
          size="sm"
          type="button"
          [loading]="refreshing()"
          (click)="manualRefresh()"
        >
          @if (!refreshing()) {
            <lucide-icon [img]="Icons.Refresh" [size]="14" aria-hidden="true" />
          }
          <span>Refresh</span>
        </button>

        <a ofButton variant="primary" size="sm" routerLink="/products">
          <lucide-icon [img]="Icons.Package" [size]="14" aria-hidden="true" />
          <span>Manage catalog</span>
        </a>
      </div>
    </div>

    @if (errorMessage()) {
      <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
    }

    <!-- KPI Row -->
    <section class="kpi-grid" aria-label="Key operational metrics">
      <of-stat-card
        label="Total revenue"
        [value]="(stats().totalRevenue | currency) ?? '$0.00'"
        [icon]="Icons.Dollar"
        tone="accent"
        [subtext]="stats().confirmedCount + ' confirmed orders'"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Orders today"
        [value]="stats().ordersToday"
        [icon]="Icons.Orders"
        tone="default"
        [subtext]="stats().pendingCount + ' currently pending'"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Confirmed rate"
        [value]="stats().confirmedRate + '%'"
        [icon]="Icons.Check"
        tone="success"
        [subtext]="stats().cancelledCount + ' cancelled'"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Low-stock items"
        [value]="stats().lowStockCount"
        [icon]="Icons.Alert"
        [tone]="stats().lowStockCount > 0 ? 'warning' : 'success'"
        [subtext]="'Below 5 units or unseeded'"
        [loading]="initialLoading()"
      />
    </section>

    <!-- Primary Charts Row -->
    <section class="dash-charts-grid" aria-label="Order analytics">
      <div class="card">
        <div class="chart-card-head">
          <div>
            <h2>Orders over time</h2>
            <p class="subtitle">7-day daily order volume</p>
          </div>
          <span class="sku-tag">Last 7 days</span>
        </div>

        @if (initialLoading()) {
          <of-skeleton width="100%" height="240px" radius="8px" />
        } @else if (isBrowser) {
          <div class="chart-box">
            <canvas
              baseChart
              [data]="ordersTrendData()"
              [options]="ordersTrendOptions"
              type="line"
            ></canvas>
          </div>
        }
      </div>

      <div class="card">
        <div class="chart-card-head">
          <div>
            <h2>Order status split</h2>
            <p class="subtitle">Fulfillment outcome ratio</p>
          </div>
          <span class="mono" style="color: var(--text-secondary);">{{ orders().length }} total</span>
        </div>

        @if (initialLoading()) {
          <of-skeleton width="100%" height="220px" radius="8px" />
        } @else if (orders().length === 0) {
          <of-empty-state
            [icon]="Icons.Trending"
            title="No order volume yet"
            description="Status distribution appears as soon as orders are submitted."
          />
        } @else if (isBrowser) {
          <div class="chart-box chart-box--sm">
            <canvas
              baseChart
              [data]="statusSplitData()"
              [options]="statusSplitOptions"
              [plugins]="[donutCenterPlugin]"
              type="doughnut"
            ></canvas>
          </div>
        }
      </div>
    </section>

    <!-- Top Products Chart + Low-Stock Alerts & Live Feed -->
    <section class="card" style="margin-bottom: var(--space-4);">
      <div class="chart-card-head">
        <div>
          <h2>Top-selling products</h2>
          <p class="subtitle">Ranked by total units ordered (excluding cancelled orders)</p>
        </div>
        <a routerLink="/products" style="display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs);">
          <span>Full catalog</span>
          <lucide-icon [img]="Icons.ArrowUpRight" [size]="13" aria-hidden="true" />
        </a>
      </div>

      @if (initialLoading()) {
        <of-skeleton width="100%" height="190px" radius="8px" />
      } @else if (topProductsRaw().labels.length === 0) {
        <of-empty-state
          [icon]="Icons.Package"
          title="No product sales recorded yet"
          description="Units ordered per SKU will rank here once orders are placed."
        />
      } @else if (isBrowser) {
        <div style="position: relative; height: 210px; width: 100%;">
          <canvas
            baseChart
            [data]="topProductsData()"
            [options]="topProductsOptions"
            type="bar"
          ></canvas>
        </div>
      }
    </section>

    <section class="dash-bottom-grid">
      <!-- Recent Orders Live Feed -->
      <div class="card table-card">
        <div style="display: flex; align-items: center; justify-content: space-between; padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--border-color);">
          <div>
            <h2 style="margin: 0; font-size: var(--text-md);">Recent orders live feed</h2>
            <p class="subtitle">Click any order to inspect its event timeline</p>
          </div>
          <a routerLink="/orders" style="display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs);">
            <span>View all</span>
            <lucide-icon [img]="Icons.ArrowUpRight" [size]="13" aria-hidden="true" />
          </a>
        </div>

        @if (initialLoading()) {
          <div style="padding: var(--space-4) var(--space-5); display: flex; flex-direction: column; gap: 12px;">
            <of-skeleton width="100%" height="28px" />
            <of-skeleton width="100%" height="28px" />
            <of-skeleton width="100%" height="28px" />
          </div>
        } @else if (recentOrders().length === 0) {
          <of-empty-state
            [icon]="Icons.Orders"
            title="No recent orders"
            description="New customer and test orders stream here automatically."
            actionLabel="Open orders"
            (action)="goToOrders()"
          />
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Product</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                @for (order of recentOrders(); track order.id) {
                  <tr
                    class="is-clickable"
                    tabindex="0"
                    (click)="openOrderDetails(order)"
                    (keydown.enter)="openOrderDetails(order)"
                    (keydown.space)="$event.preventDefault(); openOrderDetails(order)"
                  >
                    <td class="mono" style="font-weight: 600;">#{{ order.id }}</td>
                    <td>
                      <div style="font-weight: 600;">{{ productNameFor(order.sku) }}</div>
                      <div class="muted" style="font-size: 11.5px;">{{ order.customerEmail }}</div>
                    </td>
                    <td class="tabular-price">{{ order.totalPrice | currency }}</td>
                    <td><of-status-pill [status]="order.status" size="sm" /></td>
                    <td class="muted" [title]="(order.createdAt | date:'medium') ?? order.createdAt">
                      {{ relativeTime(order.createdAt) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Low-Stock Alerts Panel -->
      <div class="card table-card">
        <div style="display: flex; align-items: center; justify-content: space-between; padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--border-color);">
          <div>
            <h2 style="margin: 0; font-size: var(--text-md);">Low-stock alerts</h2>
            <p class="subtitle">SKUs below 5 available units</p>
          </div>
          <span class="status-pill" [class]="stats().lowStockCount > 0 ? 'status-pending' : 'status-confirmed'">
            {{ stats().lowStockCount }} flagged
          </span>
        </div>

        @if (initialLoading()) {
          <div style="padding: var(--space-4) var(--space-5); display: flex; flex-direction: column; gap: 12px;">
            <of-skeleton width="100%" height="32px" />
            <of-skeleton width="100%" height="32px" />
          </div>
        } @else if (stats().lowStockProducts.length === 0) {
          <of-empty-state
            [icon]="Icons.Check"
            title="Inventory levels healthy"
            description="Every catalog SKU currently has 5 or more available units."
          />
        } @else {
          <div style="display: flex; flex-direction: column;">
            @for (item of stats().lowStockProducts; track item.id) {
              @let inv = stockBySku()[item.sku];
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--border-color);">
                <div style="flex: 1; min-width: 0;">
                  <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                    <span style="font-weight: 600; font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                      {{ item.name }}
                    </span>
                    <span class="sku-tag">{{ item.sku }}</span>
                  </div>
                  <of-stock-bar
                    [available]="inv ? inv.availableQuantity : null"
                    [reserved]="inv?.reservedQuantity ?? 0"
                    [compact]="true"
                  />
                </div>

                <button
                  ofButton
                  variant="secondary"
                  size="sm"
                  type="button"
                  (click)="openQuickStockDrawer(item)"
                >
                  <lucide-icon [img]="Icons.Warehouse" [size]="13" aria-hidden="true" />
                  <span>Restock</span>
                </button>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <app-order-details-drawer
      [open]="detailsOpen()"
      (openChange)="detailsOpen.set($event)"
      [order]="selectedOrder()"
      [productName]="selectedOrder() ? productNameFor(selectedOrder()!.sku) : null"
      [customerEmail]="selectedOrder() ? selectedOrder()!.customerEmail : null"
    />

    <of-drawer
      [open]="stockDrawerOpen()"
      (openChange)="stockDrawerOpen.set($event)"
      title="Restock SKU"
      [subtitle]="stockTarget() ? stockTarget()!.name + ' (' + stockTarget()!.sku + ')' : null"
      size="sm"
    >
      @if (stockTarget(); as target) {
        @let currInv = stockBySku()[target.sku];
        <div style="padding: 14px; background: var(--bg-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-md);">
          <of-stock-bar
            [available]="currInv ? currInv.availableQuantity : null"
            [reserved]="currInv?.reservedQuantity ?? 0"
          />
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
          <div>
            <div style="font-size: var(--text-sm); font-weight: 600;">Add units</div>
            <div class="muted" style="font-size: 12px;">
              Projected available: {{ (currInv?.availableQuantity ?? 0) + restockQty() }}
            </div>
          </div>
          <of-quantity-stepper
            [value]="restockQty()"
            [min]="1"
            [max]="10000"
            (valueChange)="restockQty.set($event)"
          />
        </div>
      }

      <div drawer-footer style="display: flex; justify-content: flex-end; gap: 8px;">
        <button ofButton variant="secondary" type="button" (click)="stockDrawerOpen.set(false)">
          Cancel
        </button>
        <button
          ofButton
          variant="primary"
          type="button"
          [loading]="savingStock()"
          (click)="confirmRestock()"
        >
          Confirm restock
        </button>
      </div>
    </of-drawer>
  `
})
export class AdminDashboardComponent implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly orderService = inject(OrderService);
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly adminAnalytics = inject(AdminAnalyticsService);
  private readonly toast = inject(ToastService);

  readonly isBrowser = isPlatformBrowser(this.platformId);
  readonly poller = new LivePoller(this.platformId, this.destroyRef, 8000);

  readonly orders = signal<AdminOrderRow[]>([]);
  readonly products = signal<Product[]>([]);
  readonly stockBySku = signal<Record<string, Inventory>>({});
  readonly initialLoading = signal(true);
  readonly refreshing = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // Order detail drawer
  readonly detailsOpen = signal(false);
  readonly selectedOrder = signal<AdminOrderRow | null>(null);

  // Quick restock drawer
  readonly stockDrawerOpen = signal(false);
  readonly stockTarget = signal<Product | null>(null);
  readonly restockQty = signal(15);
  readonly savingStock = signal(false);

  readonly Icons = {
    Refresh: RefreshCw,
    Package,
    Dollar: DollarSign,
    Orders: ShoppingCart,
    Check: CheckCircle2,
    Alert: AlertTriangle,
    Clock,
    Trending: TrendingUp,
    ArrowUpRight,
    Warehouse
  };

  readonly productMap = computed(() => new Map(this.products().map((p) => [p.sku, p])));

  readonly stats = computed(() =>
    this.adminAnalytics.computeDashboardStats(this.orders(), this.products(), this.stockBySku())
  );

  readonly recentOrders = computed(() => this.orders().slice(0, 6));

  readonly topProductsRaw = computed(() =>
    this.adminAnalytics.buildTopSellingProducts(this.orders(), this.products(), 5)
  );

  readonly ordersTrendData = computed<ChartData<'line'>>(() => {
    const series = this.adminAnalytics.buildOrdersOverTimeSeries(this.orders(), 7);
    return {
      labels: series.labels,
      datasets: [
        {
          label: 'Orders',
          data: series.counts,
          borderColor: '#0F5E59',
          backgroundColor: 'rgba(15, 94, 89, 0.12)',
          borderWidth: 2.5,
          pointBackgroundColor: '#0F5E59',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 4,
          tension: 0,
          fill: 'origin'
        }
      ]
    };
  });

  readonly ordersTrendOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#5C5B57', font: { family: 'Plus Jakarta Sans', size: 11 } }
      },
      y: {
        min: 0,
        beginAtZero: true,
        ticks: {
          stepSize: 1,
          precision: 0,
          color: '#5C5B57',
          font: { family: 'JetBrains Mono', size: 11 }
        },
        grid: { color: '#EFECE6' }
      }
    }
  };

  readonly donutCenterPlugin: Plugin<'doughnut'> = {
    id: 'spDonutCenter',
    afterDraw: (chart) => {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const values = (chart.data.datasets[0]?.data ?? []) as number[];
      const total = values.reduce((sum, v) => sum + (Number(v) || 0), 0);
      const centerX = (chartArea.left + chartArea.right) / 2;
      const centerY = (chartArea.top + chartArea.bottom) / 2;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = '#141413';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(String(total), centerX, centerY - 8);

      ctx.fillStyle = '#5C5B57';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(total === 1 ? 'order' : 'orders', centerX, centerY + 12);
      ctx.restore();
    }
  };

  readonly statusSplitData = computed<ChartData<'doughnut'>>(() => {
    const s = this.stats();
    return {
      labels: ['Confirmed', 'Pending', 'Cancelled'],
      datasets: [
        {
          data: [s.confirmedCount, s.pendingCount, s.cancelledCount],
          backgroundColor: ['#166534', '#D97706', '#DC2626'],
          borderColor: '#FFFFFF',
          borderWidth: 2,
          hoverOffset: 4
        }
      ]
    };
  });

  readonly statusSplitOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '66%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 10,
          usePointStyle: true,
          padding: 14,
          color: '#141413',
          font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 },
          filter: (legendItem, data) => {
            const idx = legendItem.index ?? 0;
            const val = Number(data.datasets[0]?.data[idx] ?? 0);
            return val > 0;
          }
        }
      }
    }
  };

  readonly topProductsData = computed<ChartData<'bar'>>(() => {
    const raw = this.topProductsRaw();
    return {
      labels: raw.labels,
      datasets: [
        {
          label: 'Units ordered',
          data: raw.units,
          backgroundColor: '#0F5E59',
          borderRadius: 6,
          barThickness: 20
        }
      ]
    };
  });

  readonly topProductsOptions: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { precision: 0, color: '#5C5B57', font: { family: 'JetBrains Mono', size: 11 } },
        grid: { color: '#EFECE6' }
      },
      y: {
        grid: { display: false },
        ticks: { color: '#141413', font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 } }
      }
    }
  };

  ngOnInit(): void {
    this.poller.start((isManual) => {
      this.loadDashboardData(isManual);
    });
  }

  manualRefresh(): void {
    this.poller.triggerNow();
  }

  private loadDashboardData(showSpinner: boolean): void {
    if (showSpinner && !this.initialLoading()) {
      this.refreshing.set(true);
    }
    this.errorMessage.set(null);

    this.productService
      .getAllProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.products.set(items);
        },
        error: (err) => {
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load catalog metrics'));
        }
      });

    this.inventoryService
      .getAllInventory()
      .pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef))
      .subscribe((inventories) => {
        const map: Record<string, Inventory> = {};
        for (const inv of inventories) {
          map[inv.sku] = inv;
        }
        this.stockBySku.set(map);
      });

    this.orderService
      .getAllOrdersAdmin()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          const sorted = [...list].sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id
          );
          this.orders.set(this.adminAnalytics.enrichAdminOrders(sorted));
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.poller.markUpdated();
        },
        error: (err) => {
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load order analytics'));
        }
      });
  }

  productNameFor(sku: string): string {
    return this.productMap().get(sku)?.name ?? sku;
  }

  relativeTime(iso: string): string {
    return formatRelativeTime(iso);
  }

  openOrderDetails(order: AdminOrderRow): void {
    this.selectedOrder.set(order);
    this.detailsOpen.set(true);
  }

  goToOrders(): void {
    this.router.navigate(['/orders']);
  }

  openQuickStockDrawer(product: Product): void {
    this.stockTarget.set(product);
    this.restockQty.set(15);
    this.stockDrawerOpen.set(true);
  }

  confirmRestock(): void {
    const target = this.stockTarget();
    const qty = this.restockQty();
    if (!target || qty < 1 || this.savingStock()) return;

    this.savingStock.set(true);
    this.inventoryService.addStock({ sku: target.sku, quantity: qty }).subscribe({
      next: (inv) => {
        this.savingStock.set(false);
        this.stockDrawerOpen.set(false);
        this.stockBySku.update((curr) => ({ ...curr, [inv.sku]: inv }));
        this.toast.success(
          'Inventory replenished',
          `${target.sku} now has ${inv.availableQuantity} available units.`
        );
      },
      error: (err) => {
        this.savingStock.set(false);
        this.toast.error('Restock failed', extractErrorMessage(err, 'Unable to update stock'));
      }
    });
  }
}
