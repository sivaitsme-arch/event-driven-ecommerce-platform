import { CdkMenuModule } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  X
} from 'lucide-angular';
import { filter } from 'rxjs';
import { BRAND } from './core/brand';
import { AuthService } from './core/services/auth.service';
import { AvatarComponent, BrandLogoComponent, ToastContainerComponent } from './shared/ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    CdkMenuModule,
    LucideAngularModule,
    AvatarComponent,
    BrandLogoComponent,
    ToastContainerComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  readonly brand = BRAND;
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly mobileNavOpen = signal(false);
  readonly currentUrl = signal(this.router.url);
  readonly breadcrumb = signal('Products');
  readonly clientReady = signal(false);

  readonly isAuthRoute = computed(() => {
    const url = this.currentUrl();
    return url.startsWith('/login') || url.startsWith('/register');
  });

  readonly showShell = computed(
    () => this.clientReady() && this.authService.isAuthenticated() && !this.isAuthRoute()
  );

  readonly avatarMenuPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 }
  ];

  readonly Icons = {
    Dashboard: LayoutDashboard,
    Products: Package,
    Orders: ShoppingCart,
    AdminOrders: ClipboardList,
    Inventory: Boxes,
    Bag: ShoppingBag,
    LogOut,
    ChevronDown,
    ChevronRight,
    Menu,
    Close: X,
    Shield: ShieldCheck,
    User
  };

  constructor() {
    afterNextRender(() => {
      this.clientReady.set(true);
    });

    this.updateRouteMeta();
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((e) => {
        this.currentUrl.set(e.urlAfterRedirects);
        this.mobileNavOpen.set(false);
        this.updateRouteMeta();
      });
  }

  private updateRouteMeta(): void {
    let route = this.activatedRoute;
    while (route.firstChild) {
      route = route.firstChild;
    }
    const label = route.snapshot.data['breadcrumb'] as string | undefined;
    if (label) {
      this.breadcrumb.set(label);
    } else if (this.router.url.includes('admin/orders')) {
      this.breadcrumb.set('Admin Orders');
    } else if (this.router.url.includes('admin/inventory')) {
      this.breadcrumb.set('Inventory Overview');
    } else if (this.router.url.includes('dashboard')) {
      this.breadcrumb.set('Dashboard');
    } else if (this.router.url.includes('orders')) {
      this.breadcrumb.set('Orders');
    } else {
      this.breadcrumb.set('Products');
    }
  }

  signOut(): void {
    this.mobileNavOpen.set(false);
    this.authService.logout();
  }
}
