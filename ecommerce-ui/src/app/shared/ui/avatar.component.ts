import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'of-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="of-avatar"
      [class]="'size-' + size() + ' variant-' + variant()"
      [attr.aria-label]="label() || email() || 'User avatar'"
    >
      {{ initials() }}
    </span>
  `,
  styles: [`
    .of-avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius-full);
      font-weight: 700;
      letter-spacing: 0.02em;
      flex-shrink: 0;
      user-select: none;
    }

    .of-avatar.size-sm {
      width: 28px;
      height: 28px;
      font-size: 11px;
    }

    .of-avatar.size-md {
      width: 34px;
      height: 34px;
      font-size: 12px;
    }

    .of-avatar.size-lg {
      width: 42px;
      height: 42px;
      font-size: 14px;
    }

    .of-avatar.variant-accent {
      background: var(--accent-tint);
      color: var(--accent-primary);
      border: 1px solid var(--accent-tint-border);
    }

    .of-avatar.variant-dark {
      background: rgba(255, 255, 255, 0.12);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.16);
    }

    .of-avatar.variant-neutral {
      background: var(--bg-muted);
      color: var(--text-primary);
      border: 1px solid var(--border-color);
    }
  `]
})
export class AvatarComponent {
  readonly email = input<string | null>(null);
  readonly label = input<string | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly variant = input<'accent' | 'dark' | 'neutral'>('accent');

  readonly initials = computed(() => {
    const source = (this.label() || this.email() || 'OF').trim();
    const localPart = source.includes('@') ? source.split('@')[0] : source;
    const segments = localPart.split(/[\s._-]+/).filter(Boolean);
    if (segments.length >= 2) {
      return `${segments[0][0]}${segments[1][0]}`.toUpperCase();
    }
    return localPart.slice(0, 2).toUpperCase() || 'OF';
  });
}
