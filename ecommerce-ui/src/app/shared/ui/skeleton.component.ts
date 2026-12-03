import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'of-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="of-skeleton"
      [class.is-circle]="variant() === 'circle'"
      [style.width]="width()"
      [style.height]="height()"
      [style.border-radius]="variant() === 'circle' ? '9999px' : radius()"
      aria-hidden="true"
    ></span>
  `,
  styles: [`
    :host {
      display: inline-flex;
      max-width: 100%;
    }

    .of-skeleton {
      display: block;
      background: linear-gradient(90deg, #ECE9E2 25%, #F5F3EE 50%, #ECE9E2 75%);
      background-size: 200% 100%;
      animation: of-shimmer 1.4s ease-in-out infinite;
    }
  `]
})
export class SkeletonComponent {
  readonly width = input('100%');
  readonly height = input('16px');
  readonly radius = input('6px');
  readonly variant = input<'text' | 'rect' | 'circle'>('text');
}
