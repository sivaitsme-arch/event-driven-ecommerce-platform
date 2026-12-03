import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'of-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="card of-card"
      [class.pad-none]="padding() === 'none'"
      [class.pad-sm]="padding() === 'sm'"
      [class.pad-lg]="padding() === 'lg'"
      [class.is-interactive]="interactive()"
      [class.is-elevated]="elevated()"
    >
      <ng-content />
    </div>
  `,
  styles: [`
    .of-card {
      transition:
        transform var(--duration-base) var(--ease-standard),
        box-shadow var(--duration-base) var(--ease-standard),
        border-color var(--duration-fast) var(--ease-standard);
    }

    .of-card.pad-none {
      padding: 0;
    }

    .of-card.pad-sm {
      padding: var(--space-4);
    }

    .of-card.pad-lg {
      padding: var(--space-6);
    }

    .of-card.is-elevated {
      box-shadow: var(--shadow-sm);
    }

    .of-card.is-interactive:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
      border-color: var(--border-input);
    }
  `]
})
export class CardComponent {
  readonly padding = input<'none' | 'sm' | 'md' | 'lg'>('md');
  readonly interactive = input(false);
  readonly elevated = input(false);
}
