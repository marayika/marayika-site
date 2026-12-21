/* Gallery house: renders each room as a lit 3D gallery space.
   Falls back to the drawn room if WebGL is not available. */
const THREE = await import(new URL('./three.module.min.js', import.meta.url).href);

const rooms = document.querySelectorAll('.rm');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function noise(ctx, w, h, amt, base) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amt;
    d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function blotches(ctx, w, h, count, rmin, rmax, col) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rmin + Math.random() * (rmax - rmin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function plaster() {
  return canvasTex(1024, 512, (ctx, w, h) => {
    noise(ctx, w, h, 7, [238, 233, 223]);
    blotches(ctx, w, h, 90, 30, 140, 'rgba(120,105,85,0.012)');
    blotches(ctx, w, h, 60, 20, 90, 'rgba(255,255,255,0.05)');
  });
}

function concrete() {
  const t = canvasTex(1024, 1024, (ctx, w, h) => {
    noise(ctx, w, h, 14, [178, 174, 167]);
    blotches(ctx, w, h, 160, 40, 200, 'rgba(70,66,60,0.06)');
    blotches(ctx, w, h, 120, 30, 160, 'rgba(210,205,195,0.06)');
    ctx.strokeStyle = 'rgba(90,86,80,0.35)'; ctx.lineWidth = 1.5;
    for (let k = 0; k <= 4; k++) { const p = k * w / 4; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5);
  return t;
}

function roughMap() {
  const t = canvasTex(512, 512, (ctx, w, h) => {
    noise(ctx, w, h, 40, [110, 110, 110]);
    blotches(ctx, w, h, 80, 30, 120, 'rgba(255,255,255,0.10)');
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5);
  return t;
}

function noteTex(no, name) {
  return canvasTex(512, 640, (ctx, w, h) => {
    ctx.fillStyle = '#FBF8F1'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#555555'; ctx.textAlign = 'center';
    ctx.font = '600 46px "IM Fell English", Georgia, serif';
    ctx.fillText(('ROOM ' + no).split('').join(String.fromCharCode(8202)), w / 2, h * 0.45);
    ctx.fillStyle = '#BB0303';
    ctx.font = 'italic 700 120px "IM Fell English", Georgia, serif';
    ctx.fillText(name, w / 2, h * 0.70);
    // red paper clip over the top edge
    ctx.strokeStyle = '#BB0303'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(w * 0.2, -10); ctx.scale(3.2, 3.2);
    ctx.beginPath(); ctx.moveTo(16, 24); ctx.lineTo(16, 52); ctx.arc(11.5, 52, 4.5, 0, Math.PI); ctx.lineTo(7, 11); ctx.arc(14, 11, 7, Math.PI, 0); ctx.lineTo(21, 56); ctx.arc(12, 56, 9, 0, Math.PI); ctx.lineTo(3, 18);
    ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore();
  });
}

function loadTex(url) {
  return new Promise(res => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, () => res(null)));
}

async function build(rm) {
  const host = rm.querySelector('.gl');
  const buttons = [...rm.querySelectorAll('.zoomb')];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a2824');

  const W = 8, D = 8.5, H = 3.6;
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster(), roughness: 0.95, color: rm.dataset.wall || '#ffffff' });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  back.position.set(0, H / 2, 0); back.receiveShadow = true; scene.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
    side.position.set(s * W / 2, H / 2, D / 2); side.rotation.y = -s * Math.PI / 2; side.receiveShadow = true; scene.add(side);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#E9E5DD', roughness: 1, emissive: '#cfc9be', emissiveIntensity: 0.55 }));
  ceil.position.set(0, H, D / 2); ceil.rotation.x = Math.PI / 2; scene.add(ceil);
  const floorMat = new THREE.MeshStandardMaterial({ map: concrete(), roughnessMap: roughMap(), roughness: 0.55, metalness: 0.0, color: '#e4e1da' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, D / 2); floor.receiveShadow = true; scene.add(floor);
  // skirting shadow gap
  const sk = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, 0.012), new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 }));
  sk.position.set(0, 0.04, 0.006); scene.add(sk);

  // light: soft ambient bounce + a broad ceiling wash + one spot per frame
  scene.add(new THREE.HemisphereLight('#fffaf0', '#8a857c', 1.7));
  scene.add(new THREE.AmbientLight('#fff8ee', 0.35));
  const wash = new THREE.DirectionalLight('#fff3df', 1.1);
  wash.position.set(1.5, 6, 6); wash.target.position.set(0, 0, 2);
  wash.castShadow = true; wash.shadow.mapSize.set(2048, 2048); wash.shadow.radius = 8; wash.shadow.bias = -0.0005;
  Object.assign(wash.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
  scene.add(wash, wash.target);

  // artworks
  const textures = await Promise.all(buttons.map(b => loadTex(b.querySelector('img').currentSrc || b.querySelector('img').src)));
  const fh = 1.12; const gap = 0.3; const frames = [];
  const dims = textures.map(t => { const a = t ? t.image.width / t.image.height : 2 / 3; return { w: fh * a, t }; });
  const total = dims.reduce((s, d) => s + d.w + 0.12, 0) + gap * (dims.length - 1);
  let x = -total / 2 - 0.42; const cy = 1.62;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: '#3d3b37', roughness: 0.5, metalness: 0.4 }));
  rail.position.set(0, H - 0.08, 1.9); scene.add(rail);
  dims.forEach((d, i) => {
    const fw = d.w + 0.12, fhh = fh + 0.12;
    const cx = x + fw / 2; x += fw + gap;
    const g = new THREE.Group(); g.position.set(cx, cy, 0.03);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.04, fhh + 0.04, 0.04), new THREE.MeshStandardMaterial({ color: '#1b1916', roughness: 0.45 }));
    frame.castShadow = true; g.add(frame);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(fw, fhh), new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.9 }));
    mat.position.z = 0.021; g.add(mat);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(d.w, fh), new THREE.MeshStandardMaterial({ map: d.t, roughness: 0.7 }));
    art.position.z = 0.022; g.add(art);
    art.userData.btn = buttons[i]; frame.userData.btn = buttons[i]; mat.userData.btn = buttons[i];
    frames.push(frame, mat, art);
    scene.add(g);
    // a spot from the track, aimed at this frame
    const sp = new THREE.SpotLight('#fff4dc', 14, 10, 0.4, 0.9, 1.8);
    sp.position.set(cx, H - 0.15, 1.9); sp.target.position.set(cx, cy - 0.05, 0);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.radius = 6; sp.shadow.bias = -0.0008;
    scene.add(sp, sp.target);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 20), new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.4 }));
    can.position.set(cx, H - 0.17, 1.9); can.rotation.x = -0.75; scene.add(can);
  });
  const lastRight = x - gap;

  // paper label beside the work (HTML, projected onto the wall)
  const label = rm.querySelector('.walltext');

  // room note pinned on the left wall
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.425), new THREE.MeshStandardMaterial({ map: noteTex(rm.dataset.no, rm.dataset.name), roughness: 0.9 }));
  note.position.set(-W / 2 + 0.006, 1.62, 1.6); note.rotation.y = Math.PI / 2; note.rotation.x = 0.0; note.rotateZ(0.04); note.castShadow = true; scene.add(note);

  // bench: a plaster block
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.5), new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.85 }));
  bench.position.set(-0.3, 0.21, 2.5); bench.rotation.y = 0.09; bench.castShadow = true; bench.receiveShadow = true; scene.add(bench);

  const camera = new THREE.PerspectiveCamera(50, 2, 0.1, 50);
  const look = new THREE.Vector3(0, 1.4, 0);
  let base = new THREE.Vector3(0, 1.6, 6.4), tx = 0, ty = 0, cxm = 0, cym = 0;

  function fit() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole wall group in view on narrow screens
    const need = Math.max(total + 1.6, 3.2);
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = Math.max(6.3, (need / 2) / Math.tan(hfov / 2) + 0.4);
    base.set(0, 1.55, Math.min(dist, D - 0.2));
    camera.updateProjectionMatrix();
    render();
  }

  const v = new THREE.Vector3();
  function placeLabel() {
    if (!label) return;
    v.set(lastRight + 0.35, cy + fh / 2 + 0.06, 0.01).project(camera);
    const r = host.getBoundingClientRect();
    const px = (v.x * 0.5 + 0.5) * r.width, py = (-v.y * 0.5 + 0.5) * r.height;
    // scale the paper with distance so it reads as an object in the room
    const p2 = new THREE.Vector3(lastRight + 0.35 + 0.62, cy + fh / 2 + 0.06, 0.01).project(camera);
    const wpx = ((p2.x - v.x) * 0.5) * r.width;
    if (r.width < 700) {
      const b = new THREE.Vector3(0, cy - fh / 2 - 0.12, 0.01).project(camera);
      const lw = Math.min(260, r.width * 0.7);
      label.style.setProperty('--lw', lw + 'px');
      label.style.left = (r.width - lw) / 2 + 'px'; label.style.top = ((-b.y * 0.5 + 0.5) * r.height + 10) + 'px';
    } else {
      label.style.left = px + 'px'; label.style.top = py + 'px';
      label.style.setProperty('--lw', wpx + 'px');
    }
  }

  function render() {
    camera.position.set(base.x + cxm * 0.35, base.y + cym * 0.12, base.z);
    camera.lookAt(look);
    renderer.render(scene, camera);
    placeLabel();
  }

  let raf = 0;
  function loop() {
    cxm += (tx - cxm) * 0.08; cym += (ty - cym) * 0.08;
    render();
    if (Math.abs(tx - cxm) > 0.001 || Math.abs(ty - cym) > 0.001) raf = requestAnimationFrame(loop); else raf = 0;
  }
  if (!reduce && matchMedia('(pointer: fine)').matches) {
    host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5); ty = -((e.clientY - r.top) / r.height - 0.5); if (!raf) raf = requestAnimationFrame(loop); });
    host.addEventListener('pointerleave', () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); });
  }

  // click a frame to step closer (opens the existing viewer)
  const ray = new THREE.Raycaster(), m = new THREE.Vector2();
  function hit(e) { const r = host.getBoundingClientRect(); m.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(m, camera); const h = ray.intersectObjects(frames)[0]; return h && h.object.userData.btn; }
  host.addEventListener('click', e => { const b = hit(e); if (b) b.click(); });
  host.addEventListener('mousemove', e => { host.style.cursor = hit(e) ? 'zoom-in' : 'default'; });

  new ResizeObserver(fit).observe(host);
  document.fonts && document.fonts.ready.then(() => { note.material.map = noteTex(rm.dataset.no, rm.dataset.name); note.material.needsUpdate = true; render(); });
  fit();
  rm.classList.add('is3d');
}

try {
  const t = document.createElement('canvas');
  if (t.getContext('webgl2') || t.getContext('webgl')) rooms.forEach(rm => build(rm).catch(() => {}));
} catch (e) {}
