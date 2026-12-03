import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, Subscription, filter, fromEvent, interval, merge, startWith, switchMap } from 'rxjs';

export class LivePoller {
  private readonly lastUpdatedMs = signal<number | null>(null);
  private readonly nowMs = signal<number>(Date.now());
  private readonly pausedSignal = signal<boolean>(false);
  private readonly syncingSignal = signal<boolean>(false);
  private readonly manualTrigger$ = new Subject<void>();

  private sub: Subscription | null = null;

  readonly isPaused = this.pausedSignal.asReadonly();
  readonly isSyncing = this.syncingSignal.asReadonly();
  readonly hasSynced = computed(() => this.lastUpdatedMs() !== null);

  readonly statusText = computed(() => {
    if (this.pausedSignal()) {
      return 'Paused (tab hidden)';
    }
    const updated = this.lastUpdatedMs();
    if (!updated) {
      return 'Connecting...';
    }
    const diff = Math.max(0, Math.floor((this.nowMs() - updated) / 1000));
    if (diff < 3) return 'Updated just now';
    if (diff < 60) return `Updated ${diff}s ago`;
    const mins = Math.floor(diff / 60);
    return `Updated ${mins}m ago`;
  });

  constructor(
    private readonly platformId: object,
    private readonly destroyRef: DestroyRef,
    private readonly intervalMs = 8000
  ) {
    if (isPlatformBrowser(this.platformId)) {
      this.pausedSignal.set(document.visibilityState === 'hidden');

      interval(1000)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.nowMs.set(Date.now()));

      fromEvent(document, 'visibilitychange')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          const hidden = document.visibilityState === 'hidden';
          this.pausedSignal.set(hidden);
          if (!hidden) {
            this.manualTrigger$.next();
          }
        });
    }
  }

  start(onTick: (isManual: boolean) => void): void {
    this.sub?.unsubscribe();

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const auto$ = interval(this.intervalMs).pipe(
      filter(() => document.visibilityState !== 'hidden')
    );

    this.sub = merge(
      this.manualTrigger$.pipe(startWith(undefined)),
      auto$
    )
      .pipe(
        switchMap((val) => {
          const isManual = val === undefined;
          onTick(isManual);
          return EMPTY;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  triggerNow(): void {
    this.manualTrigger$.next();
  }

  markSyncing(syncing: boolean): void {
    this.syncingSignal.set(syncing);
  }

  markUpdated(): void {
    const ts = Date.now();
    this.lastUpdatedMs.set(ts);
    this.nowMs.set(ts);
    this.syncingSignal.set(false);
  }
}
