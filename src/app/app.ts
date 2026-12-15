import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Header } from './components/header/header';
import { Footer } from './components/footer/footer';

declare global {
  interface Window {
    goatcounter?: {
      no_onload?: boolean;
      count?: (vars?: { path?: string; title?: string; referrer?: string; event?: boolean }) => void;
    };
  }
}

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    Header,
    Footer
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('itw-portfolio');
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private pendingPath: string | null = null;
  private retryTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        this.trackPageView(event.urlAfterRedirects);
      });

    this.destroyRef.onDestroy(() => {
      if (this.retryTimer) {
        clearInterval(this.retryTimer);
        this.retryTimer = null;
      }
    });
  }

  private trackPageView(path: string): void {
    if (typeof window === 'undefined') {
      return;
    }

    const fullPath = `${window.location.host}${path}`;

    if (typeof window.goatcounter?.count === 'function') {
      this.pendingPath = null;
      window.goatcounter.count({ path: fullPath });
      return;
    }

    // count.js loads asynchronously; send the latest path once it is ready
    this.pendingPath = fullPath;
    if (this.retryTimer) {
      return;
    }

    let attempts = 0;
    this.retryTimer = setInterval(() => {
      attempts++;
      if (typeof window.goatcounter?.count === 'function') {
        if (this.pendingPath !== null) {
          window.goatcounter.count({ path: this.pendingPath });
          this.pendingPath = null;
        }
        clearInterval(this.retryTimer!);
        this.retryTimer = null;
      } else if (attempts >= 25) {
        clearInterval(this.retryTimer!);
        this.retryTimer = null;
      }
    }, 200);
  }
}
