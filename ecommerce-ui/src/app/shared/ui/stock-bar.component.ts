import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'of-stock-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="of-stock-bar" [class.is-compact]="compact()">
      @if (showCounts()) {
        <div class="of-stock-labels">
          <span class="of-stock-status" [class]="'tone-' + tone()">{{ statusText() }}</span>
          @if (reserved() > 0) {
            <span class="of-stock-reserved mono">{{ reserved() }} reserved</span>
          }
        </div>
      }

      <div
        class="of-stock-track"
        role="progressbar"
        [attr.aria-valuenow]="available()"
        aria-valuemin="0"
        [attr.aria-valuemax]="effectiveCapacity()"
        [attr.aria-label]="statusText()"
      >
        <div
          class="of-stock-fill"
          [class]="'tone-' + tone()"
          [style.width.%]="fillPercent()"
        ></div>
      </div>
    </div>
  `,
  styles: [`
    .of-stock-bar {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
    }

    .of-stock-labels {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--text-xs);
    }

    .of-stock-status {
      font-weight: 600;
    }

    .of-stock-status.tone-healthy {
      color: var(--status-confirmed-text);
    }

    .of-stock-status.tone-low {
      color: var(--status-pending-text);
    }

    .of-stock-status.tone-out {
      color: var(--status-cancelled-text);
    }

    .of-stock-status.tone-unseeded {
      color: var(--text-muted);
    }

    .of-stock-reserved {
      color: var(--text-muted);
      font-size: 11px;
    }

    .of-stock-track {
      height: 6px;
      width: 100%;
      background: var(--bg-muted);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .of-stock-bar.is-compact .of-stock-track {
      height: 5px;
    }

    .of-stock-fill {
      height: 100%;
      border-radius: var(--radius-full);
      transition: width 250ms var(--ease-standard), background-color 200ms var(--ease-standard);
    }

    .of-stock-fill.tone-healthy {
      background: #1B7A4B;
    }

    .of-stock-fill.tone-low {
      background: #D97706;
    }

    .of-stock-fill.tone-out {
      background: #DC2626;
    }

    .of-stock-fill.tone-unseeded {
      background: var(--border-input);
    }
  `]
})
export class StockBarComponent {
  readonly available = input<number | null>(null);
  readonly reserved = input<number>(0);
  readonly capacity = input<number | null>(null);
  readonly lowThreshold = input<number>(5);
  readonly showCounts = input<boolean>(true);
  readonly compact = input<boolean>(false);

  readonly tone = computed<'healthy' | 'low' | 'out' | 'unseeded'>(() => {
    const qty = this.available();
    if (qty === null || qty === undefined) return 'unseeded';
    if (qty <= 0) return 'out';
    if (qty < this.lowThreshold()) return 'low';
    return 'healthy';
  });

  readonly statusText = computed(() => {
    const qty = this.available();
    if (qty === null || qty === undefined) return 'Stock unseeded';
    if (qty <= 0) return 'Out of stock';
    if (qty < this.lowThreshold()) return `Only ${qty} left`;
    return `${qty} in stock`;
  });

  readonly effectiveCapacity = computed(() => {
    const qty = this.available() ?? 0;
    const cap = this.capacity();
    if (cap && cap > 0) return cap;
    return Math.max(25, qty + this.reserved());
  });

  readonly fillPercent = computed(() => {
    const qty = this.available();
    if (qty === null || qty <= 0) return 0;
    return Math.min(100, Math.max(6, Math.round((qty / this.effectiveCapacity()) * 100)));
  });
}
