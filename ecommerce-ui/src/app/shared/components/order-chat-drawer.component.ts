import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import {
  LucideAngularModule,
  MessageSquare,
  Send,
  ShieldCheck
} from 'lucide-angular';
import { Subscription } from 'rxjs';
import { Order, OrderMessageResponse } from '../../core/models/api.models';
import { OrderSupportService } from '../../core/services/order-support.service';
import { extractErrorMessage } from '../../core/utils/error.util';
import { formatRelativeTime } from '../../core/utils/order-format.util';
import { DrawerComponent, SkeletonComponent, ToastService } from '../ui';

@Component({
  selector: 'app-order-chat-drawer',
  standalone: true,
  imports: [DatePipe, LucideAngularModule, DrawerComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <of-drawer
      [open]="open()"
      (openChange)="openChange.emit($event)"
      [title]="order() ? 'Order #' + order()!.id + ' Support' : 'Order Support'"
      [subtitle]="subtitleText()"
      size="chat"
    >
      <div class="chat-thread" #threadContainer aria-live="polite">
        @if (loading()) {
          <div class="chat-loading">
            <of-skeleton width="78%" height="58px" radius="12px" />
            <of-skeleton width="72%" height="58px" radius="12px" />
            <of-skeleton width="82%" height="58px" radius="12px" />
          </div>
        } @else if (errorMessage()) {
          <div class="alert alert-error" role="alert">{{ errorMessage() }}</div>
        } @else if (messages().length === 0) {
          <div class="chat-empty">
            <div class="chat-empty-icon">
              <lucide-icon [img]="Icons.Chat" [size]="20" aria-hidden="true" />
            </div>
            <div class="chat-empty-title">No support messages yet</div>
            <p class="chat-empty-desc">
              Start a conversation about Order #{{ order()?.id }} — replies update automatically.
            </p>
          </div>
        } @else {
          @for (msg of messages(); track msg.id) {
            @let isAdminMsg = msg.senderRole === 'ROLE_ADMIN';
            <div class="msg-row" [class.is-admin]="isAdminMsg" [class.is-customer]="!isAdminMsg">
              <div class="msg-meta">
                @if (isAdminMsg) {
                  <span class="admin-role-tag">
                    <lucide-icon [img]="Icons.Shield" [size]="11" aria-hidden="true" />
                    <span>ADMIN</span>
                  </span>
                }
                <span class="msg-sender">{{ msg.senderEmail }}</span>
                <span class="msg-time" [title]="(msg.createdAt | date:'medium') ?? msg.createdAt">
                  {{ formatTime(msg.createdAt) }}
                </span>
              </div>
              <div class="msg-bubble" [class.bubble-admin]="isAdminMsg" [class.bubble-customer]="!isAdminMsg">
                {{ msg.message }}
              </div>
            </div>
          }
        }
      </div>

      <div drawer-footer class="chat-composer">
        <textarea
          class="chat-input"
          rows="2"
          maxlength="1000"
          placeholder="Write a message about this order... (Enter to send, Shift+Enter for newline)"
          aria-label="Support message"
          [value]="draft()"
          [disabled]="sending() || !order()"
          (input)="draft.set($any($event.target).value)"
          (keydown)="onKeyDown($event)"
        ></textarea>

        <div class="composer-bar">
          <span class="char-counter mono" [class.is-limit]="draft().length >= 950">
            {{ draft().length }}/1000
          </span>
          <button
            type="button"
            class="send-btn"
            [disabled]="!canSend()"
            (click)="send()"
          >
            <lucide-icon [img]="Icons.Send" [size]="14" aria-hidden="true" />
            <span>{{ sending() ? 'Sending...' : 'Send' }}</span>
          </button>
        </div>
      </div>
    </of-drawer>
  `,
  styles: [`
    .chat-thread {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-height: 240px;
    }

    .chat-loading {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .chat-empty {
      margin: auto 0;
      padding: 36px 20px;
      text-align: center;
      background: #FAFAFA;
      border: 1px dashed #E5E7EB;
      border-radius: 12px;
    }

    .chat-empty-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      color: #111827;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 10px;
    }

    .chat-empty-title {
      font-size: var(--text-sm);
      font-weight: 700;
      color: #111827;
    }

    .chat-empty-desc {
      margin: 4px 0 0;
      font-size: var(--text-xs);
      color: var(--text-secondary);
      line-height: 1.45;
    }

    .msg-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-width: 88%;
    }

    .msg-row.is-customer {
      align-self: flex-start;
      align-items: flex-start;
    }

    .msg-row.is-admin {
      align-self: flex-end;
      align-items: flex-end;
    }

    .msg-meta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      font-size: 11px;
      color: var(--text-muted);
    }

    .msg-sender {
      font-weight: 600;
      color: var(--text-secondary);
    }

    .admin-role-tag {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 1px 6px;
      border-radius: 999px;
      background: #EFF6FF;
      color: #1D4ED8;
      border: 1px solid #BFDBFE;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.03em;
    }

    .msg-bubble {
      padding: 10px 13px;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .bubble-customer {
      background: #F3F4F6;
      color: #111827;
      border: 1px solid #E5E7EB;
      border-bottom-left-radius: 4px;
    }

    .bubble-admin {
      background: #EFF6FF;
      color: #111827;
      border: 1px solid #DBEAFE;
      border-bottom-right-radius: 4px;
    }

    .chat-composer {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .chat-input {
      width: 100%;
      resize: none;
      padding: 10px 12px;
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      background: #FFFFFF;
      color: #111827;
      font-family: var(--font-sans);
      font-size: 13px;
      line-height: 1.45;
    }

    .chat-input:focus {
      outline: none;
      border-color: #111827;
    }

    .composer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .char-counter {
      font-size: 11px;
      color: var(--text-muted);
    }

    .char-counter.is-limit {
      color: var(--status-cancelled-text);
      font-weight: 600;
    }

    .send-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid #111827;
      background: #111827;
      color: #FFFFFF;
      font-family: var(--font-sans);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 150ms ease, opacity 150ms ease;
    }

    .send-btn:hover:not(:disabled) {
      background: #1F2937;
    }

    .send-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `]
})
export class OrderChatDrawerComponent {
  private readonly supportService = inject(OrderSupportService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input<boolean>(false);
  readonly order = input<Order | null>(null);
  readonly productName = input<string | null>(null);

  readonly openChange = output<boolean>();

  private readonly threadContainer = viewChild<ElementRef<HTMLElement>>('threadContainer');

  readonly messages = signal<OrderMessageResponse[]>([]);
  readonly loading = signal(false);
  readonly sending = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly draft = signal('');

  readonly Icons = {
    Chat: MessageSquare,
    Send,
    Shield: ShieldCheck
  };

  readonly subtitleText = computed(() => {
    const ord = this.order();
    if (!ord) return null;
    const pName = this.productName();
    return pName && pName !== ord.sku ? `${pName} · ${ord.sku}` : ord.sku;
  });

  readonly canSend = computed(() => {
    const text = this.draft().trim();
    return !!this.order() && text.length > 0 && text.length <= 1000 && !this.sending();
  });

  private pollSub: Subscription | null = null;
  private lastMessageCount = 0;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const ord = this.order();

      this.pollSub?.unsubscribe();
      this.pollSub = null;

      if (!isOpen || !ord || !isPlatformBrowser(this.platformId)) {
        return;
      }

      this.loading.set(true);
      this.errorMessage.set(null);
      this.lastMessageCount = 0;

      this.pollSub = this.supportService.pollMessages(ord.id, 3000).subscribe({
        next: (list) => {
          const grew = list.length > this.lastMessageCount;
          this.lastMessageCount = list.length;
          this.messages.set(list);
          this.loading.set(false);
          this.errorMessage.set(null);
          if (grew) {
            this.scrollToBottom();
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Unable to load support messages'));
        }
      });
    }, { allowSignalWrites: true });

    this.destroyRef.onDestroy(() => {
      this.pollSub?.unsubscribe();
    });
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  send(): void {
    const ord = this.order();
    const content = this.draft().trim();
    if (!ord || !content || content.length > 1000 || this.sending()) {
      return;
    }

    this.sending.set(true);
    this.supportService.sendMessage(ord.id, content).subscribe({
      next: (created) => {
        this.sending.set(false);
        this.draft.set('');
        this.messages.update((curr) =>
          curr.some((m) => m.id === created.id) ? curr : [...curr, created]
        );
        this.lastMessageCount = this.messages().length;
        this.scrollToBottom();
      },
      error: (err) => {
        this.sending.set(false);
        this.toast.error('Failed to send message', extractErrorMessage(err, 'Please try again.'));
      }
    });
  }

  formatTime(iso: string): string {
    return formatRelativeTime(iso);
  }

  private scrollToBottom(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    queueMicrotask(() => {
      const el = this.threadContainer()?.nativeElement;
      if (el) {
        const scrollParent = el.parentElement;
        if (scrollParent) {
          scrollParent.scrollTop = scrollParent.scrollHeight;
        }
        el.lastElementChild?.scrollIntoView({ block: 'end' });
      }
    });
  }
}
