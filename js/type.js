import { defaults, sampleType } from './sample.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const circle = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** One independent, demand-driven drawing surface. All physics units are CSS pixels and seconds. */
export class TypeField {
  constructor(canvas, lines, config = {}) {
    this.canvas = canvas;
    this.pen = canvas.getContext('2d');
    if (!this.pen) throw new Error('Canvas 2D unavailable');
    this.options = { ...defaults, ...config };
    this.lines = lines;
    this.enter = !!config.intro;
    this.frame = this.draw.bind(this);
    this.abort = new AbortController();
    const signal = this.abort.signal;
    const point = event => this.interact(event);
    canvas.addEventListener('pointermove', point, { passive: true, signal });
    canvas.addEventListener('pointerdown', point, { passive: true, signal });
    for (const event of ['pointerleave', 'pointercancel', 'pointerup']) {
      canvas.addEventListener(event, () => this.lastPoint = null, { signal });
    }
    this.resize = new ResizeObserver(() => this.invalidate());
    this.resize.observe(canvas);
    this.observer = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.syncVisibility();
    });
    this.observer.observe(canvas);
    document.addEventListener('visibilitychange', () => this.syncVisibility(), { signal });
    reduced.addEventListener('change', () => this.settle(), { signal });
  }

  destroy() {
    this.abort.abort();
    this.resize.disconnect();
    this.observer.disconnect();
    cancelAnimationFrame(this.raf);
  }

  syncVisibility() {
    if (this.visible && !document.hidden) {
      this.request();
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.homes) this.settle();
    }
  }

  settle() {
    this.motion?.fill(0);
    this.enter = false;
    this.previous = this.lastPoint = this.sweep = null;
    this.request();
  }

  update(changes, lines = this.lines) {
    if (this.options.style !== (changes.style ?? this.options.style)
      || this.options.density !== (changes.density ?? this.options.density)
      || this.options.signature !== (changes.signature ?? this.options.signature)
      || this.lines !== lines) this.resample = true;
    Object.assign(this.options, changes);
    this.lines = lines;
    this.invalidate();
  }

  invalidate() {
    this.dirty = true;
    this.request();
  }

  request() {
    if (!this.raf && this.visible && !document.hidden) {
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  prepare() {
    const { canvas } = this;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return false;
    const dpr = Math.min(devicePixelRatio || 1, width < 600 ? 2.5 : 2);
    if (width !== this.width || height !== this.height || this.dpr !== dpr) {
      this.width = width;
      this.height = height;
      this.dpr = dpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      this.pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.resample = true;
    }
    if (this.resample) {
      const { homes, pitch } = sampleType(this.lines, width, height, this.options);
      if (!homes.length) throw new Error('Empty type mask');
      this.homes = homes;
      this.pitch = pitch;
      // dx, dy, vx and vy at the same indices as each point in homes.
      if (this.motion?.length >= homes.length) this.motion.fill(0);
      else this.motion = new Float32Array(homes.length);
      this.resample = false;
    }
    const style = getComputedStyle(canvas);
    this.ink = style.color;
    this.accent = style.getPropertyValue('--particle-accent').trim();
    return true;
  }

  interact(event) {
    if (reduced.matches || !event.isPrimary || !this.visible || !this.homes) return;
    // Coalesce events without skipping dots between fast pointer samples.
    const b = this.canvas.getBoundingClientRect();
    const x = event.clientX - b.left;
    const y = event.clientY - b.top;
    const t = event.timeStamp;
    const old = this.lastPoint;
    const start = this.sweep || (old && t - old.t < 90 ? old : { x, y, t });
    this.sweep = { x: start.x, y: start.y, t: start.t, endX: x, endY: y, endTime: t };
    this.lastPoint = { x, y, t };
    this.request();
  }

  repel() {
    const { x, y, t, endX, endY, endTime } = this.sweep;
    this.sweep = null;
    const { homes, motion, options } = this;
    const radius = options.radius * clamp(this.width / 920, 0.55, 1.3);
    const reach = radius * radius;
    const sx = endX - x;
    const sy = endY - y;
    const length2 = sx * sx + sy * sy;
    const speed = Math.min(1, Math.sqrt(length2) / Math.max(8, endTime - t));
    const strength = options.strength / 100 * (0.85 + speed * 0.42);
    for (let i = 0; i < homes.length; i += 4) {
      let dx = homes[i] - x;
      let dy = homes[i + 1] - y;
      const u = length2 ? clamp((dx * sx + dy * sy) / length2, 0, 1) : 0;
      dx -= u * sx;
      dy -= u * sy;
      const distance2 = dx * dx + dy * dy;
      if (distance2 >= reach) continue;
      const distance = Math.sqrt(distance2) || 0.01;
      const falloff = 1 - distance / radius;
      const impulse = radius * strength * falloff * falloff * (18 + i % 7);
      const vx = impulse * dx / distance;
      const vy = impulse * dy / distance;
      // Refresh a bounded impulse instead of accumulating energy at high input rates.
      motion[i + 2] = vx + motion[i + 2] * 0.23;
      motion[i + 3] = vy + motion[i + 3] * 0.23;
    }
  }

  draw(time) {
    this.raf = 0;
    if (!this.homes || this.dirty) {
      try {
        if (!this.prepare()) return;
        this.dirty = false;
      } catch {
        this.canvas.classList.remove('rendered');
        this.destroy();
        this.canvas.dispatchEvent(new Event('typeerror', { bubbles: true }));
        return;
      }
    }
    if (this.sweep) this.repel();
    if (reduced.matches) this.enter = false;
    if (this.enter && !this.start) this.start = time;
    const age = time - this.start;
    if (age >= 930) this.enter = false;
    const dt = this.previous ? clamp((time - this.previous) / 1000, 0, 0.06) : 1 / 60;
    // Exact critically damped solution for a spring displaced from its home.
    // x(t) = (x0 + (v0 + w*x0)*t) * exp(-w*t), no frame-dependent friction.
    const w = 14;
    const decay = Math.exp(-w * dt);
    const { homes, motion, pitch, width, height, pen, options } = this;
    const square = options.style === 'pixels';
    const size = pitch * options.size / 100;
    let moving = false;
    pen.clearRect(0, 0, width, height);
    for (let color = 0; color < 2; color++) {
      pen.beginPath();
      pen.fillStyle = color ? this.accent : this.ink;
      for (let i = 0; i < homes.length; i += 4) {
        if (homes[i + 3] !== color) continue;
        let x = homes[i];
        let y = homes[i + 1];
        let radius = homes[i + 2] * size;
        if (motion[i] || motion[i + 1] || motion[i + 2] || motion[i + 3]) {
          for (let j = i; j < i + 2; j++) {
            const k = (motion[j + 2] + w * motion[j]) * dt;
            motion[j] = (motion[j] + k) * decay;
            motion[j + 2] = (motion[j + 2] - w * k) * decay;
            if (Math.abs(motion[j]) < 0.04 && Math.abs(motion[j + 2]) < 0.5) {
              motion[j] = motion[j + 2] = 0;
            } else moving = true;
          }
          x += motion[i];
          y += motion[i + 1];
        }
        if (this.enter) {
          const phase = clamp((age - x / width * 400) / 530, 0, 1);
          const remaining = (1 - phase) ** 3;
          y += remaining * pitch * (Math.sin(x * 0.018 + y * 0.012) * 2.3 + (i % 11 - 5) * 0.47);
          radius *= 1 - remaining * 0.32;
        }
        if (square) pen.rect(x - radius, y - radius, radius * 2, radius * 2);
        else {
          pen.moveTo(x + radius, y);
          pen.arc(x, y, radius, 0, circle);
        }
      }
      pen.fill();
    }
    this.canvas.classList.add('rendered');
    this.previous = moving || this.enter ? time : 0;
    if (this.previous) this.request();
  }
}
