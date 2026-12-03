import { CurrencyPipe, DatePipe } from '@angular/common';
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
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideAngularModule,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  Truck
} from 'lucide-angular';
import { catchError, EMPTY } from 'rxjs';
import { DeliveryStatus, Order, OrderStatus, Product } from '../../core/models/api.models';
import { InventoryService } from '../../core/services/inventory.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { LivePoller } from '../../core/utils/live-poller';
import { formatRelativeTime } from '../../core/utils/order-format.util';
import { OrderChatDrawerComponent } from '../../shared/components/order-chat-drawer.component';
import { OrderDetailsDrawerComponent } from '../../shared/components/order-details-drawer.component';
import {
  ButtonComponent,
  EmptyStateComponent,
  LiveIndicatorComponent,
  SkeletonComponent,
  StatusPillComponent,
  ToastService
} from '../../shared/ui';

type AdminStatusFilter = 'ALL' | OrderStatus;

const DELIVERY_STAGE_OPTIONS: { value: Exclude<DeliveryStatus, 'NOT_STARTED'>; label: string }[] = [
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' }
];

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    RouterLinkActive,
    LucideAngularModule,
    ButtonComponent,
    StatusPillComponent,
    SkeletonComponent,
    EmptyStateComponent,
    LiveIndicatorComponent,
    OrderDetailsDrawerComponent,
    OrderChatDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ops-tabs" role="navigation" aria-label="Admin operations">
      <a routerLink="/dashboard" routerLinkActive="is-active" class="ops-tab">Overview</a>
      <a routerLink="/admin/orders" routerLinkActive="is-active" class="ops-tab">Admin Orders</a>
      <a routerLink="/admin/inventory" routerLinkActive="is-active" class="ops-tab">Inventory Overview</a>
    </div>

    <div class="page-header">
      <div>
        <h1>Admin Orders Management</h1>
        <p class="subtitle">
          Monitor every customer order across the platform and advance delivery fulfillment milestones.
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
      </div>
    </div>

    @if (errorMessage()) {
      <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
    }

    <div class="toolbar-panel">
      <div class="toolbar-left">
        <div class="chip-group" role="tablist" aria-label="Order status filter">
          @for (tab of statusTabs; track tab) {
            <button
              type="button"
              role="tab"
              class="filter-chip"
              [class.is-active]="statusFilter() === tab"
              [attr.aria-selected]="statusFilter() === tab"
              (click)="setStatusFilter(tab)"
            >
              <span>{{ tab }}</span>
            </button>
          }
        </div>

        <div class="search-box">
          <span class="search-box-icon" aria-hidden="true">
            <lucide-icon [img]="Icons.Search" [size]="15" />
          </span>
          <input
            type="search"
            class="search-box-input"
            placeholder="Filter by order #, email, user ID, or SKU..."
            aria-label="Filter admin orders"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>
      </div>

      <span class="result-count mono">
        {{ filteredOrders().length }} order(s)
      </span>
    </div>

    <section class="card table-card admin-surface">
      @if (initialLoading()) {
        <div class="table-wrap">
          <table>
            <tbody>
              @for (item of skeletonRows; track item) {
                <tr>
                  <td><of-skeleton width="52px" height="16px" /></td>
                  <td><of-skeleton width="170px" height="16px" /></td>
                  <td><of-skeleton width="110px" height="16px" /></td>
                  <td><of-skeleton width="36px" height="16px" /></td>
                  <td><of-skeleton width="70px" height="16px" /></td>
                  <td><of-skeleton width="88px" height="22px" /></td>
                  <td><of-skeleton width="100px" height="22px" /></td>
                  <td><of-skeleton width="190px" height="30px" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else if (filteredOrders().length === 0) {
        <of-empty-state
          [icon]="Icons.Orders"
          title="No orders found"
          [description]="
            statusFilter() !== 'ALL' || searchQuery().trim()
              ? 'No orders match the active filter criteria.'
              : 'Orders placed by customers will appear here.'
          "
          [actionLabel]="statusFilter() !== 'ALL' || searchQuery().trim() ? 'Clear filters' : null"
          (action)="clearFilters()"
        />
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>SKU</th>
                <th>Qty</th>
                <th>Total</th>
                <th>Order Status</th>
                <th>Delivery Status</th>
                <th>Fulfillment Action</th>
              </tr>
            </thead>
            <tbody>
              @for (order of filteredOrders(); track order.id) {
                <tr
                  class="is-clickable"
                  tabindex="0"
                  [attr.aria-label]="'Inspect order #' + order.id"
                  (click)="openDetails(order)"
                  (keydown.enter)="openDetails(order)"
                >
                  <td>
                    <div class="mono" style="font-weight: 600;">#{{ order.id }}</div>
                    <div class="muted" style="font-size: 11px;" [title]="(order.createdAt | date:'medium') ?? ''">
                      {{ relativeTime(order.createdAt) }}
                    </div>
                  </td>
                  <td>
                    <div class="customer-cell">
                      <span class="customer-email">{{ order.userEmail || ('Customer #' + order.userId) }}</span>
                      <span class="muted mono" style="font-size: 11px;">ID: {{ order.userId }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="sku-cell">
                      <span class="sku-tag">{{ order.sku }}</span>
                      @if (productNameFor(order.sku); as pName) {
                        <span class="muted" style="font-size: 11.5px;">{{ pName }}</span>
                      }
                    </div>
                  </td>
                  <td class="mono">{{ order.quantity }}</td>
                  <td class="tabular-price">{{ order.totalPrice | currency }}</td>
                  <td>
                    <of-status-pill [status]="order.status" size="sm" />
                  </td>
                  <td>
                    <of-status-pill [status]="order.deliveryStatus || 'NOT_STARTED'" size="sm" />
                  </td>
                  <td (click)="$event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">
                    <div class="actions-cluster">
                      @if (order.status === 'CONFIRMED') {
                        <div class="delivery-action-row">
                          <select
                            class="delivery-select"
                            [attr.aria-label]="'Delivery status for order #' + order.id"
                            [value]="selectedDeliveryFor(order)"
                            (change)="onDeliverySelectionChange(order.id, $any($event.target).value)"
                          >
                            @for (opt of deliveryOptions; track opt.value) {
                              <option [value]="opt.value" [selected]="selectedDeliveryFor(order) === opt.value">
                                {{ opt.label }}
                              </option>
                            }
                          </select>
                          <button
                            type="button"
                            class="admin-action-btn"
                            [disabled]="updatingOrderId() === order.id"
                            (click)="applyDeliveryStatus(order)"
                          >
                            <lucide-icon [img]="Icons.Truck" [size]="13" aria-hidden="true" />
                            <span>{{ updatingOrderId() === order.id ? 'Saving...' : 'Update' }}</span>
                          </button>
                        </div>
                      } @else if (order.status === 'PENDING') {
                        <span class="muted" style="font-size: 12px;">Awaiting confirmation</span>
                      } @else {
                        <span class="muted" style="font-size: 12px;">Cancelled</span>
                      }

                      <button
                        type="button"
                        class="chat-row-btn"
                        [attr.aria-label]="'Open support chat for order #' + order.id"
                        (click)="openChat(order)"
                      >
                        <lucide-icon [img]="Icons.Chat" [size]="13" aria-hidden="true" />
                        <span>Chat</span>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    <app-order-details-drawer
      [open]="detailsOpen()"
      (openChange)="detailsOpen.set($event)"
      [order]="selectedOrder()"
      [productName]="selectedOrder() ? (productNameFor(selectedOrder()!.sku) ?? selectedOrder()!.sku) : null"
      [customerEmail]="selectedOrder()?.userEmail ?? null"
      (openChat)="openChat($event)"
    />

    <app-order-chat-drawer
      [open]="chatOpen()"
      (openChange)="chatOpen.set($event)"
      [order]="chatOrder()"
      [productName]="chatOrder() ? (productNameFor(chatOrder()!.sku) ?? chatOrder()!.sku) : null"
    />
  `,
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

    .admin-surface {
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
    }

    .customer-cell,
    .sku-cell {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .customer-email {
      font-weight: 600;
      color: var(--text-primary);
      font-size: 13px;
    }

    .delivery-action-row {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .delivery-select {
      height: 32px;
      padding: 0 10px;
      border: 1px solid #E5E7EB;
      border-radius: 8px;
      background: #FAFAFA;
      color: #111827;
      font-family: var(--font-sans);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }

    .delivery-select:focus {
      outline: none;
      border-color: #111827;
    }

    .admin-action-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 32px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid #111827;
      background: #111827;
      color: #FFFFFF;
      font-family: var(--font-sans);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 150ms ease, opacity 150ms ease;
    }

    .admin-action-btn:hover:not(:disabled) {
      background: #1F2937;
    }

    .admin-action-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .actions-cluster {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .chat-row-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 32px;
      padding: 0 11px;
      border-radius: 8px;
      border: 1px solid #E5E7EB;
      background: #FAFAFA;
      color: #111827;
      font-family: var(--font-sans);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .chat-row-btn:hover {
      background: #F3F4F6;
      border-color: #D1D5DB;
    }
  `]
})
export class AdminOrdersComponent implements OnInit {
  private readonly orderService = inject(OrderService);
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly poller = new LivePoller(this.platformId, this.destroyRef, 8000);

  readonly statusTabs: AdminStatusFilter[] = ['ALL', 'PENDING', 'CONFIRMED', 'CANCELLED'];
  readonly deliveryOptions = DELIVERY_STAGE_OPTIONS;
  readonly skeletonRows = [1, 2, 3, 4, 5];

  readonly orders = signal<Order[]>([]);
  readonly products = signal<Product[]>([]);
  readonly statusFilter = signal<AdminStatusFilter>('ALL');
  readonly searchQuery = signal('');
  readonly initialLoading = signal(true);
  readonly refreshing = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly updatingOrderId = signal<number | null>(null);
  readonly pendingSelections = signal<Record<number, DeliveryStatus>>({});

  readonly detailsOpen = signal(false);
  readonly selectedOrder = signal<Order | null>(null);
  readonly chatOpen = signal(false);
  readonly chatOrder = signal<Order | null>(null);

  readonly Icons = {
    Refresh: RefreshCw,
    Search,
    Orders: ShoppingCart,
    Package,
    Truck,
    Chat: MessageSquare
  };

  readonly productMap = computed(() => new Map(this.products().map((p) => [p.sku, p.name])));

  readonly filteredOrders = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.orders().filter((o) => {
      if (!q) return true;
      return (
        String(o.id).includes(q) ||
        String(o.userId).includes(q) ||
        (o.userEmail ?? '').toLowerCase().includes(q) ||
        o.sku.toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    this.productService
      .getAllProducts()
      .pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef))
      .subscribe((list) => this.products.set(list));

    this.poller.start((isManual) => this.fetchOrders(isManual));
  }

  manualRefresh(): void {
    this.poller.triggerNow();
  }

  setStatusFilter(status: AdminStatusFilter): void {
    this.statusFilter.set(status);
    this.fetchOrders(true);
  }

  clearFilters(): void {
    this.statusFilter.set('ALL');
    this.searchQuery.set('');
    this.fetchOrders(true);
  }

  private fetchOrders(showSpinner: boolean): void {
    if (showSpinner && !this.initialLoading()) {
      this.refreshing.set(true);
    }
    this.errorMessage.set(null);

    const filter = this.statusFilter();
    this.orderService
      .getAllOrdersAdmin(filter === 'ALL' ? undefined : filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.orders.set(list);
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.poller.markUpdated();

          const currentSel = this.selectedOrder();
          if (currentSel) {
            const refreshed = list.find((o) => o.id === currentSel.id);
            if (refreshed) this.selectedOrder.set(refreshed);
          }
        },
        error: (err) => {
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load admin orders'));
        }
      });
  }

  selectedDeliveryFor(order: Order): DeliveryStatus {
    const draft = this.pendingSelections()[order.id];
    if (draft) return draft;
    return this.nextRecommendedStatus(order.deliveryStatus);
  }

  private nextRecommendedStatus(current: DeliveryStatus): DeliveryStatus {
    switch (current) {
      case 'NOT_STARTED':
        return 'PROCESSING';
      case 'PROCESSING':
        return 'SHIPPED';
      case 'SHIPPED':
        return 'OUT_FOR_DELIVERY';
      case 'OUT_FOR_DELIVERY':
      case 'DELIVERED':
        return 'DELIVERED';
    }
  }

  onDeliverySelectionChange(orderId: number, value: string): void {
    this.pendingSelections.update((curr) => ({
      ...curr,
      [orderId]: value as DeliveryStatus
    }));
  }

  applyDeliveryStatus(order: Order): void {
    const targetStatus = this.selectedDeliveryFor(order);
    if (this.updatingOrderId() !== null) return;

    this.updatingOrderId.set(order.id);
    this.orderService.updateDeliveryStatus(order.id, targetStatus).subscribe({
      next: (updated) => {
        this.updatingOrderId.set(null);
        this.orders.update((curr) => curr.map((o) => (o.id === updated.id ? updated : o)));
        this.pendingSelections.update((curr) => {
          const copy = { ...curr };
          delete copy[order.id];
          return copy;
        });
        if (this.selectedOrder()?.id === updated.id) {
          this.selectedOrder.set(updated);
        }
        this.toast.success(
          `Order #${updated.id} updated`,
          `Delivery milestone set to ${updated.deliveryStatus.replace(/_/g, ' ')}.`
        );
      },
      error: (err) => {
        this.updatingOrderId.set(null);
        this.toast.error('Delivery update failed', extractErrorMessage(err, 'Could not update delivery status'));
      }
    });
  }

  productNameFor(sku: string): string | null {
    return this.productMap().get(sku) ?? null;
  }

  relativeTime(iso: string): string {
    return formatRelativeTime(iso);
  }

  openDetails(order: Order): void {
    this.selectedOrder.set(order);
    this.detailsOpen.set(true);
  }

  openChat(order: Order): void {
    this.chatOrder.set(order);
    this.chatOpen.set(true);
  }
}
