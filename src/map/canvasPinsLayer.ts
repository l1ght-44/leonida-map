import L from 'leaflet';
import { ASSETS } from '../config/assets';
import { MapPoint } from '../types/map';
import { ClusterNode, clusterMapPoints, RenderNode } from './clusterer';

export interface PinTapPayload {
  point: MapPoint;
  nearby: MapPoint[];
}

export interface CanvasPinsCallbacks {
  onSelectPoint: (payload: PinTapPayload) => void;
  onSelectCluster: (cluster: ClusterNode) => void;
  onEmptyMapTap?: () => void;
}

export class CanvasPinsOverlay {
  private map: L.Map;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlasImg: HTMLImageElement | null = null;

  private points: MapPoint[] = [];
  private collected = new Set<string>();
  private selectedUid: string | null = null;
  private hoveredUid: string | null = null;
  private routeOrderMap = new Map<string, number>();
  private clusteringEnabled = true;
  private isMobile = false;

  private renderNodes: RenderNode[] = [];
  private drawnCenter: L.LatLng;
  private drawnZoom: number;
  private drawnPos: L.Point = L.point(0, 0);
  private pad = 0.25;
  private rafId: number | null = null;

  private callbacks: CanvasPinsCallbacks;

  // Touch / click tracking to distinguish map drag & multi-touch pinch from clean tap
  private pointerDownPos: { x: number; y: number; time: number; pointerId: number } | null = null;
  private activePointers = new Set<number>();
  private hadMultiTouch = false;
  private lastValidTap: { x: number; y: number; time: number; isTouch: boolean } | null = null;
  private wasDragged = false;

  constructor(map: L.Map, callbacks: CanvasPinsCallbacks) {
    this.map = map;
    this.callbacks = callbacks;
    this.drawnCenter = map.getCenter();
    this.drawnZoom = map.getZoom();

    let pane = map.getPane('pinsPane');
    if (!pane) {
      pane = map.createPane('pinsPane');
      pane.style.zIndex = '460';
      pane.style.pointerEvents = 'none';
    }

    this.canvas = L.DomUtil.create(
      'canvas',
      'gta6-canvas-pins leaflet-zoom-animated',
      pane,
    ) as HTMLCanvasElement;
    this.canvas.style.pointerEvents = 'none';

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;

    this.loadAtlas();
    this.bindEvents();
    this.scheduleRedraw(true);
  }

