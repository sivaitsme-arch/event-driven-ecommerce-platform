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
import { ActivatedRoute } from '@angular/router';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Download,
  LucideAngularModule,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  XCircle
} from 'lucide-angular';
import { EMPTY, Subscription, catchError } from 'rxjs';
import { Inventory, Order, OrderStatus, Product } from '../../core/models/api.models';
import { AdminAnalyticsService, AdminOrderRow } from '../../core/services/admin-analytics.service';
import { AuthService } from '../../core/services/auth.service';
import { InventoryService } from '../../core/services/inventory.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { LivePoller } from '../../core/utils/live-poller';
import { formatRelativeTime, mapFailureReason } from '../../core/utils/order-format.util';
import { DeliveryProgressComponent } from '../../shared/components/delivery-progress.component';
import { OrderChatDrawerComponent } from '../../shared/components/order-chat-drawer.component';
import { OrderDetailsDrawerComponent } from '../../shared/components/order-details-drawer.component';
import { PlaceOrderDrawerComponent } from '../../shared/components/place-order-drawer.component';
import {
  ButtonComponent,
  EmptyStateComponent,
  LiveIndicatorComponent,
  SkeletonComponent,
  StatCardComponent,
  StatusPillComponent,
  ToastService
} from '../../shared/ui';

