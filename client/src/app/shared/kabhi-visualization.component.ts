import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, Input, OnDestroy, PLATFORM_ID, ViewChild, inject } from '@angular/core';

export type KabhiVisualizationKind = 'neural' | 'globe' | 'recommendations' | 'growth' | 'universe';

@Component({
  selector: 'kahbi-visualization',
  standalone: true,
  template: `
    <div #frame class="visualization-frame" [attr.data-kind]="kind" role="img" [attr.aria-label]="description">
      <div class="visualization-poster" aria-hidden="true">
        <span class="poster-orbit orbit-a"></span><span class="poster-orbit orbit-b"></span>
        <i class="poster-node node-a"></i><i class="poster-node node-b"></i><i class="poster-node node-c"></i>
        <i class="poster-node node-d"></i><i class="poster-node node-e"></i>
      </div>
      <canvas #canvas aria-hidden="true"></canvas>
      @if (kind === 'recommendations') {
        <div class="flow-labels" aria-hidden="true"><span>YOU</span><span>KABHI AI</span><span>RESTAURANT</span></div>
      }
      @if (kind === 'growth') {
        <div class="growth-labels" aria-hidden="true"><span>MENU DISCOVERY</span><span>RESTAURANT INSIGHTS</span><small>Illustrative visualization</small></div>
      }
      @if (kind === 'universe') {
        <div class="universe-labels" aria-hidden="true"><span>ARABIC</span><span>INDIAN</span><span>ITALIAN</span><span>ASIAN</span></div>
      }
    </div>
  `,
  styleUrl: './kabhi-visualization.component.css'
})
export class KabhiVisualizationComponent implements AfterViewInit, OnDestroy {
  @Input() kind: KabhiVisualizationKind = 'neural';
  @Input() description = 'An abstract KABHI food discovery visualization.';
  @ViewChild('frame', { static: true }) private frame!: ElementRef<HTMLDivElement>;
  @ViewChild('canvas', { static: true }) private canvas!: ElementRef<HTMLCanvasElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private renderer: import('three').WebGLRenderer | null = null;
  private scene: import('three').Scene | null = null;
  private camera: import('three').PerspectiveCamera | null = null;
  private network: import('three').Group | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private animationFrame = 0;
  private pointerTarget: Element | null = null;
  private loading = false;
  private visible = false;
  private destroyed = false;
  private reducedMotion = false;
  private pointerX = 0;
  private pointerY = 0;
  private targetRotationX = 0;
  private targetRotationY = 0;
  private growthBars: { mesh: import('three').Mesh; height: number }[] = [];
  private orderDots: import('three').Mesh[] = [];
  private growthProgress = 0;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (
      this.reducedMotion ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) ||
      (device.deviceMemory !== undefined && device.deviceMemory <= 2) ||
      device.connection?.saveData
    ) return;

    if ('IntersectionObserver' in window) {
      this.intersectionObserver = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) void this.loadScene();
        else this.stopAnimation();
      }, { rootMargin: '120px' });
      this.intersectionObserver.observe(this.frame.nativeElement);
    } else {
      this.visible = true;
      void this.loadScene();
    }

    if (window.matchMedia('(pointer: fine)').matches) {
      this.pointerTarget = this.frame.nativeElement.closest('.hero') ?? this.frame.nativeElement;
      this.pointerTarget.addEventListener('pointermove', this.onPointerMove);
      this.pointerTarget.addEventListener('pointerleave', this.onPointerLeave);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.intersectionObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.pointerTarget?.removeEventListener('pointermove', this.onPointerMove);
    this.pointerTarget?.removeEventListener('pointerleave', this.onPointerLeave);
    this.disposeGraphics();
  }

  private async loadScene(): Promise<void> {
    if (this.renderer || this.loading || this.destroyed || !this.visible) return;
    this.loading = true;

    try {
      const THREE = await import('three');
      if (this.destroyed || !this.visible) return;

      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas.nativeElement,
        alpha: true,
        antialias: false,
        powerPreference: 'low-power'
      });
      this.renderer = renderer;
      const frame = this.frame.nativeElement;
      const width = Math.max(frame.clientWidth, 1);
      const height = Math.max(frame.clientHeight, 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1 : 1.25));
      renderer.setSize(width, height, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      camera.position.z = this.kind === 'globe' || this.kind === 'universe' ? 5 : 6;
      const network = new THREE.Group();
      scene.add(network);
      this.scene = scene;
      this.camera = camera;
      this.network = network;
      this.createScene(THREE, scene, network);

      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(frame);
      this.resize();
      this.renderFrame();
      if (!this.reducedMotion) this.startAnimation();
    } catch (error) {
      this.disposeGraphics();
      console.error('KABHI visualization could not initialize; showing the static fallback.', error);
    } finally {
      this.loading = false;
    }
  }

  private createScene(THREE: typeof import('three'), scene: import('three').Scene, network: import('three').Group): void {
    const count = this.kind === 'globe' ? 90 : this.kind === 'universe' ? 75 : 64;
    const positions: import('three').Vector3[] = [];
    const seed = this.kind.length * 971;
    let randomSeed = seed;
    const random = () => {
      randomSeed = (randomSeed * 16807) % 2147483647;
      return (randomSeed - 1) / 2147483646;
    };

    for (let index = 0; index < count; index += 1) {
      let point: import('three').Vector3;
      if (this.kind === 'globe') {
        const y = 1 - (index / (count - 1)) * 2;
        const radius = Math.sqrt(1 - y * y);
        const angle = Math.PI * (3 - Math.sqrt(5)) * index;
        point = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      } else if (this.kind === 'universe') {
        const cluster = index % 4;
        const centers = [
          new THREE.Vector3(-1.25, 0.6, 0),
          new THREE.Vector3(1.2, 0.55, -0.2),
          new THREE.Vector3(-0.9, -0.75, 0.15),
          new THREE.Vector3(0.9, -0.75, 0.2)
        ];
        point = centers[cluster].clone().add(new THREE.Vector3((random() - 0.5) * 0.85, (random() - 0.5) * 0.8, (random() - 0.5) * 0.8));
      } else {
        const column = index % 8;
        const row = Math.floor(index / 8);
        point = new THREE.Vector3((column - 3.5) * 0.42, (3.5 - row) * 0.38, (random() - 0.5) * 0.9);
      }
      positions.push(point);
    }

    const pointGeometry = new THREE.BufferGeometry().setFromPoints(positions);
    network.add(new THREE.Points(pointGeometry, new THREE.PointsMaterial({
      color: '#E9C56B',
      size: this.kind === 'globe' ? 0.045 : 0.055,
      transparent: true,
      opacity: 0.86,
      sizeAttenuation: true
    })));

    const linePoints: import('three').Vector3[] = [];
    for (let index = 0; index < positions.length; index += 1) {
      const next = positions[(index + 1) % positions.length];
      linePoints.push(positions[index], next);
      if (index % 4 === 0) linePoints.push(positions[index], positions[(index + 9) % positions.length]);
    }
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(linePoints);
    network.add(new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({
      color: '#511C3C',
      transparent: true,
      opacity: this.kind === 'neural' ? 0.26 : 0.34
    })));

    if (this.kind === 'growth') {
      for (let index = 0; index < 8; index += 1) {
        const height = 0.3 + random() * 1.4;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 1, 0.16),
          new THREE.MeshBasicMaterial({ color: index % 2 ? '#511C3C' : '#E9C56B', transparent: true, opacity: 0.82 })
        );
        bar.scale.y = this.reducedMotion ? height : 0.025;
        bar.position.set((index - 3.5) * 0.27, -0.85 + bar.scale.y / 2, 0.45);
        scene.add(bar);
        this.growthBars.push({ mesh: bar, height });
      }
      for (let index = 0; index < 3; index += 1) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#E9C56B' })
        );
        dot.position.set(-1.4 + index * 1.25, -0.34, 0.62);
        scene.add(dot);
        this.orderDots.push(dot);
      }
    }
  }

  private readonly onPointerMove: EventListener = (event): void => {
    if (!(event instanceof PointerEvent)) return;
    const bounds = this.frame.nativeElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    this.pointerX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    this.pointerY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    this.targetRotationY = this.pointerX * 0.16;
    this.targetRotationX = this.pointerY * 0.1;
  };

  private readonly onPointerLeave = (): void => {
    this.targetRotationX = 0;
    this.targetRotationY = 0;
  };

  private readonly resize = (): void => {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(this.frame.nativeElement.clientWidth, 1);
    const height = Math.max(this.frame.nativeElement.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderFrame();
  };

  private startAnimation(): void {
    if (this.animationFrame || !this.visible) return;
    const animate = (time: number) => {
      if (!this.renderer || !this.network || !this.visible || this.destroyed) {
        this.animationFrame = 0;
        return;
      }
      this.network.rotation.y += (this.targetRotationY - this.network.rotation.y) * 0.035 + 0.0007;
      this.network.rotation.x += (this.targetRotationX - this.network.rotation.x) * 0.035;
      if (this.kind === 'growth') {
        this.growthProgress = Math.min(1, this.growthProgress + 0.008);
        const progress = 1 - Math.pow(1 - this.growthProgress, 3);
        this.growthBars.forEach(({ mesh, height }) => {
          mesh.scale.y = Math.max(0.025, height * progress);
          mesh.position.y = -0.85 + mesh.scale.y / 2;
        });
        this.orderDots.forEach((dot, index) => {
          const progressAlong = (time * 0.00012 + index / this.orderDots.length) % 1;
          dot.position.set(-1.5 + progressAlong * 3, -0.34 + Math.sin(progressAlong * Math.PI * 2) * 0.08, 0.62);
        });
      }
      this.renderFrame();
      this.animationFrame = window.requestAnimationFrame(animate);
    };
    this.animationFrame = window.requestAnimationFrame(animate);
  }

  private stopAnimation(): void {
    if (this.animationFrame && isPlatformBrowser(this.platformId)) window.cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
  }

  private renderFrame(): void {
    if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
  }

  private disposeGraphics(): void {
    this.stopAnimation();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.renderer?.dispose();
    this.scene?.traverse((object) => {
      if (!('geometry' in object)) return;
      const renderable = object as import('three').Mesh;
      renderable.geometry.dispose();
      const materials = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      materials.forEach((material) => material.dispose());
    });
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.network = null;
    this.growthBars = [];
    this.orderDots = [];
  }
}
