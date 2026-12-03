import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AlertCircle, ArrowRight, LucideAngularModule } from 'lucide-angular';
import { BRAND } from '../../core/brand';
import { AuthService } from '../../core/services/auth.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { ButtonComponent, InputComponent, ToastService } from '../../shared/ui';
import { AuthShellComponent } from './auth-shell.component';

@Component({
  selector: 'app-login',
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
          <h1>Sign in to {{ brand.name }}</h1>
          <p>Enter your account credentials to continue.</p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-error" role="alert">
            <lucide-icon [img]="AlertIcon" [size]="16" aria-hidden="true" />
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="stack" novalidate>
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
            placeholder="Enter your password"
            autocomplete="current-password"
            [showPasswordToggle]="true"
            [required]="true"
            [error]="passwordError()"
          />

          <button
            ofButton
            variant="primary"
            size="lg"
            type="submit"
            [fullWidth]="true"
            [loading]="loading()"
            [disabled]="loading()"
          >
            <span>{{ loading() ? 'Signing in...' : 'Sign in' }}</span>
            @if (!loading()) {
              <lucide-icon [img]="ArrowIcon" [size]="16" aria-hidden="true" />
            }
          </button>
        </form>
      </div>

      <p class="auth-switch">
        New to {{ brand.name }}? <a routerLink="/register">Create an account</a>
      </p>
    </app-auth-shell>
  `
})
export class LoginComponent {
  readonly brand = BRAND;
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly AlertIcon = AlertCircle;
  readonly ArrowIcon = ArrowRight;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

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

    this.authService.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Signed in', `Connected to ${this.brand.name}.`);
        this.router.navigate([this.authService.isAdmin() ? '/dashboard' : '/products']);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = extractErrorMessage(err, 'Invalid email or password');
        this.errorMessage.set(msg);
        this.toast.error('Sign-in failed', msg);
      }
    });
  }
}
