import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Directive, ElementRef, HostListener, Input, OnChanges, OnDestroy, PLATFORM_ID, SimpleChanges, inject } from '@angular/core';

@Directive({
  selector: '[kReveal]',
  standalone: true
})
export class ScrollRevealDirective implements AfterViewInit, OnDestroy {
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private observer: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const target = this.element.nativeElement;
    target.classList.add('k-reveal');
    this.observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      target.classList.add('is-visible');
      this.observer?.disconnect();
      this.observer = null;
    }, { rootMargin: '0px 0px -48px 0px', threshold: 0.08 });
    this.observer.observe(target);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}

@Directive({
  selector: '[kPointerGlow]',
  standalone: true
})
export class PointerGlowDirective {
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private enabled = false;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.enabled =
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      window.matchMedia('(pointer: fine)').matches;
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!this.enabled || event.pointerType !== 'mouse') return;
    const bounds = this.element.nativeElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    this.element.nativeElement.style.setProperty('--k-pointer-x', `${x.toFixed(1)}%`);
    this.element.nativeElement.style.setProperty('--k-pointer-y', `${y.toFixed(1)}%`);
  }

  @HostListener('pointerleave')
  onPointerLeave(): void {
    this.element.nativeElement.style.removeProperty('--k-pointer-x');
    this.element.nativeElement.style.removeProperty('--k-pointer-y');
  }
}

@Directive({
  selector: '[kMagnetic]',
  standalone: true
})
export class MagneticCtaDirective {
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private enabled = false;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.enabled =
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      window.matchMedia('(pointer: fine)').matches;
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!this.enabled || event.pointerType !== 'mouse') return;
    const bounds = this.element.nativeElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const offsetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 8;
    const offsetY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 6;
    this.element.nativeElement.style.setProperty('--k-magnet-x', `${offsetX.toFixed(2)}px`);
    this.element.nativeElement.style.setProperty('--k-magnet-y', `${offsetY.toFixed(2)}px`);
  }

  @HostListener('pointerleave')
  onPointerLeave(): void {
    this.resetPosition();
  }

  @HostListener('pointercancel')
  onPointerCancel(): void {
    this.resetPosition();
  }

  private resetPosition(): void {
    this.element.nativeElement.style.removeProperty('--k-magnet-x');
    this.element.nativeElement.style.removeProperty('--k-magnet-y');
  }
}

@Directive({
  selector: '[kCountUp]',
  standalone: true
})
export class CountUpDirective implements OnChanges, OnDestroy {
  @Input() kCountUp: number | null = null;
  @Input() kCountUpFallback = '—';
  @Input() kCountUpDecimals = 0;

  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private animationFrame = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['kCountUp']) return;
    this.animateValue();
  }

  ngOnDestroy(): void {
    if (this.animationFrame && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.animationFrame);
    }
  }

  private animateValue(): void {
    if (this.animationFrame && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = 0;
    }

    const target = this.kCountUp;
    if (target === null || !Number.isFinite(target)) {
      this.element.nativeElement.textContent = this.kCountUpFallback;
      return;
    }
    if (!isPlatformBrowser(this.platformId) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.element.nativeElement.textContent = this.format(target);
      return;
    }

    const startedAt = performance.now();
    const duration = 900;
    const update = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.element.nativeElement.textContent = this.format(target * eased);
      if (progress < 1) {
        this.animationFrame = window.requestAnimationFrame(update);
      } else {
        this.animationFrame = 0;
      }
    };
    this.animationFrame = window.requestAnimationFrame(update);
  }

  private format(value: number): string {
    const decimals = Math.max(0, Math.min(3, Math.trunc(this.kCountUpDecimals)));
    return value.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }
}
