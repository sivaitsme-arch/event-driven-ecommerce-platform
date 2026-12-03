import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'of-live-indicator',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="of-live" [class.is-paused]="paused()" [attr.title]="label()">
      <span class="of-live-dot" aria-hidden="true"></span>
      <span class="of-live-badge">Live</span>
      <span class="of-live-sep" aria-hidden="true">·</span>
      <span class="of-live-time tabular-nums">{{ label() }}</span>
    </div>
  `,
  styles: [`
    .of-live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 11px;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-full);
      font-size: var(--text-xs);
      color: var(--text-secondary);
      white-space: nowrap;
      box-shadow: var(--shadow-xs);
    }

    .of-live-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #16A34A;
      box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.16);
      animation: of-pulse 1.8s ease-in-out infinite;
      flex-shrink: 0;
    }

    .of-live.is-paused .of-live-dot {
      background: #D97706;
      box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.15);
      animation: none;
    }

    .of-live-badge {
      font-weight: 700;
      color: var(--text-primary);
    }

    .of-live-sep {
      color: var(--border-strong);
    }

    .of-live-time {
      color: var(--text-secondary);
    }

    @media (max-width: 520px) {
      .of-live-sep,
      .of-live-time {
        display: none;
      }
    }
  `]
})
export class LiveIndicatorComponent {
  readonly label = input<string>('Updated just now');
  readonly paused = input<boolean>(false);
}
