/* ============================================================================
   墨珠 · InkDrop  —— 实时流体交互引擎（纯代码绘制，不使用任何静态图片）
   ----------------------------------------------------------------------------
   用法（三行即可接入任意卡片）：

     <canvas class="fx-layer"></canvas>          <!-- 特效层 -->
     <div class="ink-grab" aria-hidden="true"></div>  <!-- 抓取热区（透明） -->
     <h2 class="title"><span class="ttl">标题文字</span><span class="ink-anchor" data-place="edge"></span></h2>
                                                        <!-- 墨珠静止位；data-place="edge"
                                                             会把它自动放到「末字右缘 ↔ 卡片右缘」正中 -->
     <script src="ink-drop.js"></script>         <!-- 自动初始化所有 .card -->

   需要的最小 CSS（见 project-card-xi.html）：
     .card      { position: relative; }
     .fx-layer  { position:absolute; inset:0; width:100%; height:100%;
                  pointer-events:none; z-index:4; }
     .ink-grab  { position:absolute; left:0; top:0; width:54px; height:54px;
                  margin:-27px 0 0 -27px; border-radius:50%; z-index:7;
                  touch-action:none; cursor:grab; }
     .ink-grab.grabbing { cursor:grabbing; }
     .ink-anchor{ display:inline-block; width:44px; height:1em; vertical-align:-2px; }
     .title     { position: relative; }
     .ink-anchor[data-place="edge"] { position:absolute; top:50%; left:0;
                  width:1px; height:1em; margin-top:-.5em; pointer-events:none; }

   ----------------------------------------------------------------------------
   shape：正圆墨珠（回退版：不做不规则形变），叠加整颗呼吸缩放
   hover：光晕跟随指针（延迟追随）+ 亮度随距离衰减 + 轻微缩放与视差
   click：从坐标向外扩散涟漪，尺寸/透明度双衰减，可连续叠加互不冲突
   drag  ：主球黏滞追随 + 尾球延迟追随 → 黏连拉伸、滞后回弹
   松手  ：惯性衰减飞出去，撞内壁弹回（溅出涟漪 + 零碎水渍粒子），
           随后快速凝聚回原位
   性能  ：单 rAF 主循环 + canvas 绘制；DPR 上限 2；鼠标/触控统一 Pointer 事件
   ============================================================================ */

const FX = {
  /* —— 指针光晕 —— */
  glow:   { radius: 172,   /* 光晕半径(px) */
            alpha: .17,    /* 中心强度 */
            follow: .16,   /* 跟随延迟（越小越拖尾） */
            falloff: 2.2,  /* 距离衰减系数（越大衰减越快） */
            color: "110,139,155" },

  /* —— 点击涟漪 / 撞击涟漪 —— */
  ripple: { life: 880, maxR: 132, width: 1.8, alpha: .50, color: "110,139,155" },
  hit:    { life: 760, maxR: 104, width: 1.4, alpha: .42, color: "110,139,155" },

  /* —— 墨珠本体 —— */
  drop:   { r: 13,          /* 静止半径(px) */
            hoverScale: 1.14,   /* 悬停放大倍率 */
            parallax:   6,      /* 悬停时朝指针的视差位移(px) */
            followDrag: .36,    /* 拖动时主球追随系数（越小越黏滞） */
            followLag:  .42,    /* 尾球延迟追随系数（越小拉伸越长） */
            tailCap:    34,     /* 尾迹最大长度(px)，防止拖尾过长 */
            stretch:    .012,   /* 速度 → 拉伸系数 */
            maxStretch: .30,    /* 拉伸比上限 */
            bob:        1.8,    /* 静止上下浮动幅度(px) */
            bobSpeed:   .0016 },

  /* —— 墨珠呼吸：正圆轮廓只做整体等比缩放（±5%），不做任何不规则形变 —— */
  blob:   { breathe: .05,       /* 呼吸缩放幅度（相对半径） */
            breatheSpd: .0011 },/* 呼吸频率 */

  /* —— 物理 —— */
  physics:{ friction: .984,    /* 惯性衰减（每帧） */
            restitution: .74,  /* 撞壁弹性 */
            pad: 28,           /* 距卡片内壁的留白（避开粗糙撕边） */
            maxSpeed: 26,      /* 速度上限(px/帧) */
            launch: 1.25,      /* 松手速度增益（弹弓感） */
            stopSpeed: .5,     /* 低于此速度判定停止 */
            tangentDamp: .88 },/* 撞壁时切向速度衰减 */

  /* —— 溅射水渍粒子 —— */
  splash: { count: 18, speed: [55, 210], life: [600, 1400], size: [.8, 2.6], drag: .93 },

  /* —— 时序(ms) —— */
  timing: { bounceMax: 3,     /* 反弹几次后开始凝聚 */
            maxFlight: 1800,  /* 单次滑行最长时间(ms)，到点即凝聚 */
            returnDur: 640 }, /* 凝聚回位时长 */
};

