// The two three.js scenes: the fire (hero) and the crate stack.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COAL = 0x2b0d05, FLAME = 0xffd27a;
  const el = id => document.getElementById(id);

  // Renderer, camera, resize and a loop that only runs while the box is on screen.
  function stage(box, fov) {
    const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    box.prepend(gl.domElement);
    const s = { gl, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(fov, 1, .1, 100), w: 1, h: 1, tick: null, fit: null };
    let seen = false, id = 0, last = 0;
    const frame = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      s.cam.updateMatrixWorld(); // labels are projected before render() would do it
      s.tick(dt, now / 1000);
      gl.render(s.scene, s.cam);
      id = seen && !still ? requestAnimationFrame(frame) : 0;
    };
    s.draw = () => { if (!id) id = requestAnimationFrame(frame); };
    const size = new ResizeObserver(() => {
      s.w = box.clientWidth; s.h = box.clientHeight;
      if (!s.w || !s.h) return;
      gl.setSize(s.w, s.h, false);
      s.cam.aspect = s.w / s.h; s.fit?.(); s.cam.updateProjectionMatrix(); s.draw();
    });
    const view = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) s.draw(); });
    s.start = () => { size.observe(box); view.observe(box); };
    s.place = (node, v, dy = 0, taken = null) => {
      const p = v.clone().project(s.cam), half = node.offsetWidth / 2;
      const x = Math.max(half + 4, Math.min(s.w - half - 4, (p.x + 1) / 2 * s.w));
      let y = (1 - p.y) / 2 * s.h + dy;
      // Labels that share a `taken` list move down until they are clear of each other.
      while (taken?.some(t => Math.abs(t.x - x) < t.half + half + 3 && Math.abs(t.y - y) < 21)) y += 4;
      taken?.push({ x, y, half });
      node.style.transform = `translate(${x - half}px,${y}px)`;
    };
    return s;
  }
  const lights = scene => {
    scene.add(new THREE.HemisphereLight(0xffe0c8, 0x5a1a08, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, .9); sun.position.set(-4, 8, 6); scene.add(sun);
  };

  // Soft round particles whose size and colour follow their age.
  function embers(count) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), age = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('age', new THREE.BufferAttribute(age, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: 1 } },
      vertexShader: 'attribute float age;varying float a;uniform float px;void main(){a=age;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=px*(1.-a)*(1.-a*.4)/-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float s=smoothstep(1.,.15,d);vec3 c=mix(vec3(1.,.97,.8),vec3(1.,.7,.2),smoothstep(0.,.55,a));c=mix(c,vec3(1.,.42,.1),smoothstep(.5,1.,a));gl_FragColor=vec4(c,s*(1.-a)*.75);}',
    });
    const points = new THREE.Points(geo, mat); points.frustumCulled = false;
    return { points, pos, age, mat, geo };
  }

  function fire() {
    const box = el('fire'), s = stage(box, 36), { scene, cam } = s;
    lights(scene);
    const coal = new THREE.MeshStandardMaterial({ color: COAL, roughness: .65, metalness: .2, side: THREE.DoubleSide });
    const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 48);
    scene.add(new THREE.Mesh(lathe([[0, -1.9], [.95, -1.9], [.9, -1.72], [.28, -1.5], [.17, -.9], [.24, -.35], [.85, -.12], [1.18, .3], [1.24, .32], [1.1, .24], [.75, 0], [0, -.08]]), coal));
    const glow = new THREE.PointLight(FLAME, 2.2, 9); glow.position.y = 1; scene.add(glow);

    const names = [['Terminal', 'attaches over a local WebSocket'], ['Telegram', 'goes through the messaging gateway'], ['Desktop', 'is a thin shell over the daemon'], ['Dashboard', 'is served by the daemon itself'],
      ['Editors', 'drive it through the Agent Client Protocol'], ['Slack', 'maps each chat to a session'], ['OpenAI API', 'lets your own programs call the agent'], ['Voice', 'hears you and speaks its answers']];
    const stands = names.map(([name, how], i) => {
      const a = i / names.length * Math.PI * 2 + .39, at = new THREE.Vector3(Math.cos(a) * 3.1, -1, Math.sin(a) * 3.1);
      const post = new THREE.Mesh(lathe([[0, -.9], [.3, -.9], [.08, -.7], [.06, -.1], [.26, .12], [.2, .1], [0, 0]]), coal);
      post.position.copy(at); scene.add(post);
      const top = at.clone().setY(-.8);
      const curve = new THREE.QuadraticBezierCurve3(top, at.clone().multiplyScalar(.55).setY(1.1), new THREE.Vector3(0, .35, 0));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(30)), new THREE.LineBasicMaterial({ color: 0xffb27a, transparent: true, opacity: .55 })));
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = name; box.append(button);
      button.onclick = () => { send(i); el('say').textContent = `${name} ${how}.`; };
      return { top, curve, button, heat: i === 0 ? 1 : 0, foot: at.clone().setY(-1.9) };
    });

    const N = 620, f = embers(N), life = new Float32Array(N).map(() => Math.random()), seed = new Float32Array(N).map(() => Math.random());
    scene.add(f.points);
    const M = 160, small = embers(M); scene.add(small.points);
    const messages = [], K = 48, trail = embers(K); trail.age.fill(1); scene.add(trail.points);
    let surge = 0, idle = 1;
    const send = i => { messages.push({ i, t: 0, dir: 1 }); s.draw(); if (still) { stands.forEach((d, j) => { d.heat = j === i ? 1 : 0; }); } };

    const flame = (dt, t) => {
      for (let i = 0; i < N; i++) {
        life[i] += dt * (.55 + seed[i] * .55);
        if (life[i] > 1) { life[i] = 0; seed[i] = Math.random(); }
        const a = life[i], ang = seed[i] * 251, r = Math.sqrt((seed[i] * 97) % 1) * .82 * (1 - a) ** .8 * (1 + a);
        f.pos[i * 3] = Math.cos(ang) * r + Math.sin(t * 2.6 + a * 5) * .2 * a;
        f.pos[i * 3 + 1] = .1 + a * (2 + seed[i] * .9 + surge * .8);
        f.pos[i * 3 + 2] = Math.sin(ang) * r + Math.cos(t * 2.1 + a * 4) * .16 * a;
        f.age[i] = a;
      }
      for (let i = 0; i < M; i++) {
        const d = stands[i % 8], a = (t * .9 + i * .137) % 1, ang = i * 2.4;
        small.pos[i * 3] = d.top.x + Math.cos(ang) * .15 * (1 - a);
        small.pos[i * 3 + 1] = d.top.y - .08 + a * .75 * d.heat;
        small.pos[i * 3 + 2] = d.top.z + Math.sin(ang) * .15 * (1 - a);
        small.age[i] = 1 - (1 - a) * Math.min(1, d.heat);
      }
    };
    const travel = dt => {
      trail.age.fill(1);
      let n = 0;
      for (const m of [...messages]) {
        m.t += dt / 1.1;
        if (m.t >= 1) {
          messages.splice(messages.indexOf(m), 1);
          if (m.dir > 0) { surge = 1; messages.push({ i: m.i, t: -.25, dir: -1 }); } else stands[m.i].heat = 1.3;
          continue;
        }
        for (let j = 0; j < 8 && n < K; j++, n++) {
          const u = Math.max(0, Math.min(1, m.t - j * .02));
          stands[m.i].curve.getPoint(m.dir > 0 ? u : 1 - u).toArray(trail.pos, n * 3);
          trail.age[n] = m.t < 0 ? 1 : j / 9;
        }
      }
    };
    let turn = 0;
    s.fit = () => {
      cam.position.set(0, 3.1, s.w / s.h < 1.05 ? 12.2 * Math.max(1, .95 / (s.w / s.h)) : 12.4);
      cam.lookAt(0, -.35, 0);
      const px = s.h * gl(s);
      f.mat.uniforms.px.value = px * 1.35; small.mat.uniforms.px.value = px * .5; trail.mat.uniforms.px.value = px * .75;
    };
    const gl = x => x.gl.getPixelRatio();
    s.tick = (dt, t) => {
      surge *= .97; turn += dt * .05;
      scene.rotation.y = Math.sin(turn) * .28;
      scene.updateMatrixWorld();
      if ((idle -= dt) < 0) { idle = 3.2; send(Math.floor(Math.random() * 8)); }
      flame(dt, t); if (!still) { travel(dt); stands.forEach(d => { d.heat = Math.max(0, d.heat - dt * .16); }); }
      for (const e of [f, small, trail]) { e.geo.attributes.position.needsUpdate = true; e.geo.attributes.age.needsUpdate = true; }
      glow.intensity = 2 + Math.sin(t * 9) * .25 + surge;
      stands.forEach(d => { s.place(d.button, d.foot.clone().applyMatrix4(scene.matrixWorld), 2); d.button.classList.toggle('lit', d.heat > .35); });
    };
    s.start();
  }

  function stack() {
    const box = el('stack'), s = stage(box, 34), { scene, cam } = s, group = new THREE.Group();
    lights(scene); scene.add(group);
    const names = Object.keys(CRATES), users = Object.fromEntries(names.map(n => [n, names.filter(m => CRATES[m].d.includes(n))]));
    const cold = new THREE.Color(0x8a2c10), hot = new THREE.Color(0xffd9a0), mesh = {};
    const levels = Math.max(...names.map(n => CRATES[n].l));
    for (let l = 0; l <= levels; l++) {
      const row = names.filter(n => CRATES[n].l === l), r = row.length < 2 ? 0 : .7 + row.length * .27;
      row.forEach((n, i) => {
        const a = i / row.length * Math.PI * 2 + l * .7, size = .26 + Math.cbrt(CRATES[n].n) * .0135;
        const m = new THREE.Mesh(new THREE.BoxGeometry(size, size * .8, size), new THREE.MeshStandardMaterial({ color: cold.clone().lerp(hot, l / levels), roughness: .6, transparent: true }));
        m.position.set(Math.cos(a) * r, (l - levels / 2) * .86, Math.sin(a) * r); m.rotation.y = -a; m.name = n;
        mesh[n] = m; group.add(m);
      });
    }
    const line = (pairs, color, opacity) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pairs.flatMap(([a, b]) => [mesh[a].position, mesh[b].position])), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    group.add(line(names.flatMap(n => CRATES[n].d.map(d => [n, d])), 0xffb27a, .05));
    let bright = [], tags = [];
    const select = name => {
      const c = CRATES[name], near = new Set([name, ...c.d, ...users[name]]);
      bright.forEach(b => { group.remove(b); b.geometry.dispose(); b.material.dispose(); });
      bright = [line(c.d.map(d => [name, d]), FLAME, 1), line(users[name].map(u => [u, name]), 0xff7a3c, .85)];
      bright.forEach(b => group.add(b));
      names.forEach(n => { const m = mesh[n].material, on = near.has(n); m.opacity = on ? 1 : .16; m.transparent = !on; m.depthWrite = on; m.needsUpdate = true; mesh[n].material.emissive.set(n === name ? 0xa86a10 : 0); });
      tags.forEach(t => t.node.remove());
      const labelled = near.size > 14 ? [name] : [...near];
      tags = labelled.map(n => { const node = document.createElement('span'); node.textContent = n; if (n === name) node.className = 'sel'; box.append(node); return { n, node }; });
      el('pick').value = name;
      const chips = a => a.length ? `<div class="chips">${a.map(n => `<button type="button" data-c="${n}">${n}</button>`).join('')}</div>` : '<p style="margin:6px 0 18px">none</p>';
      const dir = crateDir(name);
      el('crate').innerHTML = `<h3>${dir}</h3><p style="margin:8px 0">${esc(c.t)}.</p><p style="margin-bottom:18px">${c.n.toLocaleString('en')} lines. <a href="${REPO}/tree/main/crates/${dir}">Open the source</a></p><strong>Uses ${c.d.length}</strong>${chips(c.d)}<strong>Used by ${users[name].length}</strong>${chips(users[name])}`;
      s.draw();
    };
    el('pick').innerHTML = [...names].sort().map(n => `<option value="${n}">${crateDir(n)}</option>`).join('');
    el('pick').onchange = e => select(e.target.value);
    el('crate').addEventListener('click', e => { if (e.target.dataset.c) select(e.target.dataset.c); });

    let drag = null, moved = 0, spin = .1, yaw = .4;
    box.addEventListener('pointerdown', e => { drag = e.clientX; moved = 0; });
    addEventListener('pointermove', e => { if (drag === null) return; const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); yaw += d * .008; spin = 0; s.draw(); });
    addEventListener('pointercancel', () => { drag = null; });
    addEventListener('pointerup', () => { drag = null; });
    const ray = new THREE.Raycaster();
    box.addEventListener('click', e => {
      if (moved > 6) return;
      const r = box.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
      const hit = ray.intersectObjects(Object.values(mesh))[0];
      if (hit) { spin = 0; select(hit.object.name); }
    });
    s.fit = () => { cam.position.set(0, 3.6, Math.max(18, 14.5 / (s.w / s.h))); cam.lookAt(0, 0, 0); };
    s.tick = dt => {
      yaw += dt * spin; group.rotation.y = yaw; group.updateMatrixWorld();
      const taken = [];
      tags.forEach(t => s.place(t.node, mesh[t.n].getWorldPosition(new THREE.Vector3()), 12, taken));
    };
    select('agent');
    s.start();
  }

  for (const [run, id] of [[fire, 'fire'], [stack, 'stack']]) {
    try { run(); } catch (err) {
      console.error(err);
      el(id).innerHTML = '<p class="nogl">This 3D view needs WebGL, which is unavailable here. The rest of the page works without it.</p>';
    }
  }
}
