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
import { Eye, EyeOff, LucideAngularModule } from 'lucide-angular';

let nextInputId = 0;

@Component({
  selector: 'of-input',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => InputComponent),
      multi: true
    }
  ],
  template: `
    <div class="of-field" [class.has-error]="!!error()">
      @if (label()) {
        <label class="of-field-label" [attr.for]="inputId">
          <span>{{ label() }}</span>
          @if (required()) {
            <span class="of-required" aria-hidden="true">*</span>
          }
        </label>
      }

      <div class="of-input-wrap" [class.is-disabled]="isDisabled()">
        <input
          [id]="inputId"
          class="of-input-el"
          [class.is-mono]="mono()"
          [class.has-trailing]="showPasswordToggle()"
          [type]="effectiveType()"
          [placeholder]="placeholder()"
          [value]="internalValue()"
          [disabled]="isDisabled()"
          [readonly]="readonly()"
          [attr.min]="min()"
          [attr.max]="max()"
          [attr.step]="step()"
          [attr.autocomplete]="autocomplete()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="describedById()"
          (input)="onInput($event)"
          (blur)="onBlur()"
        />

        @if (showPasswordToggle() && type() === 'password') {
          <button
            type="button"
            class="of-input-toggle"
            (click)="togglePassword()"
            [attr.aria-label]="passwordVisible() ? 'Hide password' : 'Show password'"
            [attr.aria-pressed]="passwordVisible()"
          >
            <lucide-icon [img]="passwordVisible() ? EyeOffIcon : EyeIcon" [size]="16" />
          </button>
        }
      </div>

      @if (error()) {
        <p class="of-field-error" [id]="errorId" role="alert">{{ error() }}</p>
      } @else if (hint()) {
        <p class="of-field-hint" [id]="hintId">{{ hint() }}</p>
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

    .of-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .of-input-el {
      width: 100%;
      height: 40px;
      background: var(--bg-surface);
      color: var(--text-primary);
      border: 1px solid var(--border-input);
      border-radius: var(--radius-sm);
      padding: 0 12px;
      font-family: var(--font-sans);
      font-size: var(--text-base);
      outline: none;
      transition:
        border-color var(--duration-fast) var(--ease-standard),
        box-shadow var(--duration-fast) var(--ease-standard),
        background-color var(--duration-fast) var(--ease-standard);
    }

    .of-input-el.is-mono {
      font-family: var(--font-mono);
      font-size: var(--text-sm);
    }

    .of-input-el.has-trailing {
      padding-right: 40px;
    }

    .of-input-el::placeholder {
      color: var(--text-muted);
    }

    .of-input-el:hover:not(:disabled) {
      border-color: var(--border-strong);
    }

    .of-input-el:focus {
      border-color: var(--accent-primary);
      box-shadow: var(--focus-ring);
    }

    .of-field.has-error .of-input-el {
      border-color: var(--status-cancelled-text);
    }

    .of-field.has-error .of-input-el:focus {
      box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.16);
    }

    .of-input-el:disabled {
      background: var(--bg-muted);
      color: var(--text-muted);
      cursor: not-allowed;
    }

    .of-input-toggle {
      position: absolute;
      right: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      border-radius: 6px;
      cursor: pointer;
      transition: background-color var(--duration-fast) var(--ease-standard), color var(--duration-fast) var(--ease-standard);
    }

    .of-input-toggle:hover {
      background: var(--bg-muted);
      color: var(--text-primary);
    }

    .of-field-hint,
    .of-field-error {
      margin: 0;
      font-size: var(--text-xs);
      line-height: 1.4;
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
export class InputComponent implements ControlValueAccessor {
  readonly inputId = `of-input-${++nextInputId}`;
  readonly hintId = `${this.inputId}-hint`;
  readonly errorId = `${this.inputId}-error`;

  readonly label = input<string>('');
  readonly type = input<'text' | 'email' | 'password' | 'number' | 'search' | 'date'>('text');
  readonly placeholder = input<string>('');
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readonly = input(false);
  readonly disabled = input(false);
  readonly mono = input(false);
  readonly showPasswordToggle = input(false);
  readonly min = input<number | string | null>(null);
  readonly max = input<number | string | null>(null);
  readonly step = input<number | string | null>(null);
  readonly autocomplete = input<string | null>(null);
  readonly value = input<string | number | null>(null);

  readonly valueChange = output<string>();

  readonly EyeIcon = Eye;
  readonly EyeOffIcon = EyeOff;

  readonly passwordVisible = signal(false);
  private readonly cvaValue = signal<string | number>('');
  private readonly cvaDisabled = signal(false);

  readonly internalValue = computed(() => {
    const ext = this.value();
    return ext !== null ? String(ext) : String(this.cvaValue() ?? '');
  });

  readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());

  readonly effectiveType = computed(() => {
    if (this.type() === 'password' && this.showPasswordToggle() && this.passwordVisible()) {
      return 'text';
    }
    return this.type();
  });

  readonly describedById = computed(() => {
    if (this.error()) return this.errorId;
    if (this.hint()) return this.hintId;
    return null;
  });

  private onChange: (val: unknown) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: unknown): void {
    this.cvaValue.set(val === null || val === undefined ? '' : String(val));
  }

  registerOnChange(fn: (val: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.cvaValue.set(raw);
    if (this.type() === 'number') {
      const parsed = raw === '' ? null : Number(raw);
      this.onChange(parsed);
    } else {
      this.onChange(raw);
    }
    this.valueChange.emit(raw);
  }

  onBlur(): void {
    this.onTouched();
  }

  togglePassword(): void {
    this.passwordVisible.update((v) => !v);
  }
}
