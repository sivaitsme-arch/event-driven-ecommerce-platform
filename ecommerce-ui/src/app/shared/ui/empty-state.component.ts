import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideAngularModule, PackageOpen } from 'lucide-angular';
import { ButtonComponent } from './button.component';

type IconData = typeof PackageOpen;

@Component({
  selector: 'of-empty-state',
  standalone: true,
  imports: [LucideAngularModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="of-empty">
      <div class="of-empty-icon" aria-hidden="true">
        <lucide-icon [img]="icon()" [size]="24" />
      </div>
      <h3 class="of-empty-title">{{ title() }}</h3>
      @if (description()) {
        <p class="of-empty-desc">{{ description() }}</p>
      }
      @if (actionLabel()) {
        <div class="of-empty-action">
          <button ofButton variant="secondary" size="sm" type="button" (click)="action.emit()">
            @if (actionIcon(); as aIcon) {
              <lucide-icon [img]="aIcon" [size]="15" aria-hidden="true" />
            }
            <span>{{ actionLabel() }}</span>
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .of-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: var(--space-10) var(--space-6);
    }

    .of-empty-icon {
      width: 48px;
      height: 48px;
      border-radius: var(--radius);
      background: var(--bg-muted);
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: var(--space-3);
      border: 1px solid var(--border-color);
    }

    .of-empty-title {
      margin: 0 0 6px;
      font-size: var(--text-md);
      font-weight: 600;
      color: var(--text-primary);
    }

    .of-empty-desc {
      margin: 0;
      max-width: 380px;
      font-size: var(--text-sm);
      color: var(--text-secondary);
      line-height: 1.5;
    }

    .of-empty-action {
      margin-top: var(--space-4);
    }
  `]
})
export class EmptyStateComponent {
  readonly icon = input<IconData>(PackageOpen);
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  readonly actionLabel = input<string | null>(null);
  readonly actionIcon = input<IconData | null>(null);

  readonly action = output<void>();
}
