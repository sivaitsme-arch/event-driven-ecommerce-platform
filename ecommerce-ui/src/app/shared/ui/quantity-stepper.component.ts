import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideAngularModule, Minus, Plus } from 'lucide-angular';

@Component({
  selector: 'of-quantity-stepper',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="of-stepper" [class.is-sm]="size() === 'sm'" [class.is-disabled]="disabled()">
      <button
        type="button"
        class="of-step-btn"
        (click)="decrement()"
        [disabled]="disabled() || value() <= min()"
        aria-label="Decrease quantity"
      >
        <lucide-icon [img]="MinusIcon" [size]="14" />
      </button>

      <input
        type="number"
        class="of-step-input mono"
        [value]="value()"
        [min]="min()"
        [max]="max()"
        [disabled]="disabled()"
        aria-label="Quantity"
        (change)="onDirectInput($event)"
      />

      <button
        type="button"
        class="of-step-btn"
        (click)="increment()"
        [disabled]="disabled() || value() >= max()"
        aria-label="Increase quantity"
      >
        <lucide-icon [img]="PlusIcon" [size]="14" />
      </button>
    </div>
  `,
  styles: [`
    .of-stepper {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--border-input);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      overflow: hidden;
      height: 38px;
    }

    .of-stepper.is-sm {
      height: 32px;
    }

    .of-stepper.is-disabled {
      opacity: 0.55;
      background: var(--bg-muted);
    }

    .of-step-btn {
      width: 34px;
      height: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: none;
      background: transparent;
      color: var(--text-primary);
      cursor: pointer;
      transition: background-color var(--duration-fast) var(--ease-standard);
    }

    .of-stepper.is-sm .of-step-btn {
      width: 28px;
    }

    .of-step-btn:hover:not(:disabled) {
      background: var(--bg-muted);
    }

    .of-step-btn:disabled {
      color: var(--text-muted);
      cursor: not-allowed;
    }

    .of-step-input {
      width: 48px;
      height: 100%;
      border: none;
      border-left: 1px solid var(--border-color);
      border-right: 1px solid var(--border-color);
      background: transparent;
      color: var(--text-primary);
      text-align: center;
      font-size: var(--text-sm);
      font-weight: 600;
      outline: none;
      -moz-appearance: textfield;
    }

    .of-step-input::-webkit-inner-spin-button,
    .of-step-input::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
  `]
})
export class QuantityStepperComponent {
  readonly value = input<number>(1);
  readonly min = input<number>(1);
  readonly max = input<number>(999);
  readonly disabled = input<boolean>(false);
  readonly size = input<'sm' | 'md'>('md');

  readonly valueChange = output<number>();

  readonly MinusIcon = Minus;
  readonly PlusIcon = Plus;

  decrement(): void {
    const next = Math.max(this.min(), this.value() - 1);
    if (next !== this.value()) {
      this.valueChange.emit(next);
    }
  }

  increment(): void {
    const next = Math.min(this.max(), this.value() + 1);
    if (next !== this.value()) {
      this.valueChange.emit(next);
    }
  }

  onDirectInput(event: Event): void {
    const raw = Number((event.target as HTMLInputElement).value);
    if (Number.isNaN(raw)) {
      this.valueChange.emit(this.min());
      return;
    }
    const clamped = Math.min(this.max(), Math.max(this.min(), Math.round(raw)));
    this.valueChange.emit(clamped);
  }
}
