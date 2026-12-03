import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  LucideAngularModule,
  MessageSquare,
  XCircle
} from 'lucide-angular';
import { Order } from '../../core/models/api.models';
import { formatRelativeTime, mapFailureReason } from '../../core/utils/order-format.util';
import { ButtonComponent, DrawerComponent, StatusPillComponent } from '../ui';
import { DeliveryProgressComponent } from './delivery-progress.component';

interface TimelineStep {
  key: 'placed' | 'reserved' | 'confirmed';
  title: string;
  description: string;
  state: 'done' | 'active' | 'failed' | 'upcoming';
}

@Component({
  selector: 'app-order-details-drawer',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    LucideAngularModule,
    DrawerComponent,
    StatusPillComponent,
    ButtonComponent,
    DeliveryProgressComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <of-drawer
      [open]="open()"
      (openChange)="openChange.emit($event)"
      [title]="order() ? 'Order #' + order()!.id : 'Order details'"
      [subtitle]="order() ? relativeCreated() : null"
      size="md"
    >
      @if (order(); as ord) {
        <div class="detail-top-card">
          <div class="detail-top-row">
            <div>
              <div class="detail-product-name">{{ productName() || ord.sku }}</div>
              <div class="detail-sku-row">
                <span class="sku-tag">{{ ord.sku }}</span>
                <span class="detail-qty mono">Qty {{ ord.quantity }}</span>
              </div>
            </div>
            <of-status-pill [status]="ord.status" />
          </div>

          <div class="detail-metrics">
            <div>
              <div class="detail-metric-label">Order total</div>
              <div class="detail-metric-val tabular-price">{{ ord.totalPrice | currency }}</div>
            </div>
            <div>
              <div class="detail-metric-label">Placed</div>
              <div class="detail-metric-val">{{ ord.createdAt | date:'medium' }}</div>
            </div>
            @if (customerEmail() || ord.userEmail) {
              <div>
                <div class="detail-metric-label">Customer</div>
                <div class="detail-metric-val">{{ customerEmail() || ord.userEmail }}</div>
              </div>
            }
          </div>
        </div>

        @if (ord.status === 'CONFIRMED') {
          <section class="delivery-card" aria-label="Delivery progress">
            <div class="delivery-card-head">
              <span class="delivery-card-title">Delivery tracking</span>
              <of-status-pill [status]="ord.deliveryStatus || 'PROCESSING'" size="sm" />
            </div>
            <app-delivery-progress [status]="ord.deliveryStatus || 'PROCESSING'" />
          </section>
        }

        @if (ord.status === 'CANCELLED') {
          <div class="failure-card" role="alert">
            <div class="failure-head">
              <lucide-icon [img]="Icons.Alert" [size]="17" aria-hidden="true" />
              <span>{{ failureInfo().friendly }}</span>
            </div>

            @if (failureInfo().technical) {
              <button
                type="button"
                class="tech-toggle"
                (click)="toggleTechnical()"
                [attr.aria-expanded]="showTechnical()"
              >
                <span>Technical details</span>
                <lucide-icon
                  [img]="showTechnical() ? Icons.ChevronUp : Icons.ChevronDown"
                  [size]="14"
                  aria-hidden="true"
                />
              </button>

              @if (showTechnical()) {
                <pre class="tech-code mono">{{ failureInfo().technical }}</pre>
              }
            }
          </div>
        }

        <section class="timeline-section" aria-label="Order event timeline">
          <h3 class="timeline-heading">Fulfillment timeline</h3>
          <ol class="timeline-list">
            @for (step of timelineSteps(); track step.key) {
              <li class="timeline-item" [class]="'is-' + step.state">
                <span class="timeline-marker" aria-hidden="true">
                  @switch (step.state) {
                    @case ('done') {
                      <lucide-icon [img]="Icons.Check" [size]="14" />
                    }
                    @case ('active') {
                      <lucide-icon [img]="Icons.Clock" [size]="14" />
                    }
                    @case ('failed') {
                      <lucide-icon [img]="Icons.Failed" [size]="14" />
                    }
                    @default {
                      <span class="timeline-dot"></span>
                    }
                  }
                </span>

                <div class="timeline-body">
                  <div class="timeline-title">{{ step.title }}</div>
                  <div class="timeline-desc">{{ step.description }}</div>
                </div>
              </li>
            }
          </ol>
        </section>
      }

      <div drawer-footer class="drawer-footer-actions">
        @if (order(); as ord) {
          <button ofButton variant="primary" type="button" (click)="requestSupportChat(ord)">
            <lucide-icon [img]="Icons.Chat" [size]="14" aria-hidden="true" />
            <span>Support Chat</span>
          </button>
        }
        <button ofButton variant="secondary" type="button" (click)="openChange.emit(false)">
          Close
        </button>
      </div>
    </of-drawer>
  `,
  styles: [`
    .detail-top-card {
      background: var(--bg-subtle);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      padding: var(--space-4);
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }

    .detail-top-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--space-3);
    }

    .detail-product-name {
      font-size: var(--text-md);
      font-weight: 700;
      color: var(--text-primary);
    }

    .detail-sku-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
    }

    .detail-qty {
      color: var(--text-secondary);
    }

    .detail-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
      padding-top: var(--space-3);
      border-top: 1px solid var(--border-color);
    }

    .detail-metric-label {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }

    .detail-metric-val {
      margin-top: 3px;
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
      word-break: break-word;
    }

    .failure-card {
      background: var(--status-cancelled-bg);
      border: 1px solid var(--status-cancelled-border);
      border-radius: var(--radius-md);
      padding: var(--space-4);
      color: var(--status-cancelled-text);
    }

    .failure-head {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: var(--text-sm);
      font-weight: 600;
      line-height: 1.4;
    }

    .tech-toggle {
      margin-top: 10px;
      border: none;
      background: rgba(153, 27, 27, 0.08);
      color: var(--status-cancelled-text);
      padding: 5px 10px;
      border-radius: 6px;
      font-family: var(--font-sans);
      font-size: var(--text-xs);
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
    }

    .tech-code {
      margin: 8px 0 0;
      padding: 10px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid var(--status-cancelled-border);
      border-radius: 6px;
      font-size: 11.5px;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .timeline-heading {
      margin: 0 0 var(--space-3);
      font-size: var(--text-sm);
      font-weight: 700;
      color: var(--text-primary);
    }

    .timeline-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0;
    }

    .timeline-item {
      position: relative;
      display: flex;
      gap: 12px;
      padding-bottom: 20px;
    }

    .timeline-item:last-child {
      padding-bottom: 0;
    }

    .timeline-item:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 13px;
      top: 28px;
      bottom: 2px;
      width: 2px;
      background: var(--border-color);
    }

    .timeline-item.is-done:not(:last-child)::before {
      background: var(--status-confirmed-border);
    }

    .timeline-marker {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1px solid var(--border-color);
      background: var(--bg-surface);
      color: var(--text-muted);
    }

    .timeline-item.is-done .timeline-marker {
      background: var(--status-confirmed-bg);
      border-color: var(--status-confirmed-border);
      color: var(--status-confirmed-text);
    }

    .timeline-item.is-active .timeline-marker {
      background: var(--status-pending-bg);
      border-color: var(--status-pending-border);
      color: var(--status-pending-text);
    }

    .timeline-item.is-failed .timeline-marker {
      background: var(--status-cancelled-bg);
      border-color: var(--status-cancelled-border);
      color: var(--status-cancelled-text);
    }

    .timeline-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--border-strong);
    }

    .timeline-title {
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
    }

    .timeline-desc {
      margin-top: 2px;
      font-size: var(--text-xs);
      color: var(--text-secondary);
      line-height: 1.45;
    }

    .drawer-footer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .delivery-card {
      background: #FAFAFA;
      border: 1px solid #E5E7EB;
      border-radius: var(--radius-md);
      padding: var(--space-4);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .delivery-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .delivery-card-title {
      font-size: var(--text-sm);
      font-weight: 700;
      color: var(--text-primary);
    }
  `]
})
export class OrderDetailsDrawerComponent {
  readonly open = input<boolean>(false);
  readonly order = input<Order | null>(null);
  readonly productName = input<string | null>(null);
  readonly customerEmail = input<string | null>(null);

  readonly openChange = output<boolean>();
  readonly openChat = output<Order>();

  readonly showTechnical = signal(false);

  toggleTechnical(): void {
    this.showTechnical.update((v) => !v);
  }

  requestSupportChat(ord: Order): void {
    this.openChange.emit(false);
    this.openChat.emit(ord);
  }

  readonly Icons = {
    Check: CheckCircle2,
    Clock,
    Failed: XCircle,
    Alert: AlertTriangle,
    ChevronDown,
    ChevronUp,
    Chat: MessageSquare
  };

  readonly relativeCreated = computed(() => {
    const ord = this.order();
    return ord ? `Created ${formatRelativeTime(ord.createdAt)}` : '';
  });

  readonly failureInfo = computed(() => mapFailureReason(this.order()?.failureReason));

  readonly timelineSteps = computed<TimelineStep[]>(() => {
    const ord = this.order();
    if (!ord) return [];

    if (ord.status === 'CONFIRMED') {
      return [
        {
          key: 'placed',
          title: 'Order placed',
          description: `Order #${ord.id} accepted for ${ord.quantity} unit(s) of ${ord.sku}.`,
          state: 'done'
        },
        {
          key: 'reserved',
          title: 'Inventory reserved',
          description: 'Stock verified and locked in inventory-service.',
          state: 'done'
        },
        {
          key: 'confirmed',
          title: 'Confirmed',
          description: 'Order fulfillment confirmed and ready.',
          state: 'done'
        }
      ];
    }

    if (ord.status === 'PENDING') {
      return [
        {
          key: 'placed',
          title: 'Order placed',
          description: `Order #${ord.id} queued for event processing.`,
          state: 'done'
        },
        {
          key: 'reserved',
          title: 'Inventory reservation in progress',
          description: 'Awaiting stock confirmation event from inventory-service...',
          state: 'active'
        },
        {
          key: 'confirmed',
          title: 'Confirmed',
          description: 'Completes automatically once stock is reserved.',
          state: 'upcoming'
        }
      ];
    }

    const failedAt = this.failureInfo().failedStep;
    return [
      {
        key: 'placed',
        title: 'Order placed',
        description: `Order #${ord.id} submitted for ${ord.sku}.`,
        state: 'done'
      },
      {
        key: 'reserved',
        title: failedAt === 'reserved' ? 'Inventory reservation failed' : 'Inventory reserved',
        description:
          failedAt === 'reserved'
            ? this.failureInfo().friendly
            : 'Stock check completed.',
        state: failedAt === 'reserved' ? 'failed' : 'done'
      },
      {
        key: 'confirmed',
        title: 'Order cancelled',
        description:
          failedAt === 'confirmed'
            ? this.failureInfo().friendly
            : 'Order was automatically cancelled and released.',
        state: failedAt === 'confirmed' ? 'failed' : 'upcoming'
      }
    ];
  });
}
