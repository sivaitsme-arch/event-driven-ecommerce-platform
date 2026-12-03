import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  LucideAngularModule,
  Package,
  Truck,
  XCircle
} from 'lucide-angular';

type IconData = typeof Info;

export type PillStatus =
  | 'CONFIRMED'
  | 'PENDING'
  | 'CANCELLED'
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'UNSEEDED'
  | 'INFO'
  | 'NOT_STARTED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

@Component({
  selector: 'of-status-pill',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="status-pill" [class]="toneClass()" [class.pill-sm]="size() === 'sm'">
      @if (status() === 'PENDING') {
        <span class="spinner-dot" aria-hidden="true"></span>
      } @else {
        <lucide-icon [img]="icon()" [size]="size() === 'sm' ? 11 : 13" aria-hidden="true" />
      }
      <span>{{ displayLabel() }}</span>
    </span>
  `,
  styles: [`
    .pill-sm {
      font-size: 11px;
      padding: 2px 8px;
    }

    .status-neutral {
      background: var(--bg-muted);
      color: var(--text-secondary);
      border-color: var(--border-color);
    }
  `]
})
export class StatusPillComponent {
  readonly status = input.required<PillStatus>();
  readonly label = input<string | null>(null);
  readonly size = input<'sm' | 'md'>('md');

  readonly toneClass = computed(() => {
    switch (this.status()) {
      case 'CONFIRMED':
      case 'IN_STOCK':
      case 'DELIVERED':
        return 'status-confirmed';
      case 'PENDING':
      case 'LOW_STOCK':
      case 'PROCESSING':
        return 'status-pending';
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
      case 'INFO':
        return 'status-info';
      case 'CANCELLED':
      case 'OUT_OF_STOCK':
        return 'status-cancelled';
      case 'UNSEEDED':
      case 'NOT_STARTED':
      default:
        return 'status-neutral';
    }
  });

  readonly icon = computed<IconData>(() => {
    switch (this.status()) {
      case 'CONFIRMED':
      case 'IN_STOCK':
      case 'DELIVERED':
        return CheckCircle2;
      case 'PENDING':
      case 'NOT_STARTED':
        return Clock;
      case 'PROCESSING':
        return Package;
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
        return Truck;
      case 'LOW_STOCK':
        return AlertTriangle;
      case 'CANCELLED':
      case 'OUT_OF_STOCK':
        return XCircle;
      case 'INFO':
      case 'UNSEEDED':
      default:
        return Info;
    }
  });

  readonly displayLabel = computed(() => {
    if (this.label()) return this.label()!;
    switch (this.status()) {
      case 'CONFIRMED':
        return 'Confirmed';
      case 'PENDING':
        return 'Pending';
      case 'CANCELLED':
        return 'Cancelled';
      case 'IN_STOCK':
        return 'In stock';
      case 'LOW_STOCK':
        return 'Low stock';
      case 'OUT_OF_STOCK':
        return 'Out of stock';
      case 'UNSEEDED':
        return 'Unseeded';
      case 'INFO':
        return 'Info';
      case 'NOT_STARTED':
        return 'Not started';
      case 'PROCESSING':
        return 'Processing';
      case 'SHIPPED':
        return 'Shipped';
      case 'OUT_FOR_DELIVERY':
        return 'Out for delivery';
      case 'DELIVERED':
        return 'Delivered';
    }
  });
}
