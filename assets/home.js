/* 素水 · 插画坐标沿用 fisher.png 的 901 × 519。 */
const homeWater = (() => {
  const scene = document.querySelector('.scene');
  const canvas = document.getElementById('lake');
  const pen = canvas.getContext('2d');
  const figure = document.getElementById('fisher-img');
  const fisher = document.getElementById('fisher-spot');
  const float = document.getElementById('ripple-spot');
  const flock = document.getElementById('gull-spot');
  const gulls = [[-40,0,.7], [0,-18,1], [37,14,.55]].map(([x,y,size]) =>
    ({x,y,size,phase:x,energy:0,rise:0,delay:0}));
  let skyX, skyY, skyScale, pointer = null, launched = -10;
  const pouch = document.getElementById('pouch-spot');
  const drawing = pouch.querySelector('.pouch');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#28241c';
  const tau = Math.PI * 2;
  const { sin, cos, min, max, exp } = Math;
  let width, height, level, scale, left, top, anchor, bagX, bagY, bagWidth;
  let floatX, floatY;
  let frameId = 0, lastTime = 0, time = 0;
  let attention = 0, gaze = 0, lift = 0, bite = 0, looking = 0;
  let entered = -20, lastRipple = -20;
  let rings = [];
  const hover = matchMedia('(any-hover: hover)');
  const lit = element => element.matches(':focus-visible, .lit') || (hover.matches && element.matches(':hover'));
  const ease = (now, goal, rate, dt) => now + (goal - now) * (1 - exp(-rate * dt));

  function layout() {
    width = scene.clientWidth;
    height = scene.clientHeight;
    const ratio = min(devicePixelRatio, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.lineJoin = pen.lineCap = 'round';
    pen.imageSmoothingQuality = 'medium';
    scale = fisher.offsetWidth / 901;
    left = fisher.offsetLeft;
    level = fisher.offsetTop;
    top = level - scale * 519 * .88;
    anchor = float.offsetLeft;
    floatX = anchor;
    floatY = level;
    skyX = width * (width < 700 ? .74 : .527);
    skyY = height * (width < 700 ? .29 : .225);
    skyScale = min(1.4, max(.62,width/1360));
    flock.style.left = skyX + 'px';
    flock.style.top = skyY - 8*skyScale + 'px';
    flock.style.width = 130*skyScale + 'px';
    flock.style.height = max(48,72*skyScale) + 'px';
    bagWidth = pouch.offsetWidth;
    bagX = pouch.offsetLeft + bagWidth / 160;
    bagY = pouch.offsetTop + bagWidth * .02;
    rings = [];
    schedule();
  }

  function line(path, weight = 1, opacity = 1, color = ink) {
    const alpha = pen.globalAlpha;
    pen.globalAlpha = alpha * opacity;
    pen.strokeStyle = color;
    pen.lineWidth = weight;
    pen.stroke(path);
    pen.globalAlpha = alpha;
  }

  // 沿领口与袖口分层。竿、手指和前臂在同一层，原图其余部分固定。
  const head = new Path2D('M522 -8H675V96L636 103L628 103L608 119L590 118L532 112Z');
  const arm = new Path2D('M-3 95L460 109L559 136L579 166L551 179L533 181L507 183L497 185L489 188L485 197L494 198L492 208L470 214L480 226L482 232L481 241L461 249L416 250L375 231L-3 155Z');
  const body = new Path2D();
  body.rect(0, 0, 901, 519);
  body.addPath(head);
  body.addPath(arm);
  const eye = new Path2D();
  eye.rect(562.6, 64, 5, 11);
  const blinking = new Path2D(head);
  blinking.addPath(eye);

  function layer(mask) {
    pen.save();
    pen.clip(mask, 'evenodd');
    pen.drawImage(figure, 0, 0, 901, 519);
    pen.restore();
  }
  function drawFisher(angle, tilt, blink, surprise) {
    pen.save();
    pen.translate(left, top);
    pen.scale(scale, scale);
    if (!angle && !tilt && !blink) {
      pen.drawImage(figure, 0, 0, 901, 519);
      pen.restore();
      return;
    }
    layer(body);
    if (tilt > .008) {
      // 原画的手臂挡住膝盖。根据抬起距离补上两端的轮廓。
      const knee = new Path2D();
      knee.moveTo(501,185);
      knee.lineTo(503,182-63*tilt);
      knee.moveTo(510,183);
      knee.lineTo(512,181-54*tilt);
      knee.moveTo(541,181);
      knee.lineTo(535,178-31*tilt);
      line(knee, 2.7);
    }
    if (angle > .01) {
      const neck = new Path2D();
      neck.moveTo(606,116);
      neck.lineTo(633 - 27*cos(angle) - 12*sin(angle),104 - 27*sin(angle) + 12*cos(angle));
      line(neck, 2.5);
    }
    pen.save();
    pen.translate(633, 104);
    pen.rotate(angle);
    pen.translate(-633, -104);
    layer(blink ? blinking : head);
    if (blink) line(new Path2D('M562 69q3 3 7 0'), 2.3);
    if (surprise > .01) {
      const length = 17 * surprise;
      for (let i = 0; i < 3; i++) {
        const a = 3.12 + i * .44;
        const mark = new Path2D();
        mark.moveTo(550 + 30*cos(a), 37 + 30*sin(a));
        mark.lineTo(550 + (30+length)*cos(a), 37 + (30+length)*sin(a));
        line(mark, 3.1, surprise);
      }
    }
    pen.restore();
    pen.transform(1, tilt, 0, 1, 0, -566 * tilt);
    layer(arm);
    pen.restore();
  }

  function oval(x, y, radius, squash, alpha, weight = 1) {
    const path = new Path2D();
    path.ellipse(x, y, radius, radius * squash, -.013, .12, 2.82);
    path.moveTo(x - radius*.986,y - radius*.098*squash + radius*.013);
    path.ellipse(x, y, radius * .99, radius * squash, -.013, 3.24, 5.86);
    line(path, weight, alpha);
  }

  // 水面保留断笔，倒影分条取样，波峰处横向错开。
  function water(t) {
    const shore = new Path2D();
    const step = width / 110;
    for (let i = 0; i <= 110; i++) {
      const x = i * step;
      const y = level + 1.2 * sin(i * .17 + t * .38) + .65 * sin(i * .43 - t * .62);
      if (Math.abs(x-anchor) < width*.069 || (x > left + 410*scale && x < left + 593*scale) || i % 31 < 2) {
        shore.moveTo(x,y);
      } else shore.lineTo(x,y);
    }
    line(shore, 1.15, .55);
    for (let i = 0; i < 36; i++) {
      const y = i * 5;
      const dx = 8*sin(t*1.6 + i*.87) + 4*cos(i * 3.1 - t);
      const sy = 455 - y * 2.15;
      pen.globalAlpha = .155 * (1-i/36) * (.78 + .22 * sin(i+t));
      pen.save();
      pen.translate(left + dx*scale, level + (62 + y) * scale);
      pen.scale(scale, -scale);
      pen.drawImage(figure, 380, sy-10, 521, 10, 380, -4.4, 521, 4.4);
      pen.restore();
    }
    pen.globalAlpha = 1;
    for (let i = 0; i < (width < 650 ? 17 : 35); i++) {
      const x = (i * .618 % 1) * width + 7*sin(t*.48 + i);
      const depth = (i * .3819 * 3.53) % 1;
      if (depth > .69 && x > width*.4) continue;
      const y = level + 7 + (height-level) * depth * .92;
      const size = (13 + 39*(i*1.23 % 1)) * min(1.3, width/980);
      const dash = new Path2D();
      dash.moveTo(x, y);
      dash.quadraticCurveTo(x+size*.48, y + 2*sin(t+i), x+size, y-.4);
      const light = i % 3 === 0;
      line(dash, light ? 1.7 : .95, (light ? .62 : .24) * (.78+.22*sin(i+t*.9)), light ? '#fffefa' : ink);
    }
    oval(left+489*scale, level+41*scale, 87*scale, .108, .4);
    oval(left+492*scale, level+41*scale, 122*scale + 4*sin(t), .116, .24);
  }

  function pointAtGulls(e) {
    if (e.pointerType !== 'touch') pointer = {x:e.clientX, y:e.clientY};
  }
  function clearPointer() { pointer = null; }
  flock.addEventListener('pointerenter', pointAtGulls);
  flock.addEventListener('pointermove', pointAtGulls);
  flock.addEventListener('pointerleave', clearPointer);
  flock.addEventListener('pointercancel', clearPointer);
  window.addEventListener('blur', clearPointer);
  function distanceTo(g, p) {
    return Math.hypot((p.x-skyX)/skyScale-g.x, (p.y-skyY)/skyScale-g.y+5);
  }
  flock.addEventListener('click', e => {
    if (motion.matches) return;
    const p = e.detail ? {x:e.clientX,y:e.clientY} : {x:skyX,y:skyY-18*skyScale};
    // 离落点最近的先飞。保留每只鸟的翼相和高度，连点也不会跳回原位。
    [...gulls].sort((a,b)=>distanceTo(a,p)-distanceTo(b,p))
      .forEach((g,i)=>{ g.delay = i*.088; });
    launched = time;
    flock.classList.add('flying');
    schedule();
  });
  function birds(t, dt, nearby) {
    pen.save();
    pen.translate(skyX, skyY);
    pen.scale(skyScale,skyScale);
    const still = motion.matches;
    if (launched >= 0 && (still || time-launched > 2)) {
      launched = -10;
      flock.classList.remove('flying');
    }
    for (const g of gulls) {
      const {x,y,size} = g;
      const age = time-launched-g.delay;
      const hover = nearby ? (pointer ? .23+.77*exp(-(distanceTo(g,pointer)**2)/1600) : .75) : 0;
      const burst = age >= 0 && age < .88 ? min(1,(.88-age)*4) : 0;
      const arc = age >= 0 && age < 1.6 ? sin(Math.PI*(age/1.6)**.74)**2 : 0;
      g.energy = still ? 0 : ease(g.energy, max(hover*.74,burst), burst ? 24 : 9,dt);
      g.rise = still ? 0 : ease(g.rise, arc, 15,dt);
      g.phase = still ? x : g.phase + dt*(1.4+g.energy*(24+5*size));
      const beat = sin(g.phase);
      const climb = g.rise * min(38+38*size, skyY*.54/skyScale);
      const bob = g.energy*(8+2.4*beat);
      pen.save();
      pen.translate(x + 5*sin(t*.42+size) + g.rise*(x*.57+7),
                    y + 3*cos(t*.69+size*3) - climb - bob);
      pen.rotate(-.19 + g.rise*(x*.005+.14));
      const wing = (-10 + 5*beat + g.energy*(6+7*beat)) * size;
      const span = size*(1-.18*g.energy*beat*beat);
      const bend = g.energy*size*(3+2*cos(g.phase));
      const bird = new Path2D();
      bird.moveTo(-14*span, wing);
      bird.quadraticCurveTo(-5*size, wing*.94-bend, 0, 0);
      bird.quadraticCurveTo(3*size, wing-bend, 15*span, wing*1.2);
      line(bird, 1.7*size, .85);
      pen.restore();
    }
    pen.restore();
  }

  function fish(x, y, s, t, angle = 0, direction = 1) {
    pen.save();
    pen.translate(x, y);
    pen.scale(s*direction,s);
    pen.rotate(angle-.12+.07*sin(t));
    const tail = 7*sin(t*2.7);
    const outline = new Path2D();
    outline.moveTo(-19,0);
    outline.bezierCurveTo(-11,-5,-2,-14,16,-7);
    outline.quadraticCurveTo(26,-3,28,0);
    outline.bezierCurveTo(15,12,1,11,-19,0);
    outline.quadraticCurveTo(-25,-6,-34+tail,-7);
    outline.lineTo(-31+tail,0);
    outline.lineTo(-34+tail,7);
    outline.quadraticCurveTo(-25,6,-19,0);
    line(outline, 1.75, .82);
    line(new Path2D('M11 -7Q6 0 11 7M-7 -7L0 -13L5 -9'), 1.35, .8);
    pen.beginPath();
    pen.arc(18, -1, 1.55, 0, tau);
    pen.fillStyle = ink;
    pen.fill();
    pen.restore();
  }

  // 提竿稍后，一尾小鱼从浮标右侧跃起。入水和出水各触发一次涟漪。
  let jumpedAt = -10;
  function leap(t, dt, unit) {
    const age = t - jumpedAt;
    if (age < 0 || age > 1.52) return;
    const start = anchor + min(width*.137, 190);
    const end = anchor + 34*unit;
    const travel = start-end;
    const p = (age - .16) / .88;
    const rise = min(height*.094, travel*.68);
    const y = level - 4*rise*p*(1-p);
    const x = start - travel*p;
    if (p < 1.18) {
      pen.save();
      pen.globalAlpha = min(1, age*6, (1.18-p)*6);
      const pitch = Math.atan2(4*rise*(2*p-1),travel);
      fish(x,y,unit*.85,t*3,pitch+.1,-1);
      pen.restore();
    }
    for (const [location, impact] of [[start,.16],[end,1.04]]) {
      const since = age-impact;
      if (since < 0 || since > .46) continue;
      if (since < dt) splash(location,level,unit*88);
      const progress = since/.46;
      for (const side of [-1,1,1.75]) {
        const drop = new Path2D();
        const spread = side * unit * (10+progress*20);
        const h = unit * (side === 1 ? 28 : 16) * 4*progress*(1-progress);
        drop.moveTo(location+spread,level-h);
        drop.lineTo(location+spread*1.16,level-h-5*unit);
        line(drop, 2*unit, 1-progress);
      }
    }
  }

  function fishingLine(t, tilt, tug) {
    const x = anchor + sin(t*1.3)*3 + tug*6;
    const y = level + sin(t*2.1)*1.45 - tug*5;
    floatX = x;
    floatY = y;
    const tx = left + 5*scale;
    const ty = top + (126-561*tilt)*scale;
    const thread = new Path2D();
    thread.moveTo(tx, ty);
    thread.quadraticCurveTo(x+sin(t*.87)*5, ty + (y-ty)*.52, x, y);
    line(thread, max(1.05, 2.25*scale), .94);
    const current = sin(t*1.04) * 4 - tug * 4;
    drawing.style.transform = 'translateY('+current+'px) rotate('+(sin(t*.89)*4+5+tug*4)+'deg)';
    const underwater = new Path2D();
    underwater.moveTo(x,y+2);
    underwater.quadraticCurveTo(x + 7*sin(t*.77), (level + bagY)/2, bagX, bagY+current);
    pen.setLineDash([2,5]);
    line(underwater, 1.25, .62);
    pen.setLineDash([]);
    const reach = min(width*.107, height*.164);
    for (let i = 0; i < 3; i++) {
      const p = (t*.23 + i/3) % 1;
      oval(x,y,reach*(.1+.93*p),.155,.79*(1-p),1.22);
    }
    pen.fillStyle = ink;
    pen.beginPath();
    pen.ellipse(x,y-3,3,6,.14,0,tau);
    pen.fill();
  }

  function splash(x, y, radius) {
    if (motion.matches) return;
    rings.push({x,y,radius,start:time});
    if (rings.length>9) rings.shift();
  }
  scene.addEventListener('pointermove', event => {
    if (event.clientY > level && time-lastRipple > .19 && !event.target.closest('button')) {
      splash(event.clientX,event.clientY,44);
      lastRipple = time;
    }
  });
  scene.addEventListener('pointerdown', event => {
    if (event.clientY >= level) splash(event.clientX,event.clientY,102);
  });
  let touching = false, touchStart = 0;
  fisher.addEventListener('pointerdown', event => {
    touchStart = 0;
    if (event.pointerType === 'touch') {
      touchStart = performance.now();
      touching = true;
      fisher.setPointerCapture(event.pointerId);
    }
  });
  // 长按看动画，轻点打开 About。只拦截刚完成的这一次长按。
  fisher.addEventListener('click', event => {
    if (!motion.matches && event.detail && touchStart && performance.now()-touchStart > 420) {
      event.stopImmediatePropagation();
    }
    touchStart = 0;
  }, true);
  fisher.addEventListener('lostpointercapture', () => { touching = false; });
  fisher.addEventListener('pointermove', event => {
    gaze = Math.max(-1, Math.min(1,(top+105*scale-event.clientY)/(190*scale)));
  });
  float.addEventListener('pointerenter', () => splash(anchor,level,130));
  const homeLink = document.querySelector('[data-nav="home"]');
  document.querySelectorAll('.glyph').forEach(glyph => {
    function play(effect) {
      if (motion.matches) return;
      glyph.classList.remove('jelly','boing');
      void glyph.offsetWidth;
      glyph.classList.add(effect);
    }
    glyph.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') play('jelly');
    });
    glyph.addEventListener('click', () => play('boing'));
    glyph.addEventListener('animationend', () => glyph.classList.remove('jelly','boing'));
    homeLink.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && !scene.inert) play('jelly');
    });
  });

  // 每个英文字符都有独立的位移与速度。距离取自静止时的字框，字母跳起后不会反复触发。
  const letters = [];
  const labels = document.querySelectorAll('.verse, .nav button, .byline, .signature time');
  for (const label of labels) {
    for (const node of [...label.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const text = node.textContent.trim();
      const original = document.createElement('span');
      original.className = 'accessible-text';
      original.textContent = text;
      const line = document.createElement('span');
      line.className = 'wording';
      line.setAttribute('aria-hidden','true');
      for (const char of text) {
        const el = document.createElement('span');
        el.className = 'letter';
        el.textContent = char;
        line.append(el);
        if (char.trim()) letters.push({el, label, amount:0, speed:0, drift:0, goal:0, side:0});
      }
      node.replaceWith(original,line);
    }
  }

  function measureLetters() {
    for (const item of letters) {
      item.el.style.transform = '';
      item.el.style.color = '';
      item.amount = item.speed = item.drift = item.goal = item.side = 0;
    }
    for (const item of letters) {
      const box = item.el.getBoundingClientRect();
      item.x = box.left + box.width / 2;
      item.y = box.top + box.height / 2;
      item.em = parseFloat(getComputedStyle(item.el).fontSize);
      item.verse = item.label.classList.contains('verse');
    }
  }
  let letterFrame = 0, previousTick = 0;
  function animateLetters(now) {
    const dt = max(0, min(1/30, (now - previousTick)/1000));
    previousTick = now;
    letterFrame = 0;
    let moving = false;
    for (const item of letters) {
      if (!item.goal && !item.amount && !item.speed && !item.drift) continue;
      item.speed += ((item.goal - item.amount)*415 - item.speed*27)*dt;
      item.amount += item.speed*dt;
      item.drift = ease(item.drift,item.side,18,dt);
      if (Math.abs(item.goal-item.amount) + Math.abs(item.speed) + Math.abs(item.drift-item.side) < .003) {
        item.amount = item.goal;
        item.drift = item.side;
        item.speed = 0;
      } else moving = true;
      const rise = item.amount * (item.verse ? .58 : .26);
      const size = 1 + item.amount * (item.verse ? .21 : .12);
      const x = item.drift * (item.verse ? .16 : .09);
      item.el.style.transform = item.amount || item.drift
        ? `translate(${x}em,${-rise}em) rotate(${item.drift*6}deg) scale(${size})`
        : '';
      item.el.style.color = item.verse && item.amount > .28 ? 'var(--ink)' : '';
    }
    if (moving) letterFrame = requestAnimationFrame(animateLetters);
  }

  function senseLetters(event) {
    if (motion.matches) return;
    const reset = !event || event.pointerType === 'touch' || document.body.classList.contains('modal-open');
    let changed = false;
    for (const item of letters) {
      if (!item.em) continue;
      const dx = reset ? Infinity : (item.x-event.clientX)/item.em;
      const dy = reset ? Infinity : (item.y-event.clientY)/item.em;
      const distance = Math.hypot(dx/3.15,dy/1.65);
      const goal = distance < 1 ? (1-distance*distance)**3 : 0;
      const side = goal ? goal * dx * 1.35 : 0;
      if (goal !== item.goal || side !== item.side) changed = true;
      item.goal = goal;
      item.side = side;
    }
    if (changed && !letterFrame) {
      previousTick = performance.now();
      letterFrame = requestAnimationFrame(animateLetters);
    }
  }
  document.addEventListener('pointermove', senseLetters, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => senseLetters());
  window.addEventListener('blur', () => senseLetters());
  document.fonts.ready.then(measureLetters);
  window.addEventListener('resize', measureLetters);
  motion.addEventListener('change', measureLetters);
  new MutationObserver(measureLetters).observe(document.body, {attributes:true,attributeFilter:['class']});
  scene.addEventListener('transitionend', event => {
    if (event.target === scene && event.propertyName === 'transform') measureLetters();
  });

  let watching = false;
  function render(now) {
    frameId = 0;
    if (!figure.naturalWidth || !width) return;
    const still = motion.matches;
    const active = !still && (touching || lit(fisher));
    const nearby = !still && (pointer !== null || flock.matches(':focus-visible'));
    if (!still && !active && !nearby && time-launched > 2 && attention < .01 && !rings.length && time-jumpedAt > 1.6 && now-lastTime < 31) {
      schedule();
      return;
    }
    const dt = min(.08, (now - lastTime)/1000);
    lastTime = now;
    time += dt;
    const t = still ? 0 : time;
    if (active && !watching) {
      entered = t;
      if (t-jumpedAt > 1.68) jumpedAt = t+.36;
    }
    watching = active;
    const elapsed = t - entered;
    const raising = active && elapsed > .12;
    attention = still ? 0 : ease(attention, active ? 1 : 0, active ? 9 : 5, dt);
    lift = still ? 0 : ease(lift, raising ? 1 : 0, raising ? 7 : 4, dt);
    const nibble = exp(-(((t%10.8)-7.8)**2)/.12);
    bite = still ? 0 : ease(bite, lit(float) || lit(pouch) ? 1 : nibble, 6, dt);
    const nod = Math.sin(elapsed*10) * exp(-elapsed*3);
    looking = ease(looking, gaze, 8, dt);
    const glance = exp(-(((t-jumpedAt)-.95)**2)/.103);
    const angle = attention * (.32 + .124*looking + .18*nod - .24*glance);
    const tilt = (still ? 0 : .003*sin(t*1.6)) + .106*lift + .037*bite;
    const surprise = active ? min(1,elapsed*7)*max(0,1-(elapsed-.56)*2.5) : 0;
    const blink = !still && (t%5.3 > 5.15 || (elapsed > .08 && elapsed < .21));
    if (elapsed >= .34 && elapsed-dt < .34) splash(anchor,level,145);
    const tug = lift + bite;
    pen.clearRect(0,0,width,height);
    water(t);
    birds(t,dt,nearby);
    fishingLine(t,tilt,tug);
    drawFisher(angle,tilt,blink,surprise);
    const unit = min(1.2,max(.58,width/1300));
    const narrow = width <= 700 || width / height <= 1.2;
    const fishX = narrow ? .64 : .212;
    fish(width*fishX + sin(t*.44)*21, level+(height-level)*.54+sin(t*1.2)*5, unit, t);
    if (width > 700) fish(width*.163 + sin(t*.45)*23, level+(height-level)*.66+sin(t)*6, unit*.62,t+2);
    if (!still) leap(t,dt,unit);
    rings = rings.filter(r => !still && time-r.start < 1.6);
    for (const r of rings) {
      const age = (time-r.start)/1.6;
      oval(r.x,r.y,r.radius*(1-(1-age)**2),.19,.47*(1-age));
    }
    if (!scene.classList.contains('drawn')) scene.classList.add('drawn');
    if (!still) schedule();
  }

  function schedule() {
    if (!frameId && !document.hidden && !document.body.matches('.modal-open, .page-mode')) {
      frameId = requestAnimationFrame(render);
    }
  }
  new ResizeObserver(layout).observe(scene);
  new MutationObserver(schedule).observe(document.body, {attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  figure.addEventListener('load', layout);
  layout();
  return {
    floatPosition: () => ({ x: floatX / width, y: floatY / height }),
    ripple: () => splash(floatX, floatY, min(width * .16, 170))
  };
})();
