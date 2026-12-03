import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { ApplicationRef, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AppComponent } from './app.component';
import { BRAND } from './core/brand';
import { Inventory, Order, Product, UserSession } from './core/models/api.models';
import { AuthService } from './core/services/auth.service';
import { InventoryService } from './core/services/inventory.service';
import { OrderService } from './core/services/order.service';
import { ProductService } from './core/services/product.service';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { OrdersComponent } from './features/orders/orders.component';
import { ProductsComponent } from './features/products/products.component';
import { ConfirmDialogService, DrawerComponent } from './shared/ui';

@Component({
  standalone: true,
  imports: [DrawerComponent],
  template: `
    <button type="button" id="drawer-trigger" (click)="open.set(true)">Open</button>
    <of-drawer [open]="open()" (openChange)="open.set($event)" title="Test Drawer">
      <button type="button" id="drawer-inner-btn">Inner Action</button>
    </of-drawer>
  `
})
class DrawerHostComponent {
  readonly open = signal(false);
}

function makeMockAuthService(session: UserSession | null) {
  const userSig = signal<UserSession | null>(session);
  return {
    user: userSig.asReadonly(),
    isAuthenticated: () => userSig() !== null,
    isAdmin: () => userSig()?.role === 'ROLE_ADMIN',
    login: jasmine.createSpy('login'),
    register: jasmine.createSpy('register'),
    logout: jasmine.createSpy('logout'),
    getAccessToken: () => (userSig() ? 'mock-token' : null),
    setSession: (next: UserSession | null) => userSig.set(next)
  };
}

