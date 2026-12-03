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
  AlertTriangle,
  Boxes,
  CheckCircle2,
  LucideAngularModule,
  Package,
  RefreshCw,
  Save,
  Search
} from 'lucide-angular';
import { catchError, EMPTY } from 'rxjs';
import { Inventory, Product } from '../../core/models/api.models';
import { InventoryService } from '../../core/services/inventory.service';
import { ProductService } from '../../core/services/product.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { LivePoller } from '../../core/utils/live-poller';
import {
  ButtonComponent,
  EmptyStateComponent,
  LiveIndicatorComponent,
  SkeletonComponent,
  StatCardComponent,
  StatusPillComponent,
  ToastService
} from '../../shared/ui';

type InventoryFilter = 'ALL' | 'LOW_STOCK';

@Component({
  selector: 'app-admin-inventory',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideAngularModule,
    ButtonComponent,
    StatCardComponent,
    StatusPillComponent,
    SkeletonComponent,
    EmptyStateComponent,
    LiveIndicatorComponent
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
        <h1>Admin Inventory Overview</h1>
        <p class="subtitle">
          Inspect available and reserved stock across every SKU and apply direct stock adjustments.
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

    <section class="kpi-grid" aria-label="Inventory summary">
      <of-stat-card
        label="Tracked SKUs"
        [value]="items().length"
        [icon]="Icons.Boxes"
        tone="accent"
        subtext="Ordered alphabetically"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Low stock (< 5)"
        [value]="lowStockCount()"
        [icon]="Icons.Alert"
        [tone]="lowStockCount() > 0 ? 'warning' : 'success'"
        subtext="Needs replenishment"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Total available"
        [value]="totalAvailable()"
        [icon]="Icons.Check"
        tone="success"
        subtext="Ready to reserve"
        [loading]="initialLoading()"
      />
      <of-stat-card
        label="Total reserved"
        [value]="totalReserved()"
        [icon]="Icons.Package"
        tone="default"
        subtext="Allocated to confirmed orders"
        [loading]="initialLoading()"
      />
    </section>

    @if (errorMessage()) {
      <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
    }

    <div class="toolbar-panel">
      <div class="toolbar-left">
        <div class="chip-group" role="tablist" aria-label="Stock health filter">
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="healthFilter() === 'ALL'"
            [attr.aria-selected]="healthFilter() === 'ALL'"
            (click)="healthFilter.set('ALL')"
          >
            <span>All SKUs</span>
            <span class="chip-count">{{ items().length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="filter-chip"
            [class.is-active]="healthFilter() === 'LOW_STOCK'"
            [attr.aria-selected]="healthFilter() === 'LOW_STOCK'"
            (click)="healthFilter.set('LOW_STOCK')"
          >
            <span>Low Stock (&lt; 5)</span>
            <span class="chip-count">{{ lowStockCount() }}</span>
          </button>
        </div>

        <div class="search-box">
          <span class="search-box-icon" aria-hidden="true">
            <lucide-icon [img]="Icons.Search" [size]="15" />
          </span>
          <input
            type="search"
            class="search-box-input"
            placeholder="Search by SKU or product name..."
            aria-label="Search inventory SKUs"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>
      </div>

      <span class="result-count mono">{{ filteredItems().length }} SKU(s)</span>
    </div>

    <section class="card table-card admin-surface">
      @if (initialLoading()) {
        <div class="table-wrap">
          <table>
            <tbody>
              @for (row of skeletonRows; track row) {
                <tr>
                  <td><of-skeleton width="140px" height="18px" /></td>
                  <td><of-skeleton width="64px" height="16px" /></td>
                  <td><of-skeleton width="64px" height="16px" /></td>
                  <td><of-skeleton width="96px" height="22px" /></td>
                  <td><of-skeleton width="190px" height="32px" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else if (filteredItems().length === 0) {
        <of-empty-state
          [icon]="Icons.Boxes"
          title="No matching inventory items"
          [description]="
            searchQuery().trim() || healthFilter() !== 'ALL'
              ? 'Try clearing your search or low-stock filter.'
              : 'No inventory records have been seeded yet.'
          "
          [actionLabel]="searchQuery().trim() || healthFilter() !== 'ALL' ? 'Reset filters' : null"
          (action)="resetFilters()"
        />
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Available Qty</th>
                <th>Reserved Qty</th>
                <th>Stock Health</th>
                <th>Direct Stock Adjustment</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredItems(); track item.sku) {
                <tr [class.row-low-stock]="item.availableQuantity > 0 && item.availableQuantity < 5" [class.row-out-stock]="item.availableQuantity === 0">
                  <td>
                    <div class="sku-meta">
                      <span class="sku-tag" style="width: fit-content;">{{ item.sku }}</span>
                      @if (productNameFor(item.sku); as name) {
                        <span class="product-label">{{ name }}</span>
                      }
                    </div>
                  </td>
                  <td class="mono" style="font-weight: 700; font-size: 14px;">
                    {{ item.availableQuantity }}
                  </td>
                  <td class="mono muted">{{ item.reservedQuantity }}</td>
                  <td>
                    @if (item.availableQuantity < 5) {
                      <of-status-pill status="LOW_STOCK" label="Low Stock" size="sm" />
                    } @else {
                      <of-status-pill status="IN_STOCK" label="Healthy" size="sm" />
                    }
                  </td>
                  <td>
                    <div class="adjust-row">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        class="stock-input mono"
                        [attr.aria-label]="'Set available quantity for ' + item.sku"
                        [value]="draftValueFor(item)"
                        (input)="onDraftInput(item.sku, $any($event.target).value)"
                        (keydown.enter)="updateStock(item)"
                      />
                      <button
                        type="button"
                        class="admin-action-btn"
                        [disabled]="savingSku() === item.sku"
                        (click)="updateStock(item)"
                      >
                        <lucide-icon [img]="Icons.Save" [size]="13" aria-hidden="true" />
                        <span>{{ savingSku() === item.sku ? 'Updating...' : 'Update' }}</span>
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

    .sku-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .product-label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .adjust-row {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .stock-input {
      width: 92px;
      height: 32px;
      padding: 0 10px;
      border: 1px solid #E5E7EB;
      border-radius: 8px;
      background: #FAFAFA;
      color: #111827;
      font-size: 13px;
      font-weight: 600;
    }

    .stock-input:focus {
      outline: none;
      border-color: #111827;
      background: #FFFFFF;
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
  `]
})
export class AdminInventoryComponent implements OnInit {
  private readonly inventoryService = inject(InventoryService);
  private readonly productService = inject(ProductService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly poller = new LivePoller(this.platformId, this.destroyRef, 8000);
  readonly skeletonRows = [1, 2, 3, 4, 5];

  readonly items = signal<Inventory[]>([]);
  readonly products = signal<Product[]>([]);
  readonly searchQuery = signal('');
  readonly healthFilter = signal<InventoryFilter>('ALL');
  readonly initialLoading = signal(true);
  readonly refreshing = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly savingSku = signal<string | null>(null);
  readonly draftQuantities = signal<Record<string, string>>({});

  readonly Icons = {
    Refresh: RefreshCw,
    Search,
    Boxes,
    Alert: AlertTriangle,
    Check: CheckCircle2,
    Package,
    Save
  };

  readonly productMap = computed(() => new Map(this.products().map((p) => [p.sku, p.name])));

  readonly lowStockCount = computed(
    () => this.items().filter((i) => i.availableQuantity < 5).length
  );

  readonly totalAvailable = computed(
    () => this.items().reduce((sum, i) => sum + i.availableQuantity, 0)
  );

  readonly totalReserved = computed(
    () => this.items().reduce((sum, i) => sum + i.reservedQuantity, 0)
  );

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const health = this.healthFilter();
    const pMap = this.productMap();

    return this.items().filter((item) => {
      if (health === 'LOW_STOCK' && item.availableQuantity >= 5) return false;
      if (!q) return true;
      const pName = (pMap.get(item.sku) ?? '').toLowerCase();
      return item.sku.toLowerCase().includes(q) || pName.includes(q);
    });
  });

  ngOnInit(): void {
    this.productService
      .getAllProducts()
      .pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef))
      .subscribe((list) => this.products.set(list));

    this.poller.start((isManual) => this.fetchInventory(isManual));
  }

  manualRefresh(): void {
    this.poller.triggerNow();
  }

  resetFilters(): void {
    this.healthFilter.set('ALL');
    this.searchQuery.set('');
  }

  private fetchInventory(showSpinner: boolean): void {
    if (showSpinner && !this.initialLoading()) {
      this.refreshing.set(true);
    }
    this.errorMessage.set(null);

    this.inventoryService
      .getAllInventory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.items.set(list);
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.poller.markUpdated();
        },
        error: (err) => {
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load inventory overview'));
        }
      });
  }

  productNameFor(sku: string): string | null {
    return this.productMap().get(sku) ?? null;
  }

  draftValueFor(item: Inventory): string {
    const draft = this.draftQuantities()[item.sku];
    return draft !== undefined ? draft : String(item.availableQuantity);
  }

  onDraftInput(sku: string, val: string): void {
    this.draftQuantities.update((curr) => ({ ...curr, [sku]: val }));
  }

  updateStock(item: Inventory): void {
    if (this.savingSku() !== null) return;

    const raw = this.draftValueFor(item).trim();
    const parsed = Number(raw);
    if (raw === '' || !Number.isInteger(parsed) || parsed < 0) {
      this.toast.error('Invalid quantity', 'Enter a whole number greater than or equal to 0.');
      return;
    }

    this.savingSku.set(item.sku);
    this.inventoryService.updateStockLevel(item.sku, parsed).subscribe({
      next: (updated) => {
        this.savingSku.set(null);
        this.items.update((curr) => curr.map((i) => (i.sku === updated.sku ? updated : i)));
        this.draftQuantities.update((curr) => {
          const copy = { ...curr };
          delete copy[item.sku];
          return copy;
        });
        this.toast.success(
          `Stock updated for ${updated.sku}`,
          `Available quantity set to ${updated.availableQuantity}.`
        );
      },
      error: (err) => {
        this.savingSku.set(null);
        this.toast.error('Stock update failed', extractErrorMessage(err, 'Unable to update stock level'));
      }
    });
  }
}
