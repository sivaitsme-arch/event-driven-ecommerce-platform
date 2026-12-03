import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  output,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ChevronDown, LucideAngularModule } from 'lucide-angular';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

let nextSelectId = 0;

@Component({
  selector: 'of-select',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true
    }
  ],
  template: `
    <div class="of-field" [class.has-error]="!!error()">
      @if (label()) {
        <label class="of-field-label" [attr.for]="selectId">
          <span>{{ label() }}</span>
          @if (required()) {
            <span class="of-required" aria-hidden="true">*</span>
          }
        </label>
      }

      <div class="of-select-wrap">
        <select
          [id]="selectId"
          class="of-select-el"
          [class.of-select-sm]="size() === 'sm'"
          [value]="internalValue()"
          [disabled]="isDisabled()"
          [attr.aria-label]="ariaLabel() || label() || placeholder() || 'Select option'"
          (change)="onSelectChange($event)"
          (blur)="onBlur()"
        >
          @if (placeholder()) {
            <option value="" disabled [selected]="!internalValue()">{{ placeholder() }}</option>
          }
          @for (opt of options(); track opt.value) {
            <option [value]="opt.value" [disabled]="opt.disabled" [selected]="internalValue() === opt.value">
              {{ opt.label }}
            </option>
          }
        </select>
        <lucide-icon [img]="ChevronIcon" [size]="15" class="of-select-chevron" aria-hidden="true" />
      </div>

      @if (error()) {
        <p class="of-field-error" role="alert">{{ error() }}</p>
      } @else if (hint()) {
        <p class="of-field-hint">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [`
    .of-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .of-field-label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
    }

    .of-required {
      color: var(--status-cancelled-text);
    }

    .of-select-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .of-select-el {
      appearance: none;
      width: 100%;
      height: 40px;
      background: var(--bg-surface);
      color: var(--text-primary);
      border: 1px solid var(--border-input);
      border-radius: var(--radius-sm);
      padding: 0 34px 0 12px;
      font-family: var(--font-sans);
      font-size: var(--text-base);
      font-weight: 500;
      cursor: pointer;
      outline: none;
      transition:
        border-color var(--duration-fast) var(--ease-standard),
        box-shadow var(--duration-fast) var(--ease-standard);
    }

    .of-select-el.of-select-sm {
      height: 34px;
      font-size: var(--text-sm);
      padding: 0 30px 0 10px;
    }

    .of-select-el:hover:not(:disabled) {
      border-color: var(--border-strong);
    }

    .of-select-el:focus {
      border-color: var(--accent-primary);
      box-shadow: var(--focus-ring);
    }

    .of-select-el:disabled {
      background: var(--bg-muted);
      color: var(--text-muted);
      cursor: not-allowed;
    }

    .of-select-chevron {
      position: absolute;
      right: 10px;
      color: var(--text-secondary);
      pointer-events: none;
      display: inline-flex;
    }

    .of-field-hint,
    .of-field-error {
      margin: 0;
      font-size: var(--text-xs);
    }

    .of-field-hint {
      color: var(--text-secondary);
    }

    .of-field-error {
      color: var(--status-cancelled-text);
      font-weight: 500;
    }
  `]
})
export class SelectComponent implements ControlValueAccessor {
  readonly selectId = `of-select-${++nextSelectId}`;

  readonly label = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly options = input<SelectOption[]>([]);
  readonly placeholder = input<string>('');
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly disabled = input(false);
  readonly size = input<'sm' | 'md'>('md');
  readonly value = input<string | null>(null);

  readonly valueChange = output<string>();

  readonly ChevronIcon = ChevronDown;

  private readonly cvaValue = signal<string>('');
  private readonly cvaDisabled = signal(false);

  readonly internalValue = computed(() => {
    const ext = this.value();
    return ext !== null ? ext : this.cvaValue();
  });

  readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: unknown): void {
    this.cvaValue.set(val === null || val === undefined ? '' : String(val));
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  onSelectChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.cvaValue.set(val);
    this.onChange(val);
    this.valueChange.emit(val);
  }

  onBlur(): void {
    this.onTouched();
  }
}
