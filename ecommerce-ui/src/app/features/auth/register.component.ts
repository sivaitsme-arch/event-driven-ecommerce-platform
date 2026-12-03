import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowRight,
  Check,
  LucideAngularModule,
  ShieldCheck,
  ShoppingBag
} from 'lucide-angular';
import { BRAND } from '../../core/brand';
import { UserRole } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { ButtonComponent, InputComponent, ToastService } from '../../shared/ui';
import { AuthShellComponent } from './auth-shell.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideAngularModule,
    AuthShellComponent,
    InputComponent,
    ButtonComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-shell>
      <div class="auth-form-card">
        <div class="auth-form-head">
          <h1>Create your account</h1>
          <p>Select your workspace role and set up your credentials.</p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-error" role="alert">
            <lucide-icon [img]="Icons.Alert" [size]="16" aria-hidden="true" />
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="stack" novalidate>
          <div class="of-field">
            <span class="of-field-label">Account type</span>
            <div class="role-picker" role="radiogroup" aria-label="Account type">
              <button
                type="button"
                class="role-option"
                [class.is-selected]="selectedRole() === 'ROLE_CUSTOMER'"
                role="radio"
                [attr.aria-checked]="selectedRole() === 'ROLE_CUSTOMER'"
                (click)="selectRole('ROLE_CUSTOMER')"
              >
                <div class="role-option-head">
                  <lucide-icon [img]="Icons.Bag" [size]="17" aria-hidden="true" />
                  @if (selectedRole() === 'ROLE_CUSTOMER') {
                    <lucide-icon [img]="Icons.Check" [size]="15" aria-hidden="true" />
                  }
                </div>
                <span class="role-option-title">Customer</span>
                <span class="role-option-desc">Browse catalog, place orders, and track reservation status.</span>
              </button>

              <button
                type="button"
                class="role-option"
                [class.is-selected]="selectedRole() === 'ROLE_ADMIN'"
                role="radio"
                [attr.aria-checked]="selectedRole() === 'ROLE_ADMIN'"
                (click)="selectRole('ROLE_ADMIN')"
              >
                <div class="role-option-head">
                  <lucide-icon [img]="Icons.Shield" [size]="17" aria-hidden="true" />
                  @if (selectedRole() === 'ROLE_ADMIN') {
                    <lucide-icon [img]="Icons.Check" [size]="15" aria-hidden="true" />
                  }
                </div>
                <span class="role-option-title">Administrator</span>
                <span class="role-option-desc">Manage catalog SKUs, adjust stock, and review order operations.</span>
              </button>
            </div>
          </div>

          <of-input
            label="Work email"
            type="email"
            formControlName="email"
            placeholder="alex@company.com"
            autocomplete="email"
            [required]="true"
            [error]="emailError()"
          />

          <of-input
            label="Password"
            type="password"
            formControlName="password"
            placeholder="Minimum 8 characters"
            autocomplete="new-password"
            [showPasswordToggle]="true"
            [required]="true"
            [error]="passwordError()"
          />

          <div class="pw-strength" aria-live="polite">
            <div class="pw-strength-bars" aria-hidden="true">
              <span class="pw-bar" [class]="strengthLevel() >= 1 ? strengthClass() : ''"></span>
              <span class="pw-bar" [class]="strengthLevel() >= 2 ? strengthClass() : ''"></span>
              <span class="pw-bar" [class]="strengthLevel() >= 3 ? strengthClass() : ''"></span>
            </div>
            <span class="pw-strength-label">{{ strengthHint() }}</span>
          </div>

          <button
            ofButton
            variant="primary"
            size="lg"
            type="submit"
            [fullWidth]="true"
            [loading]="loading()"
            [disabled]="loading()"
          >
            <span>{{ loading() ? 'Creating account...' : 'Create account' }}</span>
            @if (!loading()) {
              <lucide-icon [img]="Icons.Arrow" [size]="16" aria-hidden="true" />
            }
          </button>
        </form>
      </div>

      <p class="auth-switch">
        Already have an account? <a routerLink="/login">Sign in</a>
      </p>
    </app-auth-shell>
  `
})
export class RegisterComponent {
  readonly brand = BRAND;
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly Icons = {
    Alert: AlertCircle,
    Arrow: ArrowRight,
    Bag: ShoppingBag,
    Shield: ShieldCheck,
    Check
  };

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['ROLE_CUSTOMER' as UserRole, [Validators.required]]
  });

  private readonly passwordVal = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  readonly selectedRole = toSignal(this.form.controls.role.valueChanges, {
    initialValue: 'ROLE_CUSTOMER' as UserRole
  });

  readonly strengthLevel = computed(() => {
    const pw = this.passwordVal() ?? '';
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
    return Math.max(1, score);
  });

  readonly strengthClass = computed(() => {
    const lvl = this.strengthLevel();
    if (lvl <= 1) return 'tone-weak';
    if (lvl === 2) return 'tone-fair';
    return 'tone-strong';
  });

  readonly strengthHint = computed(() => {
    const pw = this.passwordVal() ?? '';
    if (!pw) return 'Use at least 8 characters with letters and a number.';
    const lvl = this.strengthLevel();
    if (lvl <= 1) return 'Weak password — add uppercase letters or numbers.';
    if (lvl === 2) return 'Fair password — add a number or symbol for stronger protection.';
    return 'Strong password.';
  });

  selectRole(role: UserRole): void {
    this.form.controls.role.setValue(role);
  }

  emailError(): string | null {
    const ctrl = this.form.controls.email;
    if (!ctrl.invalid || (!ctrl.touched && !this.submitted())) return null;
    if (ctrl.hasError('required')) return 'Email address is required.';
    if (ctrl.hasError('email')) return 'Enter a valid email address.';
    return null;
  }

  passwordError(): string | null {
    const ctrl = this.form.controls.password;
    if (!ctrl.invalid || (!ctrl.touched && !this.submitted())) return null;
    if (ctrl.hasError('required')) return 'Password is required.';
    if (ctrl.hasError('minlength')) return 'Password must be at least 8 characters.';
    return null;
  }

  submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Account created', `Welcome to ${this.brand.name}.`);
        this.router.navigate([this.authService.isAdmin() ? '/dashboard' : '/products']);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = extractErrorMessage(err, 'Registration failed');
        this.errorMessage.set(msg);
        this.toast.error('Registration failed', msg);
      }
    });
  }
}
