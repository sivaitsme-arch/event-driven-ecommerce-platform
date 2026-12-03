import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule, Package } from 'lucide-angular';
import { SkeletonComponent } from './skeleton.component';

type IconData = typeof Package;

@Component({
  selector: 'of-stat-card',
  standalone: true,
  imports: [LucideAngularModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card of-stat-card">
      <div class="of-stat-top">
        <span class="of-stat-label">{{ label() }}</span>
        @if (icon(); as ic) {
          <span class="of-stat-icon" [class]="'tone-' + tone()" aria-hidden="true">
            <lucide-icon [img]="ic" [size]="16" />
          </span>
        }
      </div>

      @if (loading()) {
        <div class="of-stat-loading">
          <of-skeleton width="58%" height="28px" />
          <of-skeleton width="42%" height="14px" />
        </div>
      } @else {
        <div class="of-stat-value tabular-nums" [class.is-mono]="mono()">{{ value() }}</div>
        <div class="of-stat-foot">
          @if (delta()) {
            <span class="of-stat-delta" [class]="'delta-' + deltaTone()">{{ delta() }}</span>
          }
          @if (subtext()) {
            <span class="of-stat-sub">{{ subtext() }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .of-stat-card {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      padding: var(--space-5);
      height: 100%;
    }

    .of-stat-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }

    .of-stat-label {
      font-size: var(--text-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
    }

    .of-stat-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: var(--bg-muted);
      color: var(--text-secondary);
    }

    .of-stat-icon.tone-accent {
      background: var(--accent-tint);
      color: var(--accent-primary);
    }

    .of-stat-icon.tone-success {
      background: var(--status-confirmed-bg);
      color: var(--status-confirmed-text);
    }

    .of-stat-icon.tone-warning {
      background: var(--status-pending-bg);
      color: var(--status-pending-text);
    }

    .of-stat-icon.tone-danger {
      background: var(--status-cancelled-bg);
      color: var(--status-cancelled-text);
    }

    .of-stat-value {
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.15;
      color: var(--text-primary);
    }

    .of-stat-value.is-mono {
      font-family: var(--font-mono);
    }

    .of-stat-foot {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      flex-wrap: wrap;
      min-height: 18px;
    }

    .of-stat-delta {
      font-size: 11.5px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 999px;
    }

    .of-stat-delta.delta-positive {
      background: var(--status-confirmed-bg);
      color: var(--status-confirmed-text);
    }

    .of-stat-delta.delta-negative {
      background: var(--status-cancelled-bg);
      color: var(--status-cancelled-text);
    }

    .of-stat-delta.delta-neutral {
      background: var(--bg-muted);
      color: var(--text-secondary);
    }

    .of-stat-sub {
      font-size: var(--text-xs);
      color: var(--text-secondary);
    }

    .of-stat-loading {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-top: 4px;
    }
  `]
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly subtext = input<string | null>(null);
  readonly delta = input<string | null>(null);
  readonly deltaTone = input<'positive' | 'negative' | 'neutral'>('neutral');
  readonly icon = input<IconData | null>(null);
  readonly tone = input<'default' | 'accent' | 'success' | 'warning' | 'danger'>('default');
  readonly mono = input(true);
  readonly loading = input(false);
}