type StatusFilter = 'ALL' | OrderStatus;

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    LucideAngularModule,
    ButtonComponent,
    StatCardComponent,
    StatusPillComponent,
    SkeletonComponent,
    EmptyStateComponent,
    LiveIndicatorComponent,
    PlaceOrderDrawerComponent,
    OrderDetailsDrawerComponent,
    OrderChatDrawerComponent,
    DeliveryProgressComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header">
      <div>
        <h1>{{ authService.isAdmin() ? 'Order Operations' : 'Your Orders' }}</h1>
        <p class="subtitle">
          {{
            authService.isAdmin()
              ? 'Monitor order fulfillment events, inspect failures, and export order logs.'
              : 'Place orders from the live catalog and watch inventory reservations settle.'
          }}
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

        @if (authService.isAdmin()) {
          <button
            ofButton
            variant="secondary"
            size="sm"
            type="button"
            [disabled]="filteredOrders().length === 0"
            (click)="exportCsv()"
          >
            <lucide-icon [img]="Icons.Download" [size]="14" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        }

        <button ofButton variant="primary" size="sm" type="button" (click)="openNewOrderDrawer()">
          <lucide-icon [img]="Icons.Plus" [size]="15" aria-hidden="true" />
          <span>New order</span>
        </button>
      </div>
    </div>

    <!-- Summary StatCards -->
    <section class="kpi-grid" aria-label="Order summary">
      <of-stat-card
        label="Total orders"
        [value]="orders().length"
        [icon]="Icons.Bag"
        tone="accent"
        [subtext]="pendingCount() > 0 ? pendingCount() + ' processing' : 'All settled'"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Confirmed"
        [value]="confirmedCount()"
        [icon]="Icons.Check"
        tone="success"
        [subtext]="confirmedRate() + '% confirmation rate'"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Cancelled"
        [value]="cancelledCount()"
        [icon]="Icons.Cancelled"
        tone="danger"
        subtext="Released back to stock"
        [loading]="initialLoading()"
      />
      <of-stat-card
        [label]="authService.isAdmin() ? 'Confirmed value' : 'Total spent'"
        [value]="(totalSpent() | currency) ?? '$0.00'"
        [icon]="Icons.Dollar"
        tone="default"
        subtext="Confirmed orders only"
        [loading]="initialLoading()"
      />
    </section>

    @if (polling() && trackedOrder(); as activeOrder) {
      <div class="polling-bar" role="status" aria-live="polite">
        <span class="polling-left">
          <span class="spinner-dot" aria-hidden="true"></span>
          <span>
            Order <span class="mono">#{{ activeOrder.id }}</span> ({{ productNameFor(activeOrder.sku) }}) is awaiting inventory reservation...
          </span>
        </span>
        <of-status-pill [status]="activeOrder.status" size="sm" />
      </div>
    }

    @if (errorMessage()) {
      <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
    }

    <div class="toolbar-panel">
      <div class="toolbar-left">
        <div class="chip-group" role="tablist" aria-label="Order status filter">
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="statusFilter() === 'ALL'"
            [attr.aria-selected]="statusFilter() === 'ALL'"
            (click)="setStatusFilter('ALL')"
          >
            <span>All</span>
            <span class="chip-count">{{ orders().length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="statusFilter() === 'CONFIRMED'"
            [attr.aria-selected]="statusFilter() === 'CONFIRMED'"
            (click)="setStatusFilter('CONFIRMED')"
          >
            <span>Confirmed</span>
            <span class="chip-count">{{ confirmedCount() }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="statusFilter() === 'PENDING'"
            [attr.aria-selected]="statusFilter() === 'PENDING'"
            (click)="setStatusFilter('PENDING')"
          >
            <span>Pending</span>
            <span class="chip-count">{{ pendingCount() }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="statusFilter() === 'CANCELLED'"
            [attr.aria-selected]="statusFilter() === 'CANCELLED'"
            (click)="setStatusFilter('CANCELLED')"
          >
            <span>Cancelled</span>
            <span class="chip-count">{{ cancelledCount() }}</span>
          </button>
        </div>

        <div class="search-box">
          <span class="search-box-icon" aria-hidden="true">
            <lucide-icon [img]="Icons.Search" [size]="15" />
          </span>
          <input
            type="search"
            class="search-box-input"
            placeholder="Search by order #, SKU, or product..."
            aria-label="Search orders"
            [value]="searchQuery()"
            (input)="onSearchChange($any($event.target).value)"
          />
        </div>
      </div>

      @if (authService.isAdmin()) {
        <div class="toolbar-right">
          <div class="date-filter-group">
            <input
              type="date"
              class="date-input"
              aria-label="From date"
              [value]="dateFrom()"
              (change)="onDateFromChange($any($event.target).value)"
            />
            <span class="muted" style="font-size: 12px;">to</span>
            <input
              type="date"
              class="date-input"
              aria-label="To date"
              [value]="dateTo()"
              (change)="onDateToChange($any($event.target).value)"
            />
          </div>
          @if (dateFrom() || dateTo()) {
            <button ofButton variant="ghost" size="sm" type="button" (click)="clearDates()">
              Clear dates
            </button>
          }
        </div>
      }
    </div>

    <section class="card table-card">
      @if (initialLoading()) {
        <div class="table-wrap">
          <table>
            <tbody>
              @for (item of skeletonRows; track item) {
                <tr>
                  <td><of-skeleton width="56px" height="16px" /></td>
                  <td><of-skeleton width="180px" height="18px" /></td>
                  <td><of-skeleton width="36px" height="16px" /></td>
                  <td><of-skeleton width="76px" height="16px" /></td>
                  <td><of-skeleton width="92px" height="22px" /></td>
                  <td><of-skeleton width="90px" height="14px" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else if (filteredOrders().length === 0) {
        <of-empty-state
          [icon]="Icons.Bag"
          [title]="hasFilters() ? 'No matching orders' : 'No orders placed yet'"
          [description]="
            hasFilters()
              ? 'Try clearing your status filter, search query, or date range.'
              : 'Place your first order from the catalog to track inventory reservation in real time.'
          "
          [actionLabel]="hasFilters() ? 'Reset filters' : 'New order'"
          (action)="hasFilters() ? resetFilters() : openNewOrderDrawer()"
        />
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Product</th>
                @if (authService.isAdmin()) {
                  <th>Customer</th>
                }
                <th>Qty</th>
                <th>Total</th>
                <th>Status</th>
                <th>Delivery Progress</th>
                <th>Created</th>
                <th>Support</th>
              </tr>
            </thead>
            <tbody>
              @for (order of pagedOrders(); track order.id) {
                <tr
                  class="is-clickable"
                  tabindex="0"
                  [attr.aria-label]="'Inspect order #' + order.id"
                  (click)="openDetails(order)"
                  (keydown.enter)="openDetails(order)"
                  (keydown.space)="$event.preventDefault(); openDetails(order)"
                >
                  <td class="mono" style="font-weight: 600;">#{{ order.id }}</td>
                  <td>
                    <div style="display: flex; flex-direction: column; gap: 3px;">
                      <span style="font-weight: 600; color: var(--text-primary);">
                        {{ productNameFor(order.sku) }}
                      </span>
                      <span class="sku-tag" style="width: fit-content;">{{ order.sku }}</span>
                    </div>
                  </td>
                  @if (authService.isAdmin()) {
                    <td style="font-size: 12.5px; color: var(--text-secondary);">
                      {{ order.customerEmail }}
                    </td>
                  }
                  <td class="mono">{{ order.quantity }}</td>
                  <td class="tabular-price">{{ order.totalPrice | currency }}</td>
                  <td>
                    <of-status-pill [status]="order.status" size="sm" />
                  </td>
                  <td style="min-width: 260px;">
                    @if (order.status === 'CONFIRMED') {
                      <app-delivery-progress
                        [status]="order.deliveryStatus || 'PROCESSING'"
                        [compact]="true"
                      />
                    } @else if (order.status === 'PENDING') {
                      <span class="muted" style="font-size: 12px;">Awaiting stock confirmation</span>
                    } @else {
                      <span class="muted" style="font-size: 12px;">Cancelled</span>
                    }
                  </td>
                  <td>
                    <span
                      class="muted"
                      style="font-size: 12.5px;"
                      [title]="(order.createdAt | date:'medium') ?? order.createdAt"
                    >
                      {{ relativeTime(order.createdAt) }}
                    </span>
                  </td>
                  <td (click)="$event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">
                    <button
                      ofButton
                      variant="secondary"
                      size="sm"
                      type="button"
                      (click)="openChat(order)"
                    >
                      <lucide-icon [img]="Icons.Chat" [size]="13" aria-hidden="true" />
                      <span>Support Chat</span>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="pagination-bar">
          <span>
            Showing {{ pageStart() }}–{{ pageEnd() }} of {{ filteredOrders().length }} orders
          </span>
          <div class="pagination-controls">
            <button
              ofButton
              variant="secondary"
              size="sm"
              type="button"
              [disabled]="currentPage() <= 1"
              (click)="prevPage()"
            >
              <lucide-icon [img]="Icons.Prev" [size]="14" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span class="mono" style="padding: 0 6px;">
              Page {{ currentPage() }} / {{ totalPages() }}
            </span>
            <button
              ofButton
              variant="secondary"
              size="sm"
              type="button"
              [disabled]="currentPage() >= totalPages()"
              (click)="nextPage()"
            >
              <span>Next</span>
              <lucide-icon [img]="Icons.Next" [size]="14" aria-hidden="true" />
            </button>
          </div>
        </div>
      }
    </section>

    <app-place-order-drawer
      [open]="newOrderDrawerOpen()"
      (openChange)="newOrderDrawerOpen.set($event)"
      [products]="products()"
      [stockBySku]="stockBySku()"
      [initialProduct]="preselectedProduct()"
      [allowProductPick]="true"
      (orderPlaced)="onOrderPlaced($event)"
    />

    <app-order-details-drawer
      [open]="detailsOpen()"
      (openChange)="detailsOpen.set($event)"
      [order]="selectedOrder()"
      [productName]="selectedOrder() ? productNameFor(selectedOrder()!.sku) : null"
      [customerEmail]="authService.isAdmin() && selectedOrder() ? selectedOrder()!.customerEmail : null"
      (openChat)="openChat($event)"
    />

    <app-order-chat-drawer
      [open]="chatOpen()"
      (openChange)="chatOpen.set($event)"
      [order]="chatOrder()"
      [productName]="chatOrder() ? productNameFor(chatOrder()!.sku) : null"
    />
  `
})
export class OrdersComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly orderService = inject(OrderService);
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly adminAnalytics = inject(AdminAnalyticsService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly poller = new LivePoller(this.platformId, this.destroyRef, 8000);
  private pollSub: Subscription | null = null;
  private pendingQuerySku: string | null = null;

  readonly orders = signal<AdminOrderRow[]>([]);
  readonly products = signal<Product[]>([]);
  readonly stockBySku = signal<Record<string, Inventory>>({});
  readonly trackedOrder = signal<Order | null>(null);

  readonly initialLoading = signal(true);
  readonly refreshing = signal(false);
  readonly polling = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // Filters & Pagination
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly searchQuery = signal('');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = 8;

  // Drawers
  readonly newOrderDrawerOpen = signal(false);
  readonly preselectedProduct = signal<Product | null>(null);
  readonly detailsOpen = signal(false);
  readonly selectedOrder = signal<AdminOrderRow | null>(null);
  readonly chatOpen = signal(false);
  readonly chatOrder = signal<Order | null>(null);

  readonly skeletonRows = [1, 2, 3, 4, 5];

  readonly Icons = {
    Refresh: RefreshCw,
    Plus,
    Search,
    Download,
    Chat: MessageSquare,
    Bag: ShoppingBag,
    Check: CheckCircle2,
    Clock,
    Cancelled: XCircle,
    Dollar: DollarSign,
    Prev: ChevronLeft,
    Next: ChevronRight
  };

  readonly productMap = computed(() => new Map(this.products().map((p) => [p.sku, p])));

  readonly confirmedCount = computed(
    () => this.orders().filter((o) => o.status === 'CONFIRMED').length
  );

  readonly pendingCount = computed(
    () => this.orders().filter((o) => o.status === 'PENDING').length
  );

  readonly cancelledCount = computed(
    () => this.orders().filter((o) => o.status === 'CANCELLED').length
  );

  readonly confirmedRate = computed(() => {
    const settled = this.confirmedCount() + this.cancelledCount();
    return settled > 0 ? Math.round((this.confirmedCount() / settled) * 100) : 100;
  });

  readonly totalSpent = computed(() =>
    this.orders()
      .filter((o) => o.status === 'CONFIRMED')
      .reduce((sum, o) => sum + (o.totalPrice || 0), 0)
  );

  readonly hasFilters = computed(
    () =>
      this.statusFilter() !== 'ALL' ||
      this.searchQuery().trim().length > 0 ||
      !!this.dateFrom() ||
      !!this.dateTo()
  );

  readonly filteredOrders = computed(() => {
    const status = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();
    const from = this.dateFrom();
    const to = this.dateTo();
    const pMap = this.productMap();

    return this.orders().filter((o) => {
      if (status !== 'ALL' && o.status !== status) return false;

      if (q) {
        const prodName = pMap.get(o.sku)?.name.toLowerCase() ?? '';
        const matches =
          String(o.id).includes(q) ||
          o.sku.toLowerCase().includes(q) ||
          prodName.includes(q) ||
          o.customerEmail.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (from || to) {
        const day = o.createdAt?.slice(0, 10) ?? '';
        if (from && day < from) return false;
        if (to && day > to) return false;
      }

      return true;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOrders().length / this.pageSize))
  );

  readonly pagedOrders = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    const start = (page - 1) * this.pageSize;
    return this.filteredOrders().slice(start, start + this.pageSize);
  });

  readonly pageStart = computed(() =>
    this.filteredOrders().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize + 1
  );

  readonly pageEnd = computed(() =>
    Math.min(this.filteredOrders().length, this.currentPage() * this.pageSize)
  );

  ngOnInit(): void {
    this.pendingQuerySku = this.route.snapshot.queryParamMap.get('sku');
    this.loadCatalog();
    this.poller.start((isManual) => {
      this.fetchOrders(isManual);
    });
  }

  manualRefresh(): void {
    this.loadCatalog();
    this.poller.triggerNow();
  }

  private loadCatalog(): void {
    this.productService
      .getAllProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.products.set(items);
          for (const item of items) {
            this.inventoryService
              .getStockBySku(item.sku)
              .pipe(
                catchError(() => EMPTY),
                takeUntilDestroyed(this.destroyRef)
              )
              .subscribe((inv) => {
                this.stockBySku.update((curr) => ({ ...curr, [inv.sku]: inv }));
              });
          }

          if (this.pendingQuerySku) {
            const match = items.find((p) => p.sku === this.pendingQuerySku) ?? null;
            this.pendingQuerySku = null;
            if (match) {
              this.preselectedProduct.set(match);
              this.newOrderDrawerOpen.set(true);
            }
          }
        },
        error: () => {}
      });
  }

  private fetchOrders(showSpinner: boolean): void {
    if (showSpinner && this.orders().length > 0) {
      this.refreshing.set(true);
    }
    this.errorMessage.set(null);

    const orders$ = this.authService.isAdmin()
      ? this.orderService.getAllOrdersAdmin()
      : this.orderService.getMyOrders();

    orders$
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

          const activeSelected = this.selectedOrder();
          if (activeSelected) {
            const refreshed = this.orders().find((o) => o.id === activeSelected.id);
            if (refreshed) this.selectedOrder.set(refreshed);
          }

          const pending = sorted.find((o) => o.status === 'PENDING');
          if (pending && !this.polling()) {
            this.trackOrder(pending.id);
          }
        },
        error: (err) => {
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load orders'));
        }
      });
  }

  productNameFor(sku: string): string {
    return this.productMap().get(sku)?.name ?? sku;
  }

  relativeTime(iso: string): string {
    return formatRelativeTime(iso);
  }

  setStatusFilter(status: StatusFilter): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
    this.currentPage.set(1);
  }

  onDateFromChange(val: string): void {
    this.dateFrom.set(val);
    this.currentPage.set(1);
  }

  onDateToChange(val: string): void {
    this.dateTo.set(val);
    this.currentPage.set(1);
  }

  clearDates(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.currentPage.set(1);
  }

  resetFilters(): void {
    this.statusFilter.set('ALL');
    this.searchQuery.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.currentPage.set(1);
  }

  prevPage(): void {
    this.currentPage.update((p) => Math.max(1, p - 1));
  }

  nextPage(): void {
    this.currentPage.update((p) => Math.min(this.totalPages(), p + 1));
  }

  openNewOrderDrawer(): void {
    this.preselectedProduct.set(null);
    this.newOrderDrawerOpen.set(true);
  }

  openDetails(order: AdminOrderRow): void {
    this.selectedOrder.set(order);
    this.detailsOpen.set(true);
  }

  openChat(order: Order): void {
    this.chatOrder.set(order);
    this.chatOpen.set(true);
  }

  onOrderPlaced(created: Order): void {
    const [enriched] = this.adminAnalytics.enrichAdminOrders([created]);
    this.trackedOrder.set(created);
    this.orders.update((curr) => [enriched, ...curr]);
    this.trackOrder(created.id);
  }

  trackOrder(orderId: number): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.pollSub?.unsubscribe();
    this.polling.set(true);

    this.pollSub = this.orderService
      .pollOrderStatus(orderId, 1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (order) => {
          this.trackedOrder.set(order);
          const [enriched] = this.adminAnalytics.enrichAdminOrders([order]);
          this.orders.update((curr) => {
            const exists = curr.some((o) => o.id === order.id);
            return exists ? curr.map((o) => (o.id === order.id ? enriched : o)) : [enriched, ...curr];
          });

          if (this.selectedOrder()?.id === order.id) {
            this.selectedOrder.set(enriched);
          }

          if (order.status !== 'PENDING') {
            this.polling.set(false);
            this.loadCatalog();
            if (order.status === 'CONFIRMED') {
              this.toast.success(
                `Order #${order.id} confirmed`,
                `${this.productNameFor(order.sku)} inventory reserved.`
              );
            } else if (order.status === 'CANCELLED') {
              const info = mapFailureReason(order.failureReason);
              this.toast.error(`Order #${order.id} cancelled`, info.friendly);
            }
          }
        },
        error: (err) => {
          this.polling.set(false);
          this.toast.error('Order status check failed', extractErrorMessage(err));
        },
        complete: () => {
          this.polling.set(false);
        }
      });
  }

  exportCsv(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const rows = this.filteredOrders();
    const header = ['OrderId', 'SKU', 'Product', 'CustomerEmail', 'Quantity', 'TotalPrice', 'Status', 'FailureReason', 'CreatedAt'];
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = [
      header.join(','),
      ...rows.map((o) =>
        [
          o.id,
          o.sku,
          this.productNameFor(o.sku),
          o.customerEmail,
          o.quantity,
          o.totalPrice,
          o.status,
          o.failureReason ?? '',
          o.createdAt
        ]
          .map(escape)
          .join(',')
      )
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockpulse-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    this.toast.success('CSV exported', `Exported ${rows.length} order record(s).`);
  }
}
