import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { CurrencyPipe } from '@angular/common';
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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  Edit3,
  LayoutGrid,
  List,
  LucideAngularModule,
  MoreVertical,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Warehouse
} from 'lucide-angular';
import { EMPTY, catchError } from 'rxjs';
import { Inventory, Product } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { InventoryService } from '../../core/services/inventory.service';
import { ProductService } from '../../core/services/product.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { LivePoller } from '../../core/utils/live-poller';
import { getProductVisual } from '../../core/utils/order-format.util';
import { PlaceOrderDrawerComponent } from '../../shared/components/place-order-drawer.component';
import {
  ButtonComponent,
  ConfirmDialogService,
  DrawerComponent,
  EmptyStateComponent,
  InputComponent,
  LiveIndicatorComponent,
  PillStatus,
  QuantityStepperComponent,
  SelectComponent,
  SelectOption,
  SkeletonComponent,
  StatusPillComponent,
  StockBarComponent,
  ToastService
} from '../../shared/ui';

type StockFilter = 'ALL' | 'IN_STOCK' | 'LOW_STOCK';
type SortKey = 'NAME_ASC' | 'PRICE_ASC' | 'PRICE_DESC' | 'STOCK_ASC';
type ViewMode = 'grid' | 'list';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    LucideAngularModule,
    ButtonComponent,
    InputComponent,
    SelectComponent,
    StatusPillComponent,
    StockBarComponent,
    SkeletonComponent,
    EmptyStateComponent,
    DrawerComponent,
    QuantityStepperComponent,
    LiveIndicatorComponent,
    PlaceOrderDrawerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header">
      <div>
        <h1>{{ authService.isAdmin() ? 'Products & Inventory' : 'Product Catalog' }}</h1>
        <p class="subtitle">
          {{
            authService.isAdmin()
              ? 'Manage catalog SKUs, pricing, and live warehouse stock levels.'
              : 'Browse available products, inspect real-time stock, and place orders.'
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
          <button ofButton variant="primary" size="sm" type="button" (click)="openCreateDrawer()">
            <lucide-icon [img]="Icons.Plus" [size]="15" aria-hidden="true" />
            <span>New product</span>
          </button>
        }
      </div>
    </div>

    <div class="toolbar-panel">
      <div class="toolbar-left">
        <div class="search-box">
          <span class="search-box-icon" aria-hidden="true">
            <lucide-icon [img]="Icons.Search" [size]="15" />
          </span>
          <input
            type="search"
            class="search-box-input"
            placeholder="Search name, SKU, or description..."
            aria-label="Search products"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>

        <div class="chip-group" role="group" aria-label="Stock filter">
          <button
            type="button"
            class="filter-chip"
            [class.is-active]="stockFilter() === 'ALL'"
            (click)="stockFilter.set('ALL')"
          >
            <span>All</span>
            <span class="chip-count">{{ products().length }}</span>
          </button>
          <button
            type="button"
            class="filter-chip"
            [class.is-active]="stockFilter() === 'IN_STOCK'"
            (click)="stockFilter.set('IN_STOCK')"
          >
            <span>In stock</span>
            <span class="chip-count">{{ inStockCount() }}</span>
          </button>
          <button
            type="button"
            class="filter-chip"
            [class.is-active]="stockFilter() === 'LOW_STOCK'"
            (click)="stockFilter.set('LOW_STOCK')"
          >
            <span>Low stock</span>
            <span class="chip-count">{{ lowStockCount() }}</span>
          </button>
        </div>
      </div>

      <div class="toolbar-right">
        <span class="result-count">
          Showing {{ filteredProducts().length }} of {{ products().length }}
        </span>

        <of-select
          size="sm"
          ariaLabel="Sort products"
          [options]="sortOptions"
          [value]="sortBy()"
          (valueChange)="onSortChange($event)"
        />

        <div class="view-toggle" role="group" aria-label="View layout">
          <button
            type="button"
            class="view-toggle-btn"
            [class.is-active]="viewMode() === 'grid'"
            (click)="viewMode.set('grid')"
            aria-label="Grid view"
            [attr.aria-pressed]="viewMode() === 'grid'"
          >
            <lucide-icon [img]="Icons.Grid" [size]="15" />
          </button>
          <button
            type="button"
            class="view-toggle-btn"
            [class.is-active]="viewMode() === 'list'"
            (click)="viewMode.set('list')"
            aria-label="List view"
            [attr.aria-pressed]="viewMode() === 'list'"
          >
            <lucide-icon [img]="Icons.List" [size]="15" />
          </button>
        </div>
      </div>
    </div>

    @if (errorMessage()) {
      <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
    }

    @if (initialLoading()) {
      @if (viewMode() === 'grid') {
        <section class="catalog-grid" aria-label="Loading products">
          @for (item of skeletonItems; track item) {
            <div class="card product-card">
              <div class="product-visual" style="background: var(--bg-muted);">
                <of-skeleton width="48px" height="48px" radius="12px" />
                <of-skeleton width="76px" height="22px" radius="999px" />
              </div>
              <div class="product-card-body">
                <of-skeleton width="40%" height="20px" />
                <of-skeleton width="78%" height="18px" />
                <of-skeleton width="92%" height="14px" />
                <of-skeleton width="100%" height="10px" />
              </div>
            </div>
          }
        </section>
      } @else {
        <div class="card table-card">
          <div class="table-wrap">
            <table>
              <tbody>
                @for (item of skeletonItems; track item) {
                  <tr>
                    <td><of-skeleton width="160px" height="16px" /></td>
                    <td><of-skeleton width="100px" height="20px" /></td>
                    <td><of-skeleton width="70px" height="16px" /></td>
                    <td><of-skeleton width="140px" height="14px" /></td>
                    <td><of-skeleton width="84px" height="22px" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    } @else if (filteredProducts().length === 0) {
      <div class="card">
        <of-empty-state
          [icon]="Icons.PackagePlus"
          [title]="hasActiveFilters() ? 'No matching products' : 'No products in catalog'"
          [description]="
            hasActiveFilters()
              ? 'Adjust your search query or stock filter to see more catalog items.'
              : authService.isAdmin()
                ? 'Add your first SKU to start tracking inventory and accepting orders.'
                : 'Products will appear here once an administrator publishes catalog items.'
          "
          [actionLabel]="
            hasActiveFilters()
              ? 'Clear filters'
              : authService.isAdmin()
                ? 'New product'
                : null
          "
          (action)="hasActiveFilters() ? clearFilters() : openCreateDrawer()"
        />
      </div>
    } @else if (viewMode() === 'grid') {
      <section class="catalog-grid">
        @for (product of filteredProducts(); track product.id) {
          @let visual = visualFor(product);
          @let stock = stockBySku()[product.sku];
          @let available = stock ? stock.availableQuantity : null;
          @let isOut = available !== null && available <= 0;

          <article class="card product-card" [class.is-out]="isOut">
            <div class="product-visual" [style.background]="visual.bgGradient">
              <div class="product-visual-icon" [style.color]="visual.iconColor" aria-hidden="true">
                <lucide-icon [img]="visual.icon" [size]="24" />
              </div>
              <span class="product-category-tag">{{ visual.category }}</span>
            </div>

            <div class="product-card-body">
              <div class="product-top">
                <span class="sku-tag">{{ product.sku }}</span>
                <of-status-pill [status]="stockStatus(available)" [label]="stockPillLabel(available)" size="sm" />
              </div>

              <div>
                <h3 class="product-title">{{ product.name }}</h3>
                <p class="product-desc">{{ product.description || 'Standard catalog item ready for dispatch.' }}</p>
              </div>

              <div class="product-price-lg">{{ product.price | currency }}</div>

              <of-stock-bar
                [available]="available"
                [reserved]="stock?.reservedQuantity ?? 0"
                [compact]="true"
              />

              <div class="product-foot">
                @if (authService.isAdmin()) {
                  <div style="display: flex; gap: 6px; width: 100%; justify-content: flex-end;">
                    <button
                      ofButton
                      variant="secondary"
                      size="sm"
                      type="button"
                      (click)="openStockDrawer(product)"
                    >
                      <lucide-icon [img]="Icons.Warehouse" [size]="14" aria-hidden="true" />
                      <span>Add stock</span>
                    </button>
                    <button
                      type="button"
                      class="kebab-btn"
                      [cdkMenuTriggerFor]="cardAdminMenu"
                      [attr.aria-label]="'Actions for ' + product.name"
                    >
                      <lucide-icon [img]="Icons.More" [size]="16" />
                    </button>

                    <ng-template #cardAdminMenu>
                      <div class="of-menu-panel" cdkMenu>
                        <button type="button" class="of-menu-item" cdkMenuItem (click)="openEditDrawer(product)">
                          <lucide-icon [img]="Icons.Edit" [size]="14" aria-hidden="true" />
                          <span>Edit product</span>
                        </button>
                        <button type="button" class="of-menu-item" cdkMenuItem (click)="openStockDrawer(product)">
                          <lucide-icon [img]="Icons.Warehouse" [size]="14" aria-hidden="true" />
                          <span>Add stock</span>
                        </button>
                        <div class="of-menu-divider"></div>
                        <button type="button" class="of-menu-item is-danger" cdkMenuItem (click)="confirmDelete(product)">
                          <lucide-icon [img]="Icons.Trash" [size]="14" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </ng-template>
                  </div>
                } @else {
                  <span class="result-count">
                    @if (available !== null && available > 0) {
                      Instant reservation
                    } @else if (available === 0) {
                      Restocking soon
                    } @else {
                      Inventory pending
                    }
                  </span>

                  <button
                    ofButton
                    variant="primary"
                    size="sm"
                    type="button"
                    [disabled]="available === null || available <= 0"
                    (click)="openOrderDrawer(product)"
                  >
                    <lucide-icon [img]="Icons.Cart" [size]="14" aria-hidden="true" />
                    <span>{{ available === 0 ? 'Out of stock' : 'Order' }}</span>
                  </button>
                }
              </div>
            </div>
          </article>
        }
      </section>
    } @else {
      <section class="card table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Price</th>
                <th style="min-width: 190px;">Stock level</th>
                <th>Status</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (product of filteredProducts(); track product.id) {
                @let stock = stockBySku()[product.sku];
                @let available = stock ? stock.availableQuantity : null;
                @let visual = visualFor(product);

                <tr
                  [class.row-low-stock]="available !== null && available > 0 && available < 5"
                  [class.row-out-stock]="available === 0"
                >
                  <td>
                    <div style="display: flex; align-items: center; gap: 11px;">
                      <span
                        style="width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;"
                        [style.background]="visual.bgGradient"
                        [style.color]="visual.iconColor"
                        aria-hidden="true"
                      >
                        <lucide-icon [img]="visual.icon" [size]="16" />
                      </span>
                      <div>
                        <div style="font-weight: 600; color: var(--text-primary);">{{ product.name }}</div>
                        <div class="muted" style="font-size: 12px; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                          {{ product.description || 'No description' }}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td><span class="sku-tag">{{ product.sku }}</span></td>
                  <td class="tabular-price">{{ product.price | currency }}</td>
                  <td>
                    <of-stock-bar
                      [available]="available"
                      [reserved]="stock?.reservedQuantity ?? 0"
                      [compact]="true"
                    />
                  </td>
                  <td>
                    <of-status-pill
                      [status]="stockStatus(available)"
                      [label]="stockPillLabel(available)"
                      size="sm"
                    />
                  </td>
                  <td style="text-align: right;">
                    @if (authService.isAdmin()) {
                      <button
                        type="button"
                        class="kebab-btn"
                        [cdkMenuTriggerFor]="tableAdminMenu"
                        [attr.aria-label]="'Actions for ' + product.name"
                      >
                        <lucide-icon [img]="Icons.More" [size]="16" />
                      </button>

                      <ng-template #tableAdminMenu>
                        <div class="of-menu-panel" cdkMenu>
                          <button type="button" class="of-menu-item" cdkMenuItem (click)="openEditDrawer(product)">
                            <lucide-icon [img]="Icons.Edit" [size]="14" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button type="button" class="of-menu-item" cdkMenuItem (click)="openStockDrawer(product)">
                            <lucide-icon [img]="Icons.Warehouse" [size]="14" aria-hidden="true" />
                            <span>Add stock</span>
                          </button>
                          <div class="of-menu-divider"></div>
                          <button type="button" class="of-menu-item is-danger" cdkMenuItem (click)="confirmDelete(product)">
                            <lucide-icon [img]="Icons.Trash" [size]="14" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </ng-template>
                    } @else {
                      <button
                        ofButton
                        variant="primary"
                        size="sm"
                        type="button"
                        [disabled]="available === null || available <= 0"
                        (click)="openOrderDrawer(product)"
                      >
                        <lucide-icon [img]="Icons.Cart" [size]="14" aria-hidden="true" />
                        <span>{{ available === 0 ? 'Out of stock' : 'Order' }}</span>
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- Customer Order Drawer -->
    <app-place-order-drawer
      [open]="orderDrawerOpen()"
      (openChange)="orderDrawerOpen.set($event)"
      [products]="products()"
      [stockBySku]="stockBySku()"
      [initialProduct]="selectedOrderProduct()"
      [allowProductPick]="false"
      (orderPlaced)="onOrderPlaced()"
    />

    <!-- Admin: New / Edit Product Drawer -->
    @if (authService.isAdmin()) {
      <of-drawer
        [open]="productDrawerOpen()"
        (openChange)="productDrawerOpen.set($event)"
        [title]="editingProduct() ? 'Edit Product' : 'New Product'"
        [subtitle]="
          editingProduct()
            ? 'Update catalog metadata and unit pricing.'
            : 'Create a catalog SKU and optionally seed initial warehouse stock.'
        "
        size="md"
      >
        <form id="adminProductForm" [formGroup]="productForm" (ngSubmit)="saveProduct()" class="stack">
          <div class="row-2">
            <of-input
              label="SKU"
              formControlName="sku"
              placeholder="SKU-LAPTOP-01"
              [mono]="true"
              [required]="true"
              [readonly]="!!editingProduct()"
              [error]="productForm.controls.sku.invalid && productForm.controls.sku.touched ? 'SKU is required' : null"
            />

            <of-input
              label="Price (USD)"
              type="number"
              step="0.01"
              min="0.01"
              formControlName="price"
              placeholder="1999.99"
              [mono]="true"
              [required]="true"
              [error]="productForm.controls.price.invalid && productForm.controls.price.touched ? 'Enter a valid price' : null"
            />
          </div>

          <of-input
            label="Product name"
            formControlName="name"
            placeholder="Developer Workstation Pro"
            [required]="true"
            [error]="productForm.controls.name.invalid && productForm.controls.name.touched ? 'Name is required' : null"
          />

          <of-input
            label="Description"
            formControlName="description"
            placeholder="16-inch M-series workstation laptop with 32GB RAM"
          />

          @if (!editingProduct()) {
            <div style="padding: 14px; background: var(--bg-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
              <of-input
                label="Initial stock quantity"
                type="number"
                min="0"
                formControlName="initialStock"
                hint="Leave at 0 to add inventory later, or seed units immediately."
                [mono]="true"
              />
            </div>
          }
        </form>

        <div drawer-footer style="display: flex; justify-content: flex-end; gap: 8px;">
          <button ofButton variant="secondary" type="button" (click)="productDrawerOpen.set(false)">
            Cancel
          </button>
          <button
            ofButton
            variant="primary"
            type="button"
            [loading]="savingProduct()"
            [disabled]="savingProduct()"
            (click)="saveProduct()"
          >
            {{ editingProduct() ? 'Save changes' : 'Create product' }}
          </button>
        </div>
      </of-drawer>

      <!-- Admin: Per-Product Add Stock Drawer -->
      <of-drawer
        [open]="stockDrawerOpen()"
        (openChange)="stockDrawerOpen.set($event)"
        title="Add Inventory Stock"
        [subtitle]="stockTargetProduct() ? stockTargetProduct()!.name + ' (' + stockTargetProduct()!.sku + ')' : null"
        size="sm"
      >
        @if (stockTargetProduct(); as target) {
          @let currInv = stockBySku()[target.sku];
          <div style="padding: 14px; background: var(--bg-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-md); display: flex; flex-direction: column; gap: 10px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="sku-tag">{{ target.sku }}</span>
              <span class="tabular-price">{{ target.price | currency }}</span>
            </div>
            <of-stock-bar
              [available]="currInv ? currInv.availableQuantity : null"
              [reserved]="currInv?.reservedQuantity ?? 0"
            />
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
            <div>
              <div style="font-size: var(--text-sm); font-weight: 600;">Units to add</div>
              <div class="muted" style="font-size: 12px;">
                New total: {{ (currInv?.availableQuantity ?? 0) + addStockQty() }} available
              </div>
            </div>
            <of-quantity-stepper
              [value]="addStockQty()"
              [min]="1"
              [max]="10000"
              (valueChange)="addStockQty.set($event)"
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
            [disabled]="savingStock() || addStockQty() < 1"
            (click)="confirmAddStock()"
          >
            Confirm stock
          </button>
        </div>
      </of-drawer>
    }
  `
})
export class ProductsComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly poller = new LivePoller(this.platformId, this.destroyRef, 8000);

  readonly products = signal<Product[]>([]);
  readonly stockBySku = signal<Record<string, Inventory>>({});
  readonly searchQuery = signal('');
  readonly stockFilter = signal<StockFilter>('ALL');
  readonly sortBy = signal<SortKey>('NAME_ASC');
  readonly viewMode = signal<ViewMode>(this.authService.isAdmin() ? 'list' : 'grid');

  readonly initialLoading = signal(true);
  readonly refreshing = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // Customer order drawer
  readonly orderDrawerOpen = signal(false);
  readonly selectedOrderProduct = signal<Product | null>(null);

  // Admin product drawer
  readonly productDrawerOpen = signal(false);
  readonly editingProduct = signal<Product | null>(null);
  readonly savingProduct = signal(false);

  // Admin add-stock drawer
  readonly stockDrawerOpen = signal(false);
  readonly stockTargetProduct = signal<Product | null>(null);
  readonly addStockQty = signal(10);
  readonly savingStock = signal(false);

  readonly skeletonItems = [1, 2, 3, 4, 5, 6];

  readonly Icons = {
    Refresh: RefreshCw,
    Plus,
    Search,
    Grid: LayoutGrid,
    List,
    Cart: ShoppingCart,
    More: MoreVertical,
    Edit: Edit3,
    Trash: Trash2,
    Warehouse,
    PackagePlus
  };

  readonly sortOptions: SelectOption[] = [
    { value: 'NAME_ASC', label: 'Sort: Name (A–Z)' },
    { value: 'PRICE_ASC', label: 'Price: Low to High' },
    { value: 'PRICE_DESC', label: 'Price: High to Low' },
    { value: 'STOCK_ASC', label: 'Stock: Low to High' }
  ];

  readonly productForm = this.fb.nonNullable.group({
    sku: ['', [Validators.required]],
    name: ['', [Validators.required]],
    description: [''],
    price: [99.99, [Validators.required, Validators.min(0.01)]],
    initialStock: [10, [Validators.min(0)]]
  });

  readonly inStockCount = computed(
    () =>
      this.products().filter((p) => {
        const inv = this.stockBySku()[p.sku];
        return inv && inv.availableQuantity > 0;
      }).length
  );

  readonly lowStockCount = computed(
    () =>
      this.products().filter((p) => {
        const inv = this.stockBySku()[p.sku];
        return inv && inv.availableQuantity > 0 && inv.availableQuantity < 5;
      }).length
  );

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.stockFilter() !== 'ALL'
  );

  readonly filteredProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const filter = this.stockFilter();
    const stockMap = this.stockBySku();

    const filtered = this.products().filter((p) => {
      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      const inv = stockMap[p.sku];
      if (filter === 'IN_STOCK') {
        return !!inv && inv.availableQuantity > 0;
      }
      if (filter === 'LOW_STOCK') {
        return !!inv && inv.availableQuantity > 0 && inv.availableQuantity < 5;
      }
      return true;
    });

    const sort = this.sortBy();
    return [...filtered].sort((a, b) => {
      if (sort === 'PRICE_ASC') return a.price - b.price;
      if (sort === 'PRICE_DESC') return b.price - a.price;
      if (sort === 'STOCK_ASC') {
        const sa = stockMap[a.sku]?.availableQuantity ?? -1;
        const sb = stockMap[b.sku]?.availableQuantity ?? -1;
        return sa - sb;
      }
      return a.name.localeCompare(b.name);
    });
  });

  ngOnInit(): void {
    this.poller.start((isManual) => {
      this.fetchProducts(isManual);
    });
  }

  manualRefresh(): void {
    this.poller.triggerNow();
  }

  private fetchProducts(showSpinner: boolean): void {
    if (showSpinner && this.products().length > 0) {
      this.refreshing.set(true);
    }
    this.errorMessage.set(null);

    this.productService
      .getAllProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.products.set(items);
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.poller.markUpdated();

          if (items.length === 0) {
            this.stockBySku.set({});
            return;
          }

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
        },
        error: (err) => {
          this.initialLoading.set(false);
          this.refreshing.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Failed to load products'));
        }
      });
  }

  visualFor(product: Product) {
    return getProductVisual(product.sku, product.name);
  }

  stockStatus(available: number | null): PillStatus {
    if (available === null) return 'UNSEEDED';
    if (available <= 0) return 'OUT_OF_STOCK';
    if (available < 5) return 'LOW_STOCK';
    return 'IN_STOCK';
  }

  stockPillLabel(available: number | null): string {
    if (available === null) return 'Unseeded';
    if (available <= 0) return 'Out of stock';
    if (available < 5) return `Only ${available} left`;
    return `${available} in stock`;
  }

  onSortChange(val: string): void {
    this.sortBy.set((val as SortKey) || 'NAME_ASC');
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.stockFilter.set('ALL');
  }

  openOrderDrawer(product: Product): void {
    this.selectedOrderProduct.set(product);
    this.orderDrawerOpen.set(true);
  }

  onOrderPlaced(): void {
    this.fetchProducts(false);
    this.router.navigate(['/orders']);
  }

  openCreateDrawer(): void {
    this.editingProduct.set(null);
    this.productForm.reset({
      sku: '',
      name: '',
      description: '',
      price: 99.99,
      initialStock: 10
    });
    this.productDrawerOpen.set(true);
  }

  openEditDrawer(product: Product): void {
    this.editingProduct.set(product);
    this.productForm.reset({
      sku: product.sku,
      name: product.name,
      description: product.description ?? '',
      price: product.price,
      initialStock: 0
    });
    this.productDrawerOpen.set(true);
  }

  saveProduct(): void {
    this.productForm.markAllAsTouched();
    if (this.productForm.invalid || this.savingProduct()) {
      return;
    }

    this.savingProduct.set(true);
    const raw = this.productForm.getRawValue();
    const editing = this.editingProduct();

    if (editing) {
      this.productService
        .updateProduct(editing.id, {
          sku: editing.sku,
          name: raw.name,
          description: raw.description,
          price: Number(raw.price)
        })
        .subscribe({
          next: (updated) => {
            this.savingProduct.set(false);
            this.productDrawerOpen.set(false);
            this.toast.success('Product updated', `${updated.name} (${updated.sku}) saved.`);
            this.fetchProducts(true);
          },
          error: (err) => {
            this.savingProduct.set(false);
            this.toast.error('Update failed', extractErrorMessage(err, 'Unable to update product'));
          }
        });
      return;
    }

    this.productService
      .createProduct({
        sku: raw.sku.trim(),
        name: raw.name.trim(),
        description: raw.description.trim(),
        price: Number(raw.price)
      })
      .subscribe({
        next: (created) => {
          const initQty = Number(raw.initialStock || 0);
          if (initQty > 0) {
            this.inventoryService
              .addStock({ sku: created.sku, quantity: initQty })
              .subscribe({
                next: (inv) => {
                  this.savingProduct.set(false);
                  this.productDrawerOpen.set(false);
                  this.stockBySku.update((curr) => ({ ...curr, [inv.sku]: inv }));
                  this.toast.success(
                    'Product created',
                    `${created.name} added with ${inv.availableQuantity} units in stock.`
                  );
                  this.fetchProducts(true);
                },
                error: (err) => {
                  this.savingProduct.set(false);
                  this.productDrawerOpen.set(false);
                  this.toast.warning(
                    'Product created without stock',
                    extractErrorMessage(err, 'Initial stock seeding failed')
                  );
                  this.fetchProducts(true);
                }
              });
          } else {
            this.savingProduct.set(false);
            this.productDrawerOpen.set(false);
            this.toast.success('Product created', `${created.name} (${created.sku}) added to catalog.`);
            this.fetchProducts(true);
          }
        },
        error: (err) => {
          this.savingProduct.set(false);
          this.toast.error('Create failed', extractErrorMessage(err, 'Unable to create product'));
        }
      });
  }

  openStockDrawer(product: Product): void {
    this.stockTargetProduct.set(product);
    this.addStockQty.set(10);
    this.stockDrawerOpen.set(true);
  }

  confirmAddStock(): void {
    const target = this.stockTargetProduct();
    const qty = this.addStockQty();
    if (!target || qty < 1 || this.savingStock()) return;

    this.savingStock.set(true);
    this.inventoryService.addStock({ sku: target.sku, quantity: qty }).subscribe({
      next: (inv) => {
        this.savingStock.set(false);
        this.stockDrawerOpen.set(false);
        this.stockBySku.update((curr) => ({ ...curr, [inv.sku]: inv }));
        this.toast.success(
          'Inventory updated',
          `${target.sku} now has ${inv.availableQuantity} available units.`
        );
      },
      error: (err) => {
        this.savingStock.set(false);
        this.toast.error('Stock update failed', extractErrorMessage(err, 'Unable to add stock'));
      }
    });
  }

  confirmDelete(product: Product): void {
    this.confirmDialog
      .confirm({
        title: 'Delete product?',
        message: 'This permanently removes the product from the catalog. Existing order history remains intact.',
        itemName: `${product.name} (${product.sku})`,
        confirmLabel: 'Delete product',
        cancelLabel: 'Keep product',
        tone: 'danger'
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.productService.deleteProduct(product.id).subscribe({
          next: () => {
            this.toast.success('Product deleted', `${product.name} was removed from the catalog.`);
            this.fetchProducts(true);
          },
          error: (err) => {
            this.toast.error('Delete failed', extractErrorMessage(err, 'Unable to delete product'));
          }
        });
      });
  }
}