const flush = (ms = 25) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('Stockpulse UI & Bug Fixes', () => {
  const activeFixtures: ComponentFixture<unknown>[] = [];

  function trackFixture<T>(fixture: ComponentFixture<T>): ComponentFixture<T> {
    activeFixtures.push(fixture);
    return fixture;
  }

  afterEach(() => {
    while (activeFixtures.length) {
      activeFixtures.pop()?.destroy();
    }
    const container = document.querySelector('.cdk-overlay-container');
    if (container) {
      container.innerHTML = '';
    }
    TestBed.resetTestingModule();
  });

  it('uses BRAND.name ("Stockpulse") in shell and removes Ops badge', async () => {
    const mockAuth = makeMockAuthService({
      userId: 1,
      email: 'admin@stockpulse.io',
      role: 'ROLE_ADMIN'
    });

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: mockAuth }
      ]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(AppComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain(BRAND.name);
    expect(el.textContent).not.toContain('OrderFlow');
    expect(el.querySelector('.brand-env')).toBeNull();
    expect(el.querySelector('of-toast-container')).toBeTruthy();
  });

  it('Bug 1: avatar menu opens anchored near trigger (not at 0,0) and closes on Sign out', async () => {
    const mockAuth = makeMockAuthService({
      userId: 2,
      email: 'buyer@stockpulse.io',
      role: 'ROLE_CUSTOMER'
    });

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: mockAuth }
      ]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(AppComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const trigger = (fixture.nativeElement as HTMLElement).querySelector(
      '.avatar-menu-trigger'
    ) as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    const triggerRect = trigger.getBoundingClientRect();

    trigger.click();
    fixture.detectChanges();
    await flush();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();
    const menuPanel = overlayContainer.querySelector('.of-menu-panel') as HTMLElement;
    expect(menuPanel).toBeTruthy();

    const menuRect = menuPanel.getBoundingClientRect();
    expect(menuRect.width).toBeGreaterThan(100);
    expect(menuRect.top).toBeGreaterThan(0);
    expect(menuRect.left).toBeGreaterThan(0);
    expect(Math.abs(menuRect.top - triggerRect.bottom)).toBeLessThan(30);

    const signOutBtn = menuPanel.querySelector('.of-menu-item') as HTMLButtonElement;
    signOutBtn.click();
    fixture.detectChanges();
    expect(mockAuth.logout).toHaveBeenCalled();
  });

  it('Bug 2: DrawerComponent attaches portal with visible panel/backdrop, closes on Escape & backdrop, and returns focus', async () => {
    await TestBed.configureTestingModule({
      imports: [DrawerHostComponent]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(DrawerHostComponent));
    fixture.detectChanges();

    const trigger = (fixture.nativeElement as HTMLElement).querySelector(
      '#drawer-trigger'
    ) as HTMLButtonElement;
    trigger.focus();
    trigger.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();
    const drawerEl = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    const backdropEl = overlayContainer.querySelector('.cdk-overlay-backdrop') as HTMLElement;
    expect(drawerEl).toBeTruthy();
    expect(backdropEl).toBeTruthy();

    const rect = drawerEl.getBoundingClientRect();
    expect(rect.width).toBeGreaterThan(300);
    expect(rect.height).toBeGreaterThan(300);

    // Close via Escape
    drawerEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBeFalse();
    expect(overlayContainer.querySelector('.of-drawer')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Re-open and close via backdrop click
    trigger.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    const backdrop2 = overlayContainer.querySelector('.cdk-overlay-backdrop') as HTMLElement;
    expect(backdrop2).toBeTruthy();
    backdrop2.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBeFalse();
    expect(overlayContainer.querySelector('.of-drawer')).toBeNull();
  });

  it('Bug 2: ConfirmDialogService opens CDK dialog and resolves confirmation', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const appRef = TestBed.inject(ApplicationRef);
    const dialogService = TestBed.inject(ConfirmDialogService);
    let result: boolean | undefined;
    dialogService
      .confirm({
        title: 'Delete product?',
        message: 'Permanent delete',
        itemName: 'SKU-1',
        tone: 'danger'
      })
      .subscribe((res) => (result = res));

    appRef.tick();
    await flush();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();
    const dialogEl = overlayContainer.querySelector('.of-dialog') as HTMLElement;
    expect(dialogEl).toBeTruthy();
    expect(dialogEl.textContent).toContain('SKU-1');

    const buttons = dialogEl.querySelectorAll('button');
    const confirmBtn = buttons[buttons.length - 1] as HTMLButtonElement;
    confirmBtn.click();
    appRef.tick();
    expect(result).toBeTrue();
  });

  it('Bug 2: Customer Products Order button opens drawer, stepper respects stock, and Place order calls OrderService', async () => {
    const product: Product = {
      id: 10,
      sku: 'SKU-PRO-1',
      name: 'Studio Display',
      description: '27-inch 5K monitor',
      price: 1599
    };
    const inv: Inventory = {
      id: 1,
      sku: 'SKU-PRO-1',
      availableQuantity: 3,
      reservedQuantity: 0,
      version: 1
    };
    const createdOrder: Order = {
      id: 77,
      userId: 5,
      sku: 'SKU-PRO-1',
      quantity: 2,
      totalPrice: 3198,
      status: 'PENDING',
      failureReason: null,
      createdAt: new Date().toISOString()
    };

    const mockAuth = makeMockAuthService({
      userId: 5,
      email: 'cust@stockpulse.io',
      role: 'ROLE_CUSTOMER'
    });
    const orderSpy = jasmine.createSpyObj('OrderService', ['placeOrder', 'getMyOrders', 'pollOrderStatus']);
    orderSpy.placeOrder.and.returnValue(of(createdOrder));

    await TestBed.configureTestingModule({
      imports: [ProductsComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: ProductService, useValue: { getAllProducts: () => of([product]) } },
        { provide: InventoryService, useValue: { getStockBySku: () => of(inv) } },
        { provide: OrderService, useValue: orderSpy }
      ]
    }).compileComponents();

    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');

    const fixture = trackFixture(TestBed.createComponent(ProductsComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const orderBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Order')) as HTMLButtonElement;
    expect(orderBtn).toBeTruthy();
    orderBtn.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();
    const drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent).toContain('Studio Display');

    const plusBtn = drawer.querySelector('button[aria-label="Increase quantity"]') as HTMLButtonElement;
    plusBtn.click();
    fixture.detectChanges();

    const placeBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Place order')
    ) as HTMLButtonElement;
    placeBtn.click();
    fixture.detectChanges();

    expect(orderSpy.placeOrder).toHaveBeenCalledWith({
      sku: 'SKU-PRO-1',
      quantity: 2,
      unitPrice: 1599
    });
  });

  it('Bug 2: Customer Orders "New order" opens product picker drawer and row click opens timeline drawer', async () => {
    const product: Product = {
      id: 1,
      sku: 'SKU-KEY-1',
      name: 'Mechanical Keyboard',
      description: 'Tactile switches',
      price: 149
    };
    const inv: Inventory = {
      id: 1,
      sku: 'SKU-KEY-1',
      availableQuantity: 8,
      reservedQuantity: 0,
      version: 1
    };
    const order: Order = {
      id: 91,
      userId: 5,
      sku: 'SKU-KEY-1',
      quantity: 1,
      totalPrice: 149,
      status: 'CANCELLED',
      failureReason: 'Insufficient stock for SKU: SKU-KEY-1. Available: 0',
      createdAt: new Date().toISOString()
    };

    const mockAuth = makeMockAuthService({
      userId: 5,
      email: 'cust@stockpulse.io',
      role: 'ROLE_CUSTOMER'
    });

    await TestBed.configureTestingModule({
      imports: [OrdersComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: ProductService, useValue: { getAllProducts: () => of([product]) } },
        { provide: InventoryService, useValue: { getStockBySku: () => of(inv) } },
        {
          provide: OrderService,
          useValue: {
            getMyOrders: () => of([order]),
            placeOrder: () => of(order),
            pollOrderStatus: () => of(order)
          }
        }
      ]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(OrdersComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();

    const newOrderBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('New order')) as HTMLButtonElement;
    newOrderBtn.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    let drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.querySelector('of-select')).toBeTruthy();

    (drawer.querySelector('.of-drawer-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const row = (fixture.nativeElement as HTMLElement).querySelector('tbody tr') as HTMLElement;
    row.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent).toContain('Order #91');
    expect(drawer.textContent).toContain('Fulfillment timeline');
    expect(drawer.textContent).toContain('Sorry, this item is out of stock.');
  });

  it('Bug 2: Admin Products New Product drawer + kebab Edit / Add stock / Delete dialog work', async () => {
    const product: Product = {
      id: 4,
      sku: 'SKU-CAM-4',
      name: '4K Studio Webcam',
      description: 'HDR USB-C camera',
      price: 199
    };
    const inv: Inventory = {
      id: 4,
      sku: 'SKU-CAM-4',
      availableQuantity: 2,
      reservedQuantity: 0,
      version: 1
    };

    const prodSpy = jasmine.createSpyObj('ProductService', [
      'getAllProducts',
      'createProduct',
      'updateProduct',
      'deleteProduct'
    ]);
    prodSpy.getAllProducts.and.returnValue(of([product]));
    prodSpy.createProduct.and.returnValue(of({ ...product, id: 5, sku: 'SKU-NEW-5', name: 'USB Hub' }));
    prodSpy.updateProduct.and.returnValue(of({ ...product, name: '4K Pro Webcam' }));
    prodSpy.deleteProduct.and.returnValue(of(void 0));

    const invSpy = jasmine.createSpyObj('InventoryService', ['getStockBySku', 'addStock']);
    invSpy.getStockBySku.and.returnValue(of(inv));
    invSpy.addStock.and.returnValue(of({ ...inv, availableQuantity: 12 }));

    await TestBed.configureTestingModule({
      imports: [ProductsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        {
          provide: AuthService,
          useValue: makeMockAuthService({ userId: 1, email: 'admin@stockpulse.io', role: 'ROLE_ADMIN' })
        },
        { provide: ProductService, useValue: prodSpy },
        { provide: InventoryService, useValue: invSpy }
      ]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(ProductsComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();

    // 1. New product drawer
    const newProdBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('New product')) as HTMLButtonElement;
    newProdBtn.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    let drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent).toContain('New Product');

    fixture.componentInstance.productForm.setValue({
      sku: 'SKU-NEW-5',
      name: 'USB Hub',
      description: '7-port hub',
      price: 49,
      initialStock: 10
    });
    const submitProdBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create product')
    ) as HTMLButtonElement;
    submitProdBtn.click();
    fixture.detectChanges();
    await flush();

    expect(prodSpy.createProduct).toHaveBeenCalled();
    expect(invSpy.addStock).toHaveBeenCalledWith({ sku: 'SKU-NEW-5', quantity: 10 });

    // 2. Kebab menu > Edit product
    const kebabBtn = (fixture.nativeElement as HTMLElement).querySelector('.kebab-btn') as HTMLButtonElement;
    kebabBtn.click();
    fixture.detectChanges();
    await flush();

    const editItem = Array.from(overlayContainer.querySelectorAll('.of-menu-item')).find((b) =>
      b.textContent?.includes('Edit')
    ) as HTMLButtonElement;
    editItem.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent).toContain('Edit Product');
    fixture.componentInstance.productForm.patchValue({ name: '4K Pro Webcam' });
    const saveEditBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save changes')
    ) as HTMLButtonElement;
    saveEditBtn.click();
    fixture.detectChanges();
    await flush();
    expect(prodSpy.updateProduct).toHaveBeenCalled();

    // 3. Kebab menu > Add stock
    kebabBtn.click();
    fixture.detectChanges();
    await flush();

    const menuItems = Array.from(overlayContainer.querySelectorAll('.of-menu-item')) as HTMLButtonElement[];
    const addStockItem = menuItems.find((b) => b.textContent?.includes('Add stock'))!;
    addStockItem.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    drawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent).toContain('Add Inventory Stock');
    const confirmStockBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm stock')
    ) as HTMLButtonElement;
    confirmStockBtn.click();
    fixture.detectChanges();
    expect(invSpy.addStock).toHaveBeenCalledWith({ sku: 'SKU-CAM-4', quantity: 10 });

    // 4. Kebab menu > Delete confirm dialog
    kebabBtn.click();
    fixture.detectChanges();
    await flush();
    const deleteItem = Array.from(overlayContainer.querySelectorAll('.of-menu-item')).find((b) =>
      b.textContent?.includes('Delete')
    ) as HTMLButtonElement;
    deleteItem.click();
    fixture.detectChanges();
    await flush();

    const dialog = overlayContainer.querySelector('.of-dialog') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('4K Studio Webcam');
    const confirmDeleteBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Delete product')
    ) as HTMLButtonElement;
    confirmDeleteBtn.click();
    fixture.detectChanges();
    expect(prodSpy.deleteProduct).toHaveBeenCalledWith(4);
  });

  it('Bug 3: Login & Register place heading inside card, handle invalid credentials, and support Enter-key submit', async () => {
    const mockAuth = makeMockAuthService(null);
    mockAuth.login.and.returnValue(throwError(() => new Error('Invalid credentials')));

    await TestBed.configureTestingModule({
      imports: [LoginComponent, RegisterComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuth }]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(LoginComponent));
    fixture.detectChanges();

    const card = (fixture.nativeElement as HTMLElement).querySelector('.auth-form-card') as HTMLElement;
    expect(card.querySelector('h1')?.textContent).toContain(`Sign in to ${BRAND.name}`);

    fixture.componentInstance.form.setValue({
      email: 'alex@stockpulse.io',
      password: 'wrongpassword'
    });
    const form = card.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(mockAuth.login).toHaveBeenCalled();
    expect(card.querySelector('.alert-error')).toBeTruthy();

    const regFixture = trackFixture(TestBed.createComponent(RegisterComponent));
    regFixture.detectChanges();
    const regCard = (regFixture.nativeElement as HTMLElement).querySelector('.auth-form-card') as HTMLElement;
    expect(regCard.querySelector('h1')?.textContent).toContain('Create your account');
    expect(regCard.textContent).not.toContain('ROLE_CUSTOMER');
    expect(regCard.textContent).not.toContain('ROLE_ADMIN');
  });

  it('Bug 4: AdminDashboard uses straight line tension 0, integer y-axis min 0, donut center/filter, and Restock drawer', async () => {
    const order: Order = {
      id: 1,
      userId: 1,
      sku: 'SKU-1',
      quantity: 2,
      totalPrice: 200,
      status: 'CONFIRMED',
      failureReason: null,
      createdAt: new Date().toISOString()
    };
    const product: Product = {
      id: 1,
      sku: 'SKU-1',
      name: 'Dock Pro',
      description: 'Thunderbolt dock',
      price: 100
    };
    const inv: Inventory = {
      id: 1,
      sku: 'SKU-1',
      availableQuantity: 2,
      reservedQuantity: 0,
      version: 1
    };

    const invSpy = jasmine.createSpyObj('InventoryService', ['getStockBySku', 'addStock']);
    invSpy.getStockBySku.and.returnValue(of(inv));
    invSpy.addStock.and.returnValue(of({ ...inv, availableQuantity: 17 }));

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        { provide: ProductService, useValue: { getAllProducts: () => of([product]) } },
        { provide: InventoryService, useValue: invSpy },
        { provide: OrderService, useValue: { getMyOrders: () => of([order]) } },
        {
          provide: AuthService,
          useValue: makeMockAuthService({ userId: 1, email: 'admin@stockpulse.io', role: 'ROLE_ADMIN' })
        }
      ]
    }).compileComponents();

    const fixture = trackFixture(TestBed.createComponent(AdminDashboardComponent));
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    const trendDataset = comp.ordersTrendData().datasets[0];
    expect(trendDataset.tension).toBe(0);
    expect(trendDataset.fill).toBe('origin');

    const yScale = comp.ordersTrendOptions?.scales?.['y'] as { min?: number; ticks?: { stepSize?: number } };
    expect(yScale.min).toBe(0);
    expect(yScale.ticks?.stepSize).toBe(1);

    const legendFilter = comp.statusSplitOptions?.plugins?.legend?.labels?.filter;
    expect(legendFilter).toBeDefined();
    if (legendFilter) {
      const chartData = comp.statusSplitData();
      expect(legendFilter({ index: 0, text: 'Confirmed' } as never, chartData)).toBeTrue();
      expect(legendFilter({ index: 1, text: 'Pending' } as never, chartData)).toBeFalse();
      expect(legendFilter({ index: 2, text: 'Cancelled' } as never, chartData)).toBeFalse();
    }

    const restockBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Restock')) as HTMLButtonElement;
    expect(restockBtn).toBeTruthy();
    restockBtn.click();
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();

    const overlayContainer = TestBed.inject(OverlayContainer).getContainerElement();
    const restockDrawer = overlayContainer.querySelector('.of-drawer') as HTMLElement;
    expect(restockDrawer).toBeTruthy();
    expect(restockDrawer.textContent).toContain('Restock SKU');

    const confirmBtn = Array.from(restockDrawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm restock')
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();
    expect(invSpy.addStock).toHaveBeenCalledWith({ sku: 'SKU-1', quantity: 15 });
  });
});
