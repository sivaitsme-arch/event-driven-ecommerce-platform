import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { LucideAngularModule, Package, ShoppingCart } from 'lucide-angular';
import { Inventory, Order, Product } from '../../core/models/api.models';
import { OrderService } from '../../core/services/order.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { getProductVisual } from '../../core/utils/order-format.util';
import {
  ButtonComponent,
  DrawerComponent,
  QuantityStepperComponent,
  SelectComponent,
  SelectOption,
  StockBarComponent,
  ToastService
} from '../ui';

@Component({
  selector: 'app-place-order-drawer',
  standalone: true,
  imports: [
    CurrencyPipe,
    LucideAngularModule,
    DrawerComponent,
    SelectComponent,
    QuantityStepperComponent,
    StockBarComponent,
    ButtonComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <of-drawer
      [open]="open()"
      (openChange)="handleOpenChange($event)"
      title="Place Order"
      subtitle="Inventory is reserved automatically when your order is submitted."
      size="sm"
    >
      @if (allowProductPick()) {
        <of-select
          label="Select product"
          placeholder="Choose a catalog item..."
          [options]="productOptions()"
          [value]="selectedSku()"
          (valueChange)="onSkuSelected($event)"
        />
      }

      @if (activeProduct(); as product) {
        <div class="order-preview-card">
          <div
            class="order-preview-visual"
            [style.background]="visualFor(product).bgGradient"
            [style.color]="visualFor(product).iconColor"
            aria-hidden="true"
          >
            <lucide-icon [img]="visualFor(product).icon" [size]="24" />
          </div>
          <div class="order-preview-info">
            <div class="order-preview-top">
              <span class="sku-tag">{{ product.sku }}</span>
              <span class="tabular-price">{{ product.price | currency }}</span>
            </div>
            <h3 class="order-preview-name">{{ product.name }}</h3>
            <p class="order-preview-desc">{{ product.description || 'Standard catalog item' }}</p>
          </div>
        </div>

        <div class="order-stock-box">
          <of-stock-bar
            [available]="availableStock()"
            [reserved]="activeInventory()?.reservedQuantity ?? 0"
          />
        </div>

        <div class="order-qty-row">
          <div>
            <div class="order-qty-label">Quantity</div>
            <div class="order-qty-sub">
              @if (maxQuantity() > 0) {
                Up to {{ maxQuantity() }} units available
              } @else {
                Currently unavailable
              }
            </div>
          </div>

          <of-quantity-stepper
            [value]="quantity()"
            [min]="1"
            [max]="Math.max(1, maxQuantity())"
            [disabled]="!canOrder()"
            (valueChange)="quantity.set($event)"
          />
        </div>

        <div class="order-summary-box">
          <div class="order-summary-line">
            <span>Unit price</span>
            <span class="mono">{{ product.price | currency }}</span>
          </div>
          <div class="order-summary-line">
            <span>Quantity</span>
            <span class="mono">× {{ quantity() }}</span>
          </div>
          <div class="order-summary-divider"></div>
          <div class="order-summary-total">
            <span>Order total</span>
            <span class="tabular-price order-total-amt">{{ totalPrice() | currency }}</span>
          </div>
        </div>
      } @else {
        <div class="order-empty-hint">
          <lucide-icon [img]="PackageIcon" [size]="20" aria-hidden="true" />
          <span>Select a product above to review pricing and available stock.</span>
        </div>
      }

      @if (errorMessage()) {
        <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
      }

      <div drawer-footer class="drawer-footer-actions">
        <button ofButton variant="secondary" type="button" (click)="handleOpenChange(false)">
          Cancel
        </button>
        <button
          ofButton
          variant="primary"
          type="button"
          [loading]="submitting()"
          [disabled]="!canOrder() || submitting()"
          (click)="submitOrder()"
        >
          <lucide-icon [img]="CartIcon" [size]="15" aria-hidden="true" />
          <span>{{ submitting() ? 'Placing order...' : 'Place order' }}</span>
        </button>
      </div>
    </of-drawer>
  `,
  styles: [`
    .order-preview-card {
      display: flex;
      gap: var(--space-3);
      padding: var(--space-4);
      background: var(--bg-subtle);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
    }

    .order-preview-visual {
      width: 52px;
      height: 52px;
      border-radius: var(--radius-sm);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .order-preview-info {
      flex: 1;
      min-width: 0;
    }

    .order-preview-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .order-preview-name {
      margin: 0;
      font-size: var(--text-md);
      font-weight: 700;
      color: var(--text-primary);
    }

    .order-preview-desc {
      margin: 3px 0 0;
      font-size: var(--text-xs);
      color: var(--text-secondary);
      line-height: 1.45;
    }

    .order-stock-box {
      padding: 12px 14px;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
    }

    .order-qty-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }

    .order-qty-label {
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
    }

    .order-qty-sub {
      font-size: var(--text-xs);
      color: var(--text-secondary);
      margin-top: 2px;
    }

    .order-summary-box {
      padding: var(--space-4);
      background: var(--bg-subtle);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .order-summary-line {
      display: flex;
      justify-content: space-between;
      font-size: var(--text-sm);
      color: var(--text-secondary);
    }

    .order-summary-divider {
      height: 1px;
      background: var(--border-color);
      margin: 2px 0;
    }

    .order-summary-total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: var(--text-sm);
      font-weight: 700;
      color: var(--text-primary);
    }

    .order-total-amt {
      font-size: var(--text-lg);
    }

    .order-empty-hint {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: var(--space-4);
      background: var(--bg-subtle);
      border: 1px dashed var(--border-input);
      border-radius: var(--radius-md);
      font-size: var(--text-sm);
      color: var(--text-secondary);
    }

    .drawer-footer-actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
    }
  `]
})
export class PlaceOrderDrawerComponent implements OnChanges {
  private readonly orderService = inject(OrderService);
  private readonly toast = inject(ToastService);

  readonly Math = Math;
  readonly PackageIcon = Package;
  readonly CartIcon = ShoppingCart;

  readonly open = input<boolean>(false);
  readonly products = input<Product[]>([]);
  readonly stockBySku = input<Record<string, Inventory>>({});
  readonly initialProduct = input<Product | null>(null);
  readonly allowProductPick = input<boolean>(false);

  readonly openChange = output<boolean>();
  readonly orderPlaced = output<Order>();

  readonly selectedSku = signal<string>('');
  readonly quantity = signal<number>(1);
  readonly submitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['open'] || changes['initialProduct']) && this.open()) {
      const init = this.initialProduct();
      this.errorMessage.set(null);
      this.quantity.set(1);
      if (init) {
        this.selectedSku.set(init.sku);
      } else if (this.allowProductPick()) {
        const availableFirst = this.products().find((p) => {
          const inv = this.stockBySku()[p.sku];
          return inv && inv.availableQuantity > 0;
        });
        this.selectedSku.set(availableFirst?.sku ?? this.products()[0]?.sku ?? '');
      }
    }
  }

  readonly productOptions = computed<SelectOption[]>(() =>
    this.products().map((p) => {
      const inv = this.stockBySku()[p.sku];
      const qty = inv?.availableQuantity ?? 0;
      const suffix = inv ? (qty > 0 ? `${qty} avail.` : 'Out of stock') : 'Unseeded';
      return {
        value: p.sku,
        label: `${p.name} (${p.sku}) · $${p.price.toFixed(2)} · ${suffix}`,
        disabled: !inv || qty <= 0
      };
    })
  );

  readonly activeProduct = computed<Product | null>(() => {
    const sku = this.selectedSku();
    if (!sku) return this.initialProduct();
    return this.products().find((p) => p.sku === sku) ?? this.initialProduct();
  });

  readonly activeInventory = computed<Inventory | null>(() => {
    const prod = this.activeProduct();
    if (!prod) return null;
    return this.stockBySku()[prod.sku] ?? null;
  });

  readonly availableStock = computed<number | null>(() => {
    const inv = this.activeInventory();
    return inv ? inv.availableQuantity : null;
  });

  readonly maxQuantity = computed<number>(() => this.availableStock() ?? 0);

  readonly canOrder = computed<boolean>(() => {
    const prod = this.activeProduct();
    const max = this.maxQuantity();
    return !!prod && max > 0 && this.quantity() >= 1 && this.quantity() <= max;
  });

  readonly totalPrice = computed<number>(() => {
    const prod = this.activeProduct();
    return prod ? prod.price * this.quantity() : 0;
  });

  visualFor(product: Product) {
    return getProductVisual(product.sku, product.name);
  }

  onSkuSelected(sku: string): void {
    this.selectedSku.set(sku);
    this.quantity.set(1);
    this.errorMessage.set(null);
  }

  handleOpenChange(next: boolean): void {
    this.openChange.emit(next);
  }

  submitOrder(): void {
    const product = this.activeProduct();
    if (!product || !this.canOrder() || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.orderService
      .placeOrder({
        sku: product.sku,
        quantity: this.quantity(),
        unitPrice: product.price
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.toast.success(
            `Order #${created.id} placed`,
            `${product.name} (×${created.quantity}) sent for inventory reservation.`
          );
          this.orderPlaced.emit(created);
          this.openChange.emit(false);
        },
        error: (err) => {
          this.submitting.set(false);
          const msg = extractErrorMessage(err, 'Unable to place order');
          this.errorMessage.set(msg);
          this.toast.error('Order failed', msg);
        }
      });
  }
}
