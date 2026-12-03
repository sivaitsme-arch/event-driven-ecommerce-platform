import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Check, LucideAngularModule, Package, Truck } from 'lucide-angular';
import { DeliveryStatus } from '../../core/models/api.models';

interface DeliveryStepDef {
  key: Exclude<DeliveryStatus, 'NOT_STARTED'>;
  label: string;
}

const DELIVERY_STEPS: DeliveryStepDef[] = [
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' }
];

@Component({
  selector: 'app-delivery-progress',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="dp-wrap"
      [class.is-compact]="compact()"
      role="group"
      [attr.aria-label]="'Delivery status: ' + activeLabel()"
    >
      <div class="dp-track">
        @for (step of stepsWithState(); track step.key; let idx = $index; let last = $last) {
          <div class="dp-step" [class]="'is-' + step.state">
            <div class="dp-node-row">
              <span class="dp-node" [attr.aria-current]="step.state === 'active' ? 'step' : null">
                @if (step.state === 'done') {
                  <lucide-icon [img]="Icons.Check" [size]="compact() ? 10 : 12" aria-hidden="true" />
                } @else if (step.state === 'active') {
                  <span class="dp-active-dot" aria-hidden="true"></span>
                } @else {
                  <span class="dp-upcoming-dot" aria-hidden="true"></span>
                }
              </span>
              @if (!last) {
                <span
                  class="dp-connector"
                  [class.is-filled]="step.state === 'done'"
                  aria-hidden="true"
                ></span>
              }
            </div>
            <span class="dp-label">{{ step.label }}</span>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .dp-wrap {
      width: 100%;
    }

    .dp-track {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0;
      align-items: start;
    }

    .dp-step {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .dp-node-row {
      display: flex;
      align-items: center;
      width: 100%;
    }

    .dp-node {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1.5px solid #D1D5DB;
      background: #FFFFFF;
      color: #9CA3AF;
      transition: all 180ms ease;
    }

    .dp-wrap.is-compact .dp-node {
      width: 18px;
      height: 18px;
    }

    .dp-step.is-done .dp-node {
      background: #111827;
      border-color: #111827;
      color: #FFFFFF;
    }

    .dp-step.is-active .dp-node {
      background: #EEF4FA;
      border-color: #111827;
      color: #111827;
      box-shadow: 0 0 0 3px rgba(17, 24, 39, 0.1);
    }

    .dp-active-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #111827;
    }

    .dp-upcoming-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #D1D5DB;
    }

    .dp-connector {
      flex: 1;
      height: 2px;
      background: #E5E7EB;
      margin: 0 4px;
      border-radius: 999px;
      transition: background-color 180ms ease;
    }

    .dp-connector.is-filled {
      background: #111827;
    }

    .dp-label {
      font-size: 11px;
      font-weight: 500;
      color: #6B7280;
      line-height: 1.25;
      padding-right: 4px;
    }

    .dp-wrap.is-compact .dp-label {
      font-size: 10.5px;
    }

    .dp-step.is-done .dp-label {
      color: #374151;
      font-weight: 600;
    }

    .dp-step.is-active .dp-label {
      color: #111827;
      font-weight: 700;
    }
  `]
})
export class DeliveryProgressComponent {
  readonly status = input<DeliveryStatus>('PROCESSING');
  readonly compact = input<boolean>(false);

  readonly Icons = { Check, Package, Truck };

  readonly activeIndex = computed(() => {
    const current = this.status();
    if (current === 'NOT_STARTED') return -1;
    const idx = DELIVERY_STEPS.findIndex((s) => s.key === current);
    return idx >= 0 ? idx : 0;
  });

  readonly activeLabel = computed(() => {
    const idx = this.activeIndex();
    return idx >= 0 ? DELIVERY_STEPS[idx].label : 'Not Started';
  });

  readonly stepsWithState = computed(() => {
    const currentIdx = this.activeIndex();
    const isDelivered = this.status() === 'DELIVERED';
    return DELIVERY_STEPS.map((step, idx) => {
      let state: 'done' | 'active' | 'upcoming' = 'upcoming';
      if (isDelivered || idx < currentIdx) {
        state = 'done';
      } else if (idx === currentIdx) {
        state = 'active';
      }
      return { ...step, state };
    });
  });
}
