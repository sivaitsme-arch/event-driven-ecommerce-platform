import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Activity, Layers, LucideAngularModule, ShieldCheck } from 'lucide-angular';
import { BRAND } from '../../core/brand';
import { BrandLogoComponent } from '../../shared/ui';

@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [LucideAngularModule, BrandLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-split">
      <section class="auth-brand-pane" [attr.aria-label]="brand.name + ' platform overview'">
        <div class="auth-brand-pattern" aria-hidden="true"></div>

        <div class="auth-brand-top">
          <div class="auth-logo-row">
            <of-brand-logo [size]="34" surface="dark" />
            <span>{{ brand.name }}</span>
          </div>
        </div>

        <div class="auth-brand-content">
          <h2 class="auth-hero-title">{{ brand.tagline }}</h2>
          <p class="auth-hero-copy">
            Reserve SKU stock, track order state transitions, and manage catalog availability in one console.
          </p>

          <ul class="auth-highlights">
            <li class="auth-highlight">
              <span class="auth-highlight-icon" aria-hidden="true">
                <lucide-icon [img]="Icons.Activity" [size]="17" />
              </span>
              <div>
                <div class="auth-highlight-title">Live reservation events</div>
                <div class="auth-highlight-desc">Watch orders move from placed to inventory reserved and confirmed automatically.</div>
              </div>
            </li>

            <li class="auth-highlight">
              <span class="auth-highlight-icon" aria-hidden="true">
                <lucide-icon [img]="Icons.Layers" [size]="17" />
              </span>
              <div>
                <div class="auth-highlight-title">Versioned stock guards</div>
                <div class="auth-highlight-desc">Every order verifies available units before confirmation to prevent overselling.</div>
              </div>
            </li>

            <li class="auth-highlight">
              <span class="auth-highlight-icon" aria-hidden="true">
                <lucide-icon [img]="Icons.ShieldCheck" [size]="17" />
              </span>
              <div>
                <div class="auth-highlight-title">Customer &amp; admin consoles</div>
                <div class="auth-highlight-desc">Catalog ordering for buyers alongside inventory controls, charts, and CSV exports.</div>
              </div>
            </li>
          </ul>
        </div>

        <div class="auth-brand-foot">
          {{ brand.name }} · Order &amp; Inventory Operations
        </div>
      </section>

      <section class="auth-form-pane">
        <div class="auth-form-box">
          <ng-content />
        </div>
      </section>
    </div>
  `
})
export class AuthShellComponent {
  readonly brand = BRAND;
  readonly Icons = {
    Activity,
    Layers,
    ShieldCheck
  };
}
