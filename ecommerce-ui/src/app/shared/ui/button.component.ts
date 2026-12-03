import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Loader2, LucideAngularModule } from 'lucide-angular';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'button[ofButton], a[ofButton]',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'of-btn',
    '[class.of-btn--primary]': 'variant() === "primary"',
    '[class.of-btn--secondary]': 'variant() === "secondary"',
    '[class.of-btn--ghost]': 'variant() === "ghost"',
    '[class.of-btn--danger]': 'variant() === "danger"',
    '[class.of-btn--sm]': 'size() === "sm"',
    '[class.of-btn--md]': 'size() === "md"',
    '[class.of-btn--lg]': 'size() === "lg"',
    '[class.of-btn--full]': 'fullWidth()',
    '[class.of-btn--icon]': 'iconOnly()',
    '[class.is-loading]': 'loading()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
    '[attr.disabled]': 'isDisabledAttr()'
  },
  template: `
    @if (loading()) {
      <lucide-icon [img]="LoaderIcon" [size]="spinnerSize()" class="of-btn-spin" aria-hidden="true" />
    }
    <ng-content />
  `
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('secondary');
  readonly size = input<ButtonSize>('md');
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly fullWidth = input(false);
  readonly iconOnly = input(false);

  readonly LoaderIcon = Loader2;

  readonly spinnerSize = computed(() => (this.size() === 'sm' ? 14 : 16));
  readonly isDisabledAttr = computed(() => (this.disabled() || this.loading() ? '' : null));
}
