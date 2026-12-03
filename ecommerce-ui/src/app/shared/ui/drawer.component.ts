import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { PortalModule, TemplatePortal } from '@angular/cdk/portal';
import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

let nextDrawerId = 0;

@Component({
  selector: 'of-drawer',
  standalone: true,
  imports: [OverlayModule, PortalModule, A11yModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #drawerTpl>
      <aside
        class="of-drawer"
        [class]="'size-' + size()"
        cdkTrapFocus
        cdkTrapFocusAutoCapture
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
      >
        <div class="of-drawer-header">
          <div class="of-drawer-titles">
            <h2 [id]="titleId">{{ title() }}</h2>
            @if (subtitle()) {
              <p class="of-drawer-subtitle">{{ subtitle() }}</p>
            }
          </div>
          <button
            type="button"
            class="of-drawer-close"
            (click)="close()"
            aria-label="Close panel"
          >
            <lucide-icon [img]="CloseIcon" [size]="18" />
          </button>
        </div>

        <div class="of-drawer-body">
          <ng-content />
        </div>

        <div class="of-drawer-footer">
          <ng-content select="[drawer-footer]" />
        </div>
      </aside>
    </ng-template>
  `
})
export class DrawerComponent {
  readonly titleId = `of-drawer-title-${++nextDrawerId}`;

  readonly open = input<boolean>(false);
  readonly title = input<string>('');
  readonly subtitle = input<string | null>(null);
  readonly size = input<'sm' | 'md' | 'lg' | 'chat'>('md');
  readonly closeOnBackdrop = input<boolean>(true);

  readonly openChange = output<boolean>();

  readonly CloseIcon = X;

  private readonly overlay = inject(Overlay);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly drawerTpl = viewChild.required<TemplateRef<unknown>>('drawerTpl');

  private overlayRef: OverlayRef | null = null;
  private previousActiveElement: HTMLElement | null = null;
  private destroyed = false;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }
      // Schedule portal attachment outside the signal effect phase so CDK TrapFocus /
      // QueryList updates do not trigger NG0600 signal-write errors.
      queueMicrotask(() => {
        if (this.destroyed) return;
        if (this.open() && isOpen) {
          this.attachDrawer();
        } else if (!this.open()) {
          this.detachDrawer();
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.detachDrawer(false);
    });
  }

  close(): void {
    this.openChange.emit(false);
  }

  private attachDrawer(): void {
    if (this.overlayRef?.hasAttached()) {
      return;
    }

    const active = document.activeElement;
    this.previousActiveElement = active instanceof HTMLElement ? active : null;

    const positionStrategy = this.overlay.position().global().right('0').top('0');

    this.overlayRef = this.overlay.create({
      positionStrategy,
      height: '100%',
      maxWidth: '100vw',
      hasBackdrop: true,
      backdropClass: 'of-backdrop',
      panelClass: 'of-drawer-pane',
      scrollStrategy: this.overlay.scrollStrategies.block()
    });

    const portal = new TemplatePortal(this.drawerTpl(), this.viewContainerRef);
    this.overlayRef.attach(portal);
    this.overlayRef.updatePosition();
    this.cdr.markForCheck();

    this.overlayRef.backdropClick().subscribe(() => {
      if (this.closeOnBackdrop()) {
        this.close();
      }
    });

    this.overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      }
    });
  }

  private detachDrawer(restoreFocus = true): void {
    const ref = this.overlayRef;
    this.overlayRef = null;
    if (ref) {
      ref.dispose();
      if (restoreFocus && this.previousActiveElement && document.contains(this.previousActiveElement)) {
        const el = this.previousActiveElement;
        this.previousActiveElement = null;
        queueMicrotask(() => el.focus());
      } else {
        this.previousActiveElement = null;
      }
    }
  }
}
