// Tactical RTS Camera with Exponential Damping, Clamping & Screen Shake

import { clamp } from '../utils/geometry';

export class TacticalCamera {
  public x: number = 600;
  public y: number = 900;
  public targetX: number = 600;
  public targetY: number = 900;
  public zoom: number = 0.95;
  public targetZoom: number = 0.95;

  public viewportWidth: number = 1440;
  public viewportHeight: number = 900;

  public mapWidth: number = 2400;
  public mapHeight: number = 1800;

  // Camera trauma / shake
  public trauma: number = 0; // 0 to 1
  public shakeOffsetX: number = 0;
  public shakeOffsetY: number = 0;

  constructor(mapWidth: number = 2400, mapHeight: number = 1800) {
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
  }

  public update(dt: number): void {
    // Smooth exponential damping: 1 - exp(-k * dt)
    const k = 14;
    const factor = 1 - Math.exp(-k * dt);

    this.x += (this.targetX - this.x) * factor;
    this.y += (this.targetY - this.y) * factor;
    this.zoom += (this.targetZoom - this.zoom) * factor;

    // Clamp camera within map bounds
    const halfW = (this.viewportWidth / 2) / this.zoom;
    const halfH = (this.viewportHeight / 2) / this.zoom;

    this.targetX = clamp(this.targetX, halfW, Math.max(halfW, this.mapWidth - halfW));
    this.targetY = clamp(this.targetY, halfH, Math.max(halfH, this.mapHeight - halfH));
    this.x = clamp(this.x, halfW, Math.max(halfW, this.mapWidth - halfW));
    this.y = clamp(this.y, halfH, Math.max(halfH, this.mapHeight - halfH));

    // Screen shake decay
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      const shakeAmount = this.trauma * this.trauma * 24;
      this.shakeOffsetX = (Math.random() * 2 - 1) * shakeAmount;
      this.shakeOffsetY = (Math.random() * 2 - 1) * shakeAmount;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  public panBy(dx: number, dy: number): void {
    this.targetX += dx / this.zoom;
    this.targetY += dy / this.zoom;
  }

  public setCenter(worldX: number, worldY: number, immediate: boolean = false): void {
    this.targetX = worldX;
    this.targetY = worldY;
    if (immediate) {
      this.x = worldX;
      this.y = worldY;
    }
  }

  public setZoom(newZoom: number): void {
    this.targetZoom = clamp(newZoom, 0.55, 1.6);
  }

  public zoomBy(delta: number): void {
    this.setZoom(this.targetZoom * (1 + delta));
  }

  public screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    const cx = this.viewportWidth / 2;
    const cy = this.viewportHeight / 2;
    const worldX = this.x + (screenX - cx) / this.zoom;
    const worldY = this.y + (screenY - cy) / this.zoom;
    return { x: worldX, y: worldY };
  }

  public worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    const cx = this.viewportWidth / 2;
    const cy = this.viewportHeight / 2;
    const screenX = cx + (worldX - this.x) * this.zoom + this.shakeOffsetX;
    const screenY = cy + (worldY - this.y) * this.zoom + this.shakeOffsetY;
    return { x: screenX, y: screenY };
  }
}