/* 统一缓动（与 CSS 的 --ease-* 对应） */
const EASE = {
  outCubic: t => 1 - Math.pow(1 - t, 3),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  outBack:  t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2),
};
const lerp  = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand  = (a, b) => a + Math.random() * (b - a);
/* 把「每帧 lerp 系数」按 dt 修正，保证不同刷新率下手感一致 */
const kLerp = (k, dt) => 1 - Math.pow(1 - k, dt);

class InkDrop {
  constructor(card) {
    this.card   = card;
    this.cv     = card.querySelector(".fx-layer");
    this.ctx    = this.cv.getContext("2d");
    this.grab   = card.querySelector(".ink-grab");
    this.anchor = card.querySelector(".ink-anchor");
    if (!this.cv || !this.grab || !this.anchor) return;

    this.dpr     = Math.min(window.devicePixelRatio || 1, 2);
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.reduced) { FX.splash.count = 8; FX.drop.bob = 0; FX.timing.bounceMax = 1; }

    this.pos = { x: 0, y: 0 };  this.lag = { x: 0, y: 0 };  this.vel = { x: 0, y: 0 };
    this.home = { x: 0, y: 0 }; this.grabOff = { x: 0, y: 0 };
    this.ptr = { x: 0, y: 0 };  this.glow = { x: 0, y: 0 };
    this.hasPtr = false; this.hover = 0; this.squash = 0;
    this.mode = "idle"; this.bounces = 0; this.retT = 0; this.retFrom = { x: 0, y: 0 };
    this.dragVel = { x: 0, y: 0 };
    this.ripples = []; this.parts = []; this.inited = false;
    this.frameR = 0;    /* 手绘框线内缘距外缘（px）；0 = 未声明，退回 physics.pad */

