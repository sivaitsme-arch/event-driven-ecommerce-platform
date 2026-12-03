import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'of-brand-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="sp-logo-badge" [class.is-dark]="surface() === 'dark'" [style.width.px]="size()" [style.height.px]="size()" aria-hidden="true">
      <svg [attr.width]="iconSize()" [attr.height]="iconSize()" viewBox="0 0 24 24" fill="none">
        <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" stroke-width="2" />
        <path
          d="M3.5 12H8L10.2 8.5L13.3 15.5L15.6 12H20.5"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
  `,
  styles: [`
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }

    .sp-logo-badge {
      border-radius: 9px;
      background: var(--accent-primary);
      color: #FFFFFF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: var(--shadow-xs);
    }

    .sp-logo-badge.is-dark {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.24);
      color: #FFFFFF;
    }
  `]
})
export class BrandLogoComponent {
  readonly size = input<number>(32);
  readonly surface = input<'light' | 'dark'>('light');

  iconSize(): number {
    return Math.round(this.size() * 0.62);
  }
}
