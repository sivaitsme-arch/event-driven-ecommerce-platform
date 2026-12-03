import { LiveAnnouncer } from '@angular/cdk/a11y';
import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  LucideAngularModule,
  X,
  XCircle
} from 'lucide-angular';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly announcer = inject(LiveAnnouncer);

  private nextId = 1;
  private readonly toastsSignal = signal<ToastItem[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  success(title: string, message?: string, durationMs = 4000): void {
    this.show('success', title, message, durationMs);
  }

  error(title: string, message?: string, durationMs = 5500): void {
    this.show('error', title, message, durationMs);
  }

  warning(title: string, message?: string, durationMs = 4500): void {
    this.show('warning', title, message, durationMs);
  }

  info(title: string, message?: string, durationMs = 3800): void {
    this.show('info', title, message, durationMs);
  }

  show(tone: ToastTone, title: string, message?: string, durationMs = 4000): void {
    const id = this.nextId++;
    const item: ToastItem = { id, tone, title, message };
    this.toastsSignal.update((curr) => [...curr.slice(-3), item]);

    if (isPlatformBrowser(this.platformId)) {
      const politeness = tone === 'error' ? 'assertive' : 'polite';
      this.announcer.announce(message ? `${title}. ${message}` : title, politeness);
      if (durationMs > 0) {
        setTimeout(() => this.dismiss(id), durationMs);
      }
    }
  }

  dismiss(id: number): void {
    this.toastsSignal.update((curr) => curr.filter((t) => t.id !== id));
  }
}

@Component({
  selector: 'of-toast-container',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="of-toast-region" aria-live="polite" aria-label="Notifications">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="of-toast" [class]="'tone-' + toast.tone" role="status">
          <div class="of-toast-icon" aria-hidden="true">
            @switch (toast.tone) {
              @case ('success') {
                <lucide-icon [img]="CheckIcon" [size]="18" />
              }
              @case ('error') {
                <lucide-icon [img]="ErrorIcon" [size]="18" />
              }
              @case ('warning') {
                <lucide-icon [img]="WarnIcon" [size]="18" />
              }
              @default {
                <lucide-icon [img]="InfoIcon" [size]="18" />
              }
            }
          </div>

          <div class="of-toast-body">
            <div class="of-toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="of-toast-msg">{{ toast.message }}</div>
            }
          </div>

          <button
            type="button"
            class="of-toast-close"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            <lucide-icon [img]="CloseIcon" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .of-toast-region {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: var(--z-toast);
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
      pointer-events: none;
    }

    @media (max-width: 640px) {
      .of-toast-region {
        right: 16px;
        bottom: 16px;
      }
    }

    .of-toast {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 13px 14px;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-left-width: 4px;
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      animation: of-scale-in 180ms var(--ease-standard);
    }

    .of-toast.tone-success {
      border-left-color: #166534;
    }

    .of-toast.tone-success .of-toast-icon {
      color: var(--status-confirmed-text);
    }

    .of-toast.tone-error {
      border-left-color: #991B1B;
    }

    .of-toast.tone-error .of-toast-icon {
      color: var(--status-cancelled-text);
    }

    .of-toast.tone-warning {
      border-left-color: #B45309;
    }

    .of-toast.tone-warning .of-toast-icon {
      color: var(--status-pending-text);
    }

    .of-toast.tone-info {
      border-left-color: var(--accent-primary);
    }

    .of-toast.tone-info .of-toast-icon {
      color: var(--accent-primary);
    }

    .of-toast-icon {
      display: inline-flex;
      margin-top: 1px;
      flex-shrink: 0;
    }

    .of-toast-body {
      flex: 1;
      min-width: 0;
    }

    .of-toast-title {
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--text-primary);
      line-height: 1.35;
    }

    .of-toast-msg {
      margin-top: 2px;
      font-size: var(--text-xs);
      color: var(--text-secondary);
      line-height: 1.4;
      word-break: break-word;
    }

    .of-toast-close {
      border: none;
      background: transparent;
      color: var(--text-muted);
      width: 24px;
      height: 24px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color var(--duration-fast) var(--ease-standard), color var(--duration-fast) var(--ease-standard);
    }

    .of-toast-close:hover {
      background: var(--bg-muted);
      color: var(--text-primary);
    }
  `]
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  readonly CheckIcon = CheckCircle2;
  readonly ErrorIcon = XCircle;
  readonly WarnIcon = AlertTriangle;
  readonly InfoIcon = Info;
  readonly CloseIcon = X;
}