    this.measure();
    this.bind();
    this.last = performance.now();
    this._loop = t => this.loop(t);
    requestAnimationFrame(this._loop);
  }

  /* ---------- 尺寸与静止位（跟随标题旁的 .ink-anchor） ---------- */
  measure() {
    const c = this.card.getBoundingClientRect();
    this.w = c.width; this.h = c.height;
    /* 卡片可选声明 --frame-r：手绘框线内缘距卡片外缘的距离。
       声明后它就是「框线」，墨珠的定位基准与活动边界都改看它。 */
    this.frameR = this.readFrameInset(this.w);
    this.cv.width  = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.placeAnchor(c);
    const a = this.anchor.getBoundingClientRect();
    this.home = { x: a.left - c.left + a.width / 2, y: a.top - c.top + a.height / 2 };
    if (!this.inited) {
      this.pos = { ...this.home }; this.lag = { ...this.home };
      this.glow = { ...this.home }; this.inited = true;
    }
    this.clampInside();
  }
  /* 读 --frame-r 并换算成 px。
     ★ 坑：getComputedStyle 取自定义属性拿到的是「原样 token」，
       `--frame-r: 8.08cqw` 会原封不动返回 "8.08cqw"，parseFloat 得到 8.08 ——
       直接当 px 用会小两个数量级。所以 cqw/cqh/cqmin/cqmax 必须自己按
       卡片尺寸解析（卡片的 cq 容器就是它的父级 .card-shell，宽度 = 卡片宽度）。 */
  readFrameInset(w) {
    const raw = getComputedStyle(this.card).getPropertyValue("--frame-r").trim();
    const v = parseFloat(raw);
    if (!raw || !isFinite(v) || v <= 0) return 0;
    if (/cqw$/i.test(raw))   return (v / 100) * w;
    if (/cqh$/i.test(raw))   return (v / 100) * this.h;
    if (/cqmin$/i.test(raw)) return (v / 100) * Math.min(w, this.h);
    if (/cqmax$/i.test(raw)) return (v / 100) * Math.max(w, this.h);
    return v;                                   /* px 或纯数字 */
  }

  /* anchor 标注 data-place 后自动定位，随字号 / 卡片宽度 / 窗口变化实时重算：
       · "edge"  → 「标题末字右缘 ↔ 卡片外缘」正中。墨珠落在版心右侧留白里，
                   与粗糙撕边 / 手绘框线呼应（卡片 01 用）。
       · "frame" → 「标题末字右缘 ↔ 手绘框线内缘」正中。标题占满整行、
                   版心右侧留白不足以放下一颗墨珠时用（卡片 02 / 03 用），
                   保证墨珠始终落在框线以内。
       ★ 框线内缘怎么取：卡片若声明了 --frame-r（手绘框线实测位置距卡片外缘），
         就用它；否则退回 padding 边。padding 边 = 框线 + 气口，
         两者差着一个气口（本卡 28px），直接拿 padding 当框线会让墨珠
         停在正文里、而不是框线与文字之间的留白里。 */
  placeAnchor(cRect) {
    const place = this.anchor.dataset.place;
    if (place !== "edge" && place !== "frame") return;
    const title = this.anchor.closest(".title");
    const ttl   = title && title.querySelector(".ttl");
    if (!ttl) return;
    const cs = getComputedStyle(this.card);
    const padR = parseFloat(cs.paddingRight) || 0;
    const ring = this.frameR > 0 ? this.frameR : padR;   /* 框线内缘 */
    const innerRight = place === "frame" ? cRect.width - ring : cRect.width;
    const textRight  = ttl.getBoundingClientRect().right - cRect.left; /* 末字右缘 */
    const mid  = (textRight + innerRight) / 2;        /* 取正中 */
    const tLeft = title.getBoundingClientRect().left - cRect.left;
    this.anchor.style.left = Math.round(mid - tLeft) + "px";
  }
  /* 墨珠的活动边界：卡片声明 --frame-r 时以「手绘框线内缘」为墙，
     否则以卡片内壁 + physics.pad 为墙 */
  get wall() { return Math.max(FX.physics.pad, this.frameR || 0); }
  clampInside() {
    const r = FX.drop.r, p = this.wall;
    this.pos.x = clamp(this.pos.x, p + r, this.w - p - r);
    this.pos.y = clamp(this.pos.y, p + r, this.h - p - r);
  }

  /* ---------- 事件 ---------- */
  bind() {
    const rel = e => {
      const c = this.card.getBoundingClientRect();
      return { x: e.clientX - c.left, y: e.clientY - c.top };
    };

    /* 指针移动：驱动光晕与悬停强度 */
    this.card.addEventListener("pointermove", e => {
      const p = rel(e); this.ptr = p; this.hasPtr = true;
    }, { passive: true });
    this.card.addEventListener("pointerleave", () => { this.hasPtr = false; });

    /* 点击任意位置 → 涟漪（数组承载，连续多次互不冲突） */
    this.card.addEventListener("pointerdown", e => {
      const p = rel(e); this.ptr = p; this.hasPtr = true;
      this.ripple(p.x, p.y, FX.ripple);
    }, { passive: true });

    /* 拖动墨珠 */
    this.grab.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const p = rel(e);
      this.grabOff = { x: this.pos.x - p.x, y: this.pos.y - p.y };
      this.mode = "drag"; this.dragVel = { x: 0, y: 0 };
      this.grab.classList.add("grabbing");
      try { this.grab.setPointerCapture(e.pointerId); } catch (_) {}
    });
    this.grab.addEventListener("pointermove", e => {
      if (this.mode !== "drag") return;
      const p = rel(e); this.ptr = p; this.hasPtr = true;
    }, { passive: true });

    const release = () => {
      if (this.mode !== "drag") return;
      this.grab.classList.remove("grabbing");
      let vx = this.dragVel.x * FX.physics.launch;
      let vy = this.dragVel.y * FX.physics.launch;
      const s = Math.hypot(vx, vy);
      if (s > FX.physics.maxSpeed) { const k = FX.physics.maxSpeed / s; vx *= k; vy *= k; }
      this.vel = { x: vx, y: vy };
      if (s < .9) this.startReturn();               /* 几乎没动 → 直接凝聚 */
      else {                                       /* 弹射出去 */
        this.mode = "fly"; this.bounces = 0; this.flyStart = performance.now();
      }
    };
    this.grab.addEventListener("pointerup", release);
    this.grab.addEventListener("pointercancel", release);

    addEventListener("resize", () => this.measure());
    if (window.ResizeObserver) new ResizeObserver(() => this.measure()).observe(this.card);
    /* 字体 / 资源晚到会让标题宽度变化 → 停位要重算 */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.measure());
    addEventListener("load", () => this.measure());
  }

  /* ---------- 涟漪 / 溅射 ---------- */
  ripple(x, y, cfg) {
    this.ripples.push({ x, y, t0: performance.now(), cfg });
    if (this.ripples.length > 26) this.ripples.shift();
  }
  splash(x, y, nx, ny) {
    const S = FX.splash;
    this.ripple(x, y, FX.hit);
    const base = Math.atan2(ny, nx);
    for (let i = 0; i < S.count; i++) {
      const a  = base + rand(-1.15, 1.15);
      const sp = rand(S.speed[0], S.speed[1]) / 60;
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: rand(S.size[0], S.size[1]),
        t0: performance.now(), life: rand(S.life[0], S.life[1]), conv: false,
      });
    }
    if (this.parts.length > 150) this.parts.splice(0, this.parts.length - 150);
  }
  startReturn() {
    this.mode = "return"; this.retT = 0;
    this.retFrom = { x: this.pos.x, y: this.pos.y };
    const now = performance.now();
    this.parts.forEach(p => { p.conv = true; p.t0 = now; p.life = FX.timing.returnDur; });
    /* 凝聚前补一圈水渍粒子，保证「散开 → 收拢」的视觉完整 */
    if (this.parts.length < FX.splash.count) {
      const n = FX.splash.count - this.parts.length;
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), rr = rand(18, 46);
        this.parts.push({
          x: this.pos.x + Math.cos(a) * rr, y: this.pos.y + Math.sin(a) * rr,
          vx: 0, vy: 0, r: rand(FX.splash.size[0], FX.splash.size[1]),
          t0: now, life: FX.timing.returnDur, conv: true,
        });
      }
    }
  }

  /* ---------- 撞壁 ---------- */
  collide() {
    const P = FX.physics, r = FX.drop.r;
    const p = this.wall;   /* 声明了 --frame-r 时以手绘框线内缘为墙 */
    const L = p + r, R = this.w - p - r, T = p + r, B = this.h - p - r;
    let nx = 0, ny = 0, hx = this.pos.x, hy = this.pos.y;
    if (this.pos.x < L)      { this.pos.x = L; this.vel.x =  Math.abs(this.vel.x) * P.restitution; nx =  1; hx = L - r; }
    else if (this.pos.x > R) { this.pos.x = R; this.vel.x = -Math.abs(this.vel.x) * P.restitution; nx = -1; hx = R + r; }
    if (this.pos.y < T)      { this.pos.y = T; this.vel.y =  Math.abs(this.vel.y) * P.restitution; ny =  1; hy = T - r; }
    else if (this.pos.y > B) { this.pos.y = B; this.vel.y = -Math.abs(this.vel.y) * P.restitution; ny = -1; hy = B + r; }
    if (!nx && !ny) return;
    this.bounces++; this.squash = 1;
    if (nx) this.vel.y *= P.tangentDamp;   /* 切向衰减，避免贴壁滑行 */
    if (ny) this.vel.x *= P.tangentDamp;
    this.splash(hx, hy, nx, ny);
  }

  /* ---------- 每帧更新 ---------- */
  update(dt, now) {
    const D = FX.drop, P = FX.physics, G = FX.glow;

    /* 光晕延迟追随指针 */
    if (this.hasPtr) {
      const kg = kLerp(G.follow, dt);
      this.glow.x = lerp(this.glow.x, this.ptr.x, kg);
      this.glow.y = lerp(this.glow.y, this.ptr.y, kg);
    }
    /* 亮度随距离衰减：指针离墨珠越近越强 */
    const dist = Math.hypot(this.ptr.x - this.pos.x, this.ptr.y - this.pos.y);
    const near = this.hasPtr ? clamp(1 - dist / (G.radius * G.falloff), 0, 1) : 0;
    this.hover = lerp(this.hover, this.mode === "drag" ? 1 : near, kLerp(.14, dt));

    if (this.mode === "drag") {
      /* 流体追随：主球慢半拍追指针 → 黏连感 */
      const tx = this.ptr.x + this.grabOff.x, ty = this.ptr.y + this.grabOff.y;
      const k  = kLerp(D.followDrag, dt);
      const nx = lerp(this.pos.x, tx, k), ny = lerp(this.pos.y, ty, k);
      this.dragVel.x = lerp(this.dragVel.x, (nx - this.pos.x) / dt, .5);
      this.dragVel.y = lerp(this.dragVel.y, (ny - this.pos.y) / dt, .5);
      this.pos.x = nx; this.pos.y = ny;
      this.clampInside();
    } else if (this.mode === "fly") {
      this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
      const f = Math.pow(P.friction, dt);
      this.vel.x *= f; this.vel.y *= f;
      this.collide();
      if (this.bounces >= FX.timing.bounceMax ||
          Math.hypot(this.vel.x, this.vel.y) < P.stopSpeed ||
          now - this.flyStart > FX.timing.maxFlight)
        this.startReturn();
    } else if (this.mode === "return") {
      /* 凝聚：带回弹地弹回原位 */
      this.retT += (dt * 16.6667) / FX.timing.returnDur;
      const p = clamp(this.retT, 0, 1), e = EASE.outBack(p);
      this.pos.x = lerp(this.retFrom.x, this.home.x, e);
      this.pos.y = lerp(this.retFrom.y, this.home.y, e);
      /* ★ outBack 是「过冲再回」的缓动：e 会短暂 > 1，位置越过 home 一小段。
         静止位离框线顶边往往只有几 px（本卡 4.9px），一次大力抛掷的回弹过冲
         能把墨珠顶出框线 30px+ —— 所以回位阶段同样要守住框线。
         飞行段由 collide() 管，这里补上，保证「任何运动状态都不越框线」。 */
      this.clampInside();
      if (p >= 1) { this.mode = "idle"; this.vel = { x: 0, y: 0 }; this.parts.length = 0; }
    } else {
      this.pos.x = lerp(this.pos.x, this.home.x, kLerp(.12, dt));
      this.pos.y = lerp(this.pos.y, this.home.y, kLerp(.12, dt));
    }

    /* 尾球延迟追随 → 拉伸 / 黏连 */
    const kl = kLerp(D.followLag, dt);
    this.lag.x = lerp(this.lag.x, this.pos.x, kl);
    this.lag.y = lerp(this.lag.y, this.pos.y, kl);
    this.squash = lerp(this.squash, 0, kLerp(.12, dt));

    /* 粒子：飞行时四散，凝聚阶段向内收拢 */
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (p.conv) {
        const k = kLerp(.16, dt);
        p.x = lerp(p.x, this.home.x, k);
        p.y = lerp(p.y, this.home.y, k);
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const f = Math.pow(FX.splash.drag, dt);
        p.vx *= f; p.vy *= f;
      }
      if ((now - p.t0) / p.life >= 1) this.parts.splice(i, 1);
    }
  }

  /* ---------- 绘制 ---------- */
  draw(now) {
    const ctx = this.ctx, D = FX.drop, G = FX.glow;
    ctx.clearRect(0, 0, this.w, this.h);

    /* 1) 指针光晕：亮度随距离衰减 */
    if (this.hasPtr || this.hover > .01) {
      const inten = G.alpha * (.28 + .72 * this.hover);
      const g = ctx.createRadialGradient(this.glow.x, this.glow.y, 0, this.glow.x, this.glow.y, G.radius);
      g.addColorStop(0,   `rgba(${G.color},${inten})`);
      g.addColorStop(.55, `rgba(${G.color},${inten * .36})`);
      g.addColorStop(1,   `rgba(${G.color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(this.glow.x, this.glow.y, G.radius, 0, Math.PI * 2); ctx.fill();
    }

    /* 2) 涟漪：尺寸 easeOutQuint 扩散、透明度随生命周期衰减 */
    this.ripples = this.ripples.filter(rp => {
      const raw = (now - rp.t0) / rp.cfg.life;
      if (raw >= 1) return false;
      const p  = clamp(raw, 0, 1);
      const rr = EASE.outQuint(p) * rp.cfg.maxR;
      const a  = (1 - EASE.outCubic(p)) * rp.cfg.alpha;
      const lw = rp.cfg.width * (1 - p * .6);
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rp.cfg.color},${a})`; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rr * .56, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${rp.cfg.color},${a * .45})`; ctx.lineWidth = lw * .7; ctx.stroke();
      return true;
    });

    /* 3) 零碎水渍粒子 */
    this.parts.forEach(p => {
      const age = clamp((now - p.t0) / p.life, 0, 1);
      const a = clamp(1 - age, 0, 1) * (p.conv ? .8 : .62);
      if (a <= .01) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (p.conv ? 1 - age * .45 : 1), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(44,56,68,${a})`;
      ctx.fill();
    });

    /* 4) 墨珠 */
    const bob = this.reduced ? 0 : Math.sin(now * D.bobSpeed) * D.bob;
    let ox = 0, oy = 0;
    if (this.hover > .02 && this.hasPtr) {
      const dx = this.ptr.x - this.pos.x, dy = this.ptr.y - this.pos.y;
      const dd = Math.hypot(dx, dy) || 1;
      ox = dx / dd * D.parallax * this.hover;
      oy = dy / dd * D.parallax * this.hover;
    }
    const x = this.pos.x + ox, y = this.pos.y + oy + bob;
    const R = D.r * (1 + (D.hoverScale - 1) * this.hover);

    /* 拉伸量：飞行用惯性速度，拖动用跟手速度 */
    const sp = this.mode === "drag"
      ? Math.hypot(this.dragVel.x, this.dragVel.y)
      : Math.hypot(this.vel.x, this.vel.y);
    const ang = Math.atan2(y - this.lag.y, x - this.lag.x);
    const stretch = Math.min(sp * D.stretch + this.squash * .16, D.maxStretch);

    /* 呼吸缩放：正圆轮廓整体等比起伏 */
    const B = FX.blob;
    const breath = 1 + Math.sin(now * B.breatheSpd) * B.breathe;

    /* 4a) 流体尾迹：尾球→主球插值一串扁圆 → 黏连拉伸的墨痕（半径带微波纹） */
    let dxl = x - this.lag.x, dyl = y - this.lag.y;
    let dl = Math.hypot(dxl, dyl);
    if (dl > D.tailCap) {                    /* 限长：尾迹不超过 tailCap */
      const k = D.tailCap / dl; dxl *= k; dyl *= k; dl = D.tailCap;
    }
    if (dl > 1.5) {
      const steps = clamp(Math.round(dl / 2.2), 6, 24);
      ctx.fillStyle = "rgba(26,34,45,.94)";
      for (let i = 0; i <= steps; i++) {
        const t  = i / steps;
        const wob = 1 + .17 * Math.sin(i * 1.9 + now * .0024);
        const rr = R * (.2 + .8 * Math.pow(t, .75)) * (1 - stretch * .45) * wob;
        ctx.beginPath();
        ctx.arc(this.lag.x + dxl * t, this.lag.y + dyl * t, Math.max(.6, rr), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* 4b) 主体：正圆墨珠（呼吸缩放）+ 沿速度方向挤压拉伸 */
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.scale(1 + stretch, 1 / (1 + stretch * .75));
    const Rr = R * breath;
    /* 悬停辉光：同心圆外扩一圈 */
    if (this.hover > .02) {
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = `rgba(${G.color},${.32 * this.hover})`;
      ctx.beginPath(); ctx.arc(0, 0, Rr * 1.42, 0, Math.PI * 2); ctx.stroke();
    }
    const halo = ctx.createRadialGradient(-Rr * .25, -Rr * .3, Rr * .2, 0, 0, Rr * 2.1);
    halo.addColorStop(0, "rgba(40,50,62,.26)");
    halo.addColorStop(1, "rgba(40,50,62,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, Rr * 2.1, 0, Math.PI * 2); ctx.fill();

    const body  = ctx.createRadialGradient(-Rr * .3, -Rr * .35, Rr * .12, 0, 0, Rr * 1.05);
    body.addColorStop(0, "#2C3644");
    body.addColorStop(.55, "#1A222D");
    body.addColorStop(1, "#0F151C");
    ctx.beginPath(); ctx.arc(0, 0, Rr, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill();
    /* 一圈略深的「墨边」，让正圆轮廓读起来是墨珠而不是色块 */
    ctx.lineWidth = Math.max(.6, Rr * .085);
    ctx.strokeStyle = "rgba(10,16,22,.5)";
    ctx.stroke();
    ctx.restore();

    /* 4c) 高光（世界坐标，恒定左上，随运动更自然） */
    ctx.beginPath();
    ctx.ellipse(x - R * .34, y - R * .42, R * .26, R * .18, -.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + R * .3, y + R * .32, R * .13, R * .09, -.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(168,196,210,.32)"; ctx.fill();

    /* 4d) 抓取热区跟随墨珠 */
    this.grab.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  loop(now) {
    const dt = clamp((now - this.last) / 16.6667, .2, 3);
    this.last = now;
    this.update(dt, now);
    this.draw(now);
    requestAnimationFrame(this._loop);
  }
}

/* 自动初始化：页面上每个 .card 各一颗墨珠 */
(function initInkDrops() {
  const run = () => document.querySelectorAll(".card").forEach(c => new InkDrop(c));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
