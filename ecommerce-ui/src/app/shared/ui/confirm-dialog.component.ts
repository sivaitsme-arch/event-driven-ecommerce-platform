import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, Dialog, DialogModule, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, Injectable, inject } from '@angular/core';
import { AlertTriangle, LucideAngularModule, X } from 'lucide-angular';
import { Observable, map } from 'rxjs';
import { ButtonComponent } from './button.component';

export interface ConfirmDialogData {
  title: string;
  message: string;
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

@Component({
  selector: 'of-confirm-dialog',
  standalone: true,
  imports: [DialogModule, A11yModule, LucideAngularModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="of-dialog"
      cdkTrapFocus
      cdkTrapFocusAutoCapture
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="of-confirm-title"
      aria-describedby="of-confirm-desc"
    >
      <div class="of-dialog-head">
        <div class="of-dialog-icon" [class.is-danger]="data.tone === 'danger'" aria-hidden="true">
          <lucide-icon [img]="WarnIcon" [size]="20" />
        </div>
        <button
          type="button"
          class="of-dialog-close"
          (click)="dialogRef.close(false)"
          aria-label="Close dialog"
        >
          <lucide-icon [img]="CloseIcon" [size]="16" />
        </button>
      </div>

      <h2 id="of-confirm-title" class="of-dialog-title">{{ data.title }}</h2>
      <p id="of-confirm-desc" class="of-dialog-msg">{{ data.message }}</p>

      @if (data.itemName) {
        <div class="of-dialog-item mono">{{ data.itemName }}</div>
      }

      <div class="of-dialog-actions">
        <button ofButton variant="secondary" type="button" (click)="dialogRef.close(false)">
          {{ data.cancelLabel || 'Cancel' }}
        </button>
        <button
          ofButton
          [variant]="data.tone === 'danger' ? 'danger' : 'primary'"
          type="button"
          (click)="dialogRef.close(true)"
        >
          {{ data.confirmLabel || 'Confirm' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .of-dialog-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-4);
    }

    .of-dialog-icon {
      width: 40px;
      height: 40px;
      border-radius: var(--radius-md);
      background: var(--accent-tint);
      color: var(--accent-primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .of-dialog-icon.is-danger {
      background: var(--status-cancelled-bg);
      color: var(--status-cancelled-text);
    }

    .of-dialog-close {
      border: none;
      background: transparent;
      color: var(--text-muted);
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .of-dialog-close:hover {
      background: var(--bg-muted);
      color: var(--text-primary);
    }

    .of-dialog-title {
      margin: 0 0 8px;
      font-size: var(--text-lg);
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.015em;
    }

    .of-dialog-msg {
      margin: 0;
      font-size: var(--text-sm);
      color: var(--text-secondary);
      line-height: 1.55;
    }

    .of-dialog-item {
      margin-top: var(--space-3);
      padding: 10px 12px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      color: var(--text-primary);
      font-weight: 600;
      font-size: var(--text-sm);
    }

    .of-dialog-actions {
      margin-top: var(--space-6);
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
    }
  `]
})
export class ConfirmDialogComponent {
  readonly dialogRef = inject(DialogRef<boolean>);
  readonly data = inject<ConfirmDialogData>(DIALOG_DATA);

  readonly WarnIcon = AlertTriangle;
  readonly CloseIcon = X;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly dialog = inject(Dialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialogComponent, {
      data,
      backdropClass: 'of-backdrop',
      panelClass: 'of-dialog-pane',
      hasBackdrop: true,
      disableClose: false,
      autoFocus: 'first-tabbable',
      restoreFocus: true
    });
    return ref.closed.pipe(map((result) => result === true));
  }
}

export { DialogModule };