  private loadAtlas(): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      this.atlasImg = img;
      this.scheduleRedraw(false);
    };
    img.src = ASSETS.atlasWebp;
  }

  private bindEvents(): void {
    this.map.on('zoomanim', this.onZoomAnim, this);
    this.map.on('zoomend moveend resize viewreset', this.onViewChanged, this);

    const container = this.map.getContainer();
    container.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    container.addEventListener('pointerup', this.onPointerUp, { passive: true });
    container.addEventListener('pointercancel', this.onPointerCancel, { passive: true });
    container.addEventListener('pointermove', this.onPointerMove, { passive: true });
    container.addEventListener('click', this.onClick);
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.map.off('zoomanim', this.onZoomAnim, this);
    this.map.off('zoomend moveend resize viewreset', this.onViewChanged, this);

    const container = this.map.getContainer();
    container.removeEventListener('pointerdown', this.onPointerDown);
    container.removeEventListener('pointerup', this.onPointerUp);
    container.removeEventListener('pointercancel', this.onPointerCancel);
    container.removeEventListener('pointermove', this.onPointerMove);
    container.removeEventListener('click', this.onClick);

    this.canvas.remove();
  }

  public updateState(opts: {
    points?: MapPoint[];
    collected?: Set<string>;
    selectedUid?: string | null;
    routePoints?: MapPoint[];
    clustering?: boolean;
    isMobile?: boolean;
  }): void {
    let recluster = false;

    if (opts.points !== undefined && opts.points !== this.points) {
      this.points = opts.points;
      recluster = true;
    }
    if (opts.collected !== undefined) {
      this.collected = opts.collected;
      recluster = true;
    }
    if (opts.selectedUid !== undefined && opts.selectedUid !== this.selectedUid) {
      this.selectedUid = opts.selectedUid;
      recluster = true;
    }
    if (opts.clustering !== undefined && opts.clustering !== this.clusteringEnabled) {
      this.clusteringEnabled = opts.clustering;
      recluster = true;
    }
    if (opts.isMobile !== undefined && opts.isMobile !== this.isMobile) {
      this.isMobile = opts.isMobile;
      recluster = true;
    }
    if (opts.routePoints !== undefined) {
      this.routeOrderMap.clear();
      opts.routePoints.forEach((p, idx) => {
        this.routeOrderMap.set(p.uid, idx + 1);
      });
    }

    this.scheduleRedraw(recluster);
  }

  private onZoomAnim(e: L.ZoomAnimEvent): void {
    const scale = this.map.getZoomScale(e.zoom, this.drawnZoom);
    const viewHalf = this.map.getSize().multiplyBy(0.5 + this.pad);
    const currentCenterPoint = this.map.project(this.drawnCenter, e.zoom);
    const destCenterPoint = this.map.project(e.center, e.zoom);
    const centerOffset = destCenterPoint.subtract(currentCenterPoint);
    const topLeftOffset = viewHalf
      .multiplyBy(-scale)
      .add(this.drawnPos)
      .add(viewHalf)
      .subtract(centerOffset);

    L.DomUtil.setTransform(this.canvas, topLeftOffset, scale);
  }

  private onViewChanged(): void {
    const zoomChanged = this.map.getZoom() !== this.drawnZoom;
    this.scheduleRedraw(zoomChanged);
  }

  private scheduleRedraw(recluster: boolean): void {
    if (recluster) {
      this.renderNodes = clusterMapPoints(
        this.points,
        this.map.getZoom(),
        this.clusteringEnabled,
        this.isMobile,
        this.collected,
        this.selectedUid,
      );
    }
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.draw();
    });
  }

  private draw(): void {
    const map = this.map;
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    const zoom = map.getZoom();
    this.drawnZoom = zoom;
    this.drawnCenter = map.getCenter();

    const padPoint = size.multiplyBy(this.pad).round();
    const canvasCssW = size.x + padPoint.x * 2;
    const canvasCssH = size.y + padPoint.y * 2;

    const topLeft = map.containerPointToLayerPoint(padPoint.multiplyBy(-1));
    this.drawnPos = topLeft;
    L.DomUtil.setPosition(this.canvas, topLeft);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(canvasCssW * dpr);
    const targetH = Math.round(canvasCssH * dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.canvas.style.width = `${canvasCssW}px`;
      this.canvas.style.height = `${canvasCssH}px`;
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasCssW, canvasCssH);

    const baseRadius = zoom >= 6 ? 14.5 : zoom >= 4 ? 12 : 9.5;
    const margin = 44;

    let selectedNode: MapPoint | null = null;

    for (let i = 0; i < this.renderNodes.length; i++) {
      const node = this.renderNodes[i];
      const lat = node.isCluster ? node.lat : node.point.lat;
      const lng = node.isCluster ? node.lng : node.point.lng;

      const layerPt = map.latLngToLayerPoint([lat, lng]);
      const x = layerPt.x - topLeft.x;
      const y = layerPt.y - topLeft.y;

      if (x < -margin || y < -margin || x > canvasCssW + margin || y > canvasCssH + margin) {
        continue;
      }

      if (node.isCluster) {
        this.drawCluster(ctx, x, y, node);
      } else {
        if (node.point.uid === this.selectedUid) {
          selectedNode = node.point;
          continue; // Draw selected on top of everything
        }
        this.drawSinglePin(ctx, x, y, node.point, zoom, baseRadius, false);
      }
    }

    if (selectedNode) {
      const layerPt = map.latLngToLayerPoint([selectedNode.lat, selectedNode.lng]);
      const x = layerPt.x - topLeft.x;
      const y = layerPt.y - topLeft.y;
      this.drawSinglePin(ctx, x, y, selectedNode, zoom, baseRadius, true);
    }
  }

  private drawCluster(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    cluster: ClusterNode,
  ): void {
    const count = cluster.count;
    const r = count >= 200 ? 21 : count >= 50 ? 18.5 : count >= 10 ? 16 : 14;
    const allCollected = cluster.collectedCount === count;

    ctx.save();
    if (allCollected) {
      ctx.globalAlpha = 0.48;
    }

    // Soft outer halo
    const mainColor = cluster.colors[0] || '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
    ctx.fillStyle = `${mainColor}30`;
    ctx.fill();

    // Dark core
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 12, 22, 0.94)';
    ctx.fill();

    // Segmented ring for top categories in cluster
    const colors = cluster.colors.length > 0 ? cluster.colors : ['#38bdf8'];
    const segAngle = (Math.PI * 2) / colors.length;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < colors.length; i++) {
      ctx.beginPath();
      ctx.arc(
        x,
        y,
        r,
        -Math.PI / 2 + i * segAngle,
        -Math.PI / 2 + (i + 1) * segAngle,
      );
      ctx.strokeStyle = colors[i];
      ctx.stroke();
    }

    // Count label
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${count >= 100 ? 11 : 12}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(count > 999 ? '999+' : String(count), x, y + 0.5);

    ctx.restore();
  }

  private drawSinglePin(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    point: MapPoint,
    zoom: number,
    baseRadius: number,
    isSelected: boolean,
  ): void {
    const isHovered = !isSelected && point.uid === this.hoveredUid;
    const isDone = this.collected.has(point.uid);
    const routeStop = this.routeOrderMap.get(point.uid);

    let r = baseRadius;
    if (isSelected) r += 5;
    else if (isHovered) r += 2.5;

    ctx.save();
    if (isDone && !isSelected) {
      ctx.globalAlpha = 0.42;
    }

    // Selection glow ring (avoids ctx.filter='invert(1)' so iOS Safari & Android run at 120fps)
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = `${point.color}40`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Special pill rendering for Curated Vehicles & Garage Codes at medium/high zoom
    if ((point.kind === 'curated' || point.kind === 'code') && zoom >= 3 && point.badgeLabel) {
      const label = point.badgeLabel;
      const pillW = Math.max(r * 2.1, 22 + label.length * 5.2);
      const pillH = r * 1.65;
      const rx = x - pillW / 2;
      const ry = y - pillH / 2;

      ctx.beginPath();
      ctx.roundRect(rx, ry, pillW, pillH, pillH / 2);
      ctx.fillStyle = isSelected ? '#13192b' : 'rgba(8, 10, 18, 0.94)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.strokeStyle = point.color;
      ctx.stroke();

      ctx.fillStyle = isSelected ? '#ffffff' : point.color;
      ctx.font = `700 ${isSelected ? 11.5 : 10.5}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
    } else {
      // Standard circular pin
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#111827' : 'rgba(7, 9, 15, 0.92)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.4 : 1.6;
      ctx.strokeStyle = point.color;
      ctx.stroke();

      if (zoom >= 3 && this.atlasImg && point.rect) {
        const [sx, sy, sw, sh] = point.rect;
        const iconSize = r * 1.34;
        ctx.drawImage(
          this.atlasImg,
          sx,
          sy,
          sw,
          sh,
          x - iconSize / 2,
          y - iconSize / 2,
          iconSize,
          iconSize,
        );
      } else if (point.kind === 'custom') {
        ctx.fillStyle = point.color;
        ctx.font = `700 ${Math.round(r * 1.1)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', x, y + 0.5);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3, r * 0.38), 0, Math.PI * 2);
        ctx.fillStyle = point.color;
        ctx.fill();
      }
    }

    // Collected green mini-badge
    if (isDone) {
      ctx.globalAlpha = 1;
      const bx = x + r * 0.68;
      const by = y - r * 0.68;
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.strokeStyle = '#07090f';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // TSP Route stop number badge
    if (routeStop !== undefined) {
      ctx.globalAlpha = 1;
      const badgeY = y - r - 8;
      const text = String(routeStop);
      const bw = Math.max(18, 10 + text.length * 6.5);
      ctx.beginPath();
      ctx.roundRect(x - bw / 2, badgeY - 8, bw, 16, 8);
      ctx.fillStyle = '#06b6d4';
      ctx.fill();
      ctx.strokeStyle = '#07090f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#04131a';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, badgeY + 0.5);
    }

    ctx.restore();
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      target.closest(
        'button, a, input, select, textarea, .g6-region-pill, .g6-qstep-pin, .leaflet-control, .ui-overlay',
      ),
    );
  }

  private onPointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    this.activePointers.add(ev.pointerId);

    // Multi-touch pinch detected — cancel any pending single-finger tap
    if (this.activePointers.size > 1) {
      this.hadMultiTouch = true;
      this.pointerDownPos = null;
      this.lastValidTap = null;
      return;
    }

    this.hadMultiTouch = false;
    this.wasDragged = false;

    if (this.isInteractiveTarget(ev.target)) {
      this.pointerDownPos = null;
      return;
    }
    this.pointerDownPos = {
      x: ev.clientX,
      y: ev.clientY,
      time: performance.now(),
      pointerId: ev.pointerId,
    };
  };

  private onPointerCancel = (ev: PointerEvent): void => {
    this.activePointers.delete(ev.pointerId);
    this.pointerDownPos = null;
    this.lastValidTap = null;
  };

  private onPointerUp = (ev: PointerEvent): void => {
    this.activePointers.delete(ev.pointerId);

    if (this.hadMultiTouch) {
      if (this.activePointers.size === 0) {
        this.hadMultiTouch = false;
      }
      this.pointerDownPos = null;
      this.lastValidTap = null;
      return;
    }

    if (!this.pointerDownPos || this.pointerDownPos.pointerId !== ev.pointerId) return;
    const dx = ev.clientX - this.pointerDownPos.x;
    const dy = ev.clientY - this.pointerDownPos.y;
    const dt = performance.now() - this.pointerDownPos.time;
    this.pointerDownPos = null;

    if (Math.hypot(dx, dy) > 10 || dt > 500 || this.isInteractiveTarget(ev.target)) {
      this.wasDragged = true;
      this.lastValidTap = null;
      return;
    }

    // Record clean tap; actual selection runs on terminal `click` event so
    // a freshly mounted bottom sheet can NEVER receive a synthesized ghost click.
    this.lastValidTap = {
      x: ev.clientX,
      y: ev.clientY,
      time: performance.now(),
      isTouch: ev.pointerType === 'touch' || this.isMobile,
    };
  };

  private onClick = (ev: MouseEvent): void => {
    if (this.isInteractiveTarget(ev.target)) {
      this.lastValidTap = null;
      return;
    }

    const tap = this.lastValidTap;
    this.lastValidTap = null;

    if (this.wasDragged) {
      this.wasDragged = false;
      return;
    }

    // If a pointerup happened, ensure this click matches it cleanly
    if (tap) {
      const age = performance.now() - tap.time;
      const dist = Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y);
      if (age > 450 || dist > 20) return;
    }

    const containerPt = this.map.mouseEventToContainerPoint(ev);
    const isTouch = tap ? tap.isTouch : this.isMobile;
    const hitRadius = isTouch ? 28 : 18;

    this.handleHitTest(containerPt, hitRadius);
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if (ev.pointerType !== 'mouse') return;
    if (this.isInteractiveTarget(ev.target)) {
      if (this.hoveredUid) {
        this.hoveredUid = null;
        this.map.getContainer().style.cursor = '';
        this.scheduleRedraw(false);
      }
      return;
    }

    const containerPt = this.map.mouseEventToContainerPoint(ev);
    let bestUid: string | null = null;
    let bestDist = 17;
    let overCluster = false;

    for (let i = 0; i < this.renderNodes.length; i++) {
      const node = this.renderNodes[i];
      const lat = node.isCluster ? node.lat : node.point.lat;
      const lng = node.isCluster ? node.lng : node.point.lng;
      const pt = this.map.latLngToContainerPoint([lat, lng]);
      const d = Math.hypot(pt.x - containerPt.x, pt.y - containerPt.y);

      if (node.isCluster) {
        if (d <= 20) overCluster = true;
      } else if (d < bestDist) {
        bestDist = d;
        bestUid = node.point.uid;
      }
    }

    this.map.getContainer().style.cursor = bestUid || overCluster ? 'pointer' : '';

    if (bestUid !== this.hoveredUid) {
      this.hoveredUid = bestUid;
      this.scheduleRedraw(false);
    }
  };

  private handleHitTest(containerPt: L.Point, hitRadius: number): void {
    let closestCluster: { cluster: ClusterNode; dist: number } | null = null;
    const hitPins: { point: MapPoint; dist: number }[] = [];

    for (let i = 0; i < this.renderNodes.length; i++) {
      const node = this.renderNodes[i];
      const lat = node.isCluster ? node.lat : node.point.lat;
      const lng = node.isCluster ? node.lng : node.point.lng;
      const pt = this.map.latLngToContainerPoint([lat, lng]);
      const dist = Math.hypot(pt.x - containerPt.x, pt.y - containerPt.y);

      if (node.isCluster) {
        const clusterR = Math.max(hitRadius, 22);
        if (dist <= clusterR && (!closestCluster || dist < closestCluster.dist)) {
          closestCluster = { cluster: node, dist };
        }
      } else if (dist <= hitRadius) {
        hitPins.push({ point: node.point, dist });
      }
    }

    hitPins.sort((a, b) => a.dist - b.dist);

    if (hitPins.length > 0 && (!closestCluster || hitPins[0].dist <= closestCluster.dist)) {
      const primary = hitPins[0].point;
      // Collect up to 6 overlapping/nearby pins within 24px so mobile users can cycle stacked building markers!
      const nearby = hitPins
        .filter((h) => h.dist <= 24)
        .slice(0, 6)
        .map((h) => h.point);
      this.callbacks.onSelectPoint({ point: primary, nearby });
      return;
    }

    if (closestCluster) {
      this.callbacks.onSelectCluster(closestCluster.cluster);
      return;
    }

    this.callbacks.onEmptyMapTap?.();
  }
}
