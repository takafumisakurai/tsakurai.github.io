// Generative drawings are deterministic. No network, fonts or image assets required.
(function (w) {
  'use strict';
  const { sin, cos, PI } = Math;
  const forms = [
    { name: 'Phase shift', twist: 3, tilt: 62, lines: 57, phase: .4, wave: .09 },
    { name: 'Orbit', twist: 1, tilt: 68, lines: 42, phase: .79, wave: .18 },
    { name: 'Interference', twist: 5, tilt: 43, lines: 36, phase: 1, wave: .24 }
  ];

  function scene(canvas, width, height) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return ctx;
  }

  // A family of closed curves running along a twisted strip. Project the
  // strip onto the viewing plane, then fit its actual bounds to the frame.
  function draw(canvas, form, dark, angle = 0) {
    const ctx = scene(canvas, 580, 464);
    const { twist, tilt, lines, phase, wave } = form;
    const ax = tilt * PI / 180;
    const az = -.41 + angle;
    const vertices = [];
    const segments = twist % 2 ? 576 : 288;
    for (let j = 0; j <= segments; j++) {
      const t = j / 144 * PI;
      const spin = t * twist / 2 + phase;
      vertices.push([cos(t), sin(t), cos(spin), sin(spin), wave * sin(3 * t + .3)]);
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const curves = [];
    for (let i = 0; i < lines; i++) {
      const u = twist % 2 ? i / (lines - 1) : 2 * i / (lines - 1) - 1;
      const width = .59 * u, depth = .046 * sin(u * PI);
      const points = new Float32Array(vertices.length * 2);
      let next = 0;
      for (const [cx, cy, p, q, h] of vertices) {
        const radius = 1 + width * p - depth * q;
        const x = radius * cx, y = radius * cy, z = width * q + depth * p + h;
        const v = y * cos(ax) - z * sin(ax);
        const k = 1 + .07 * (y * sin(ax) + z * cos(ax));
        const X = k * (x * cos(az) - v * sin(az));
        const Y = k * (x * sin(az) + v * cos(az));
        points[next++] = X; points[next++] = Y;
        x0 = Math.min(x0, X); x1 = Math.max(x1, X);
        y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      }
      curves.push(points);
    }
    const scale = Math.min(544 / (x1 - x0), 416 / (y1 - y0));
    ctx.save();
    ctx.translate(290, 232);
    const ink = ctx.createLinearGradient(-205, 165, 100, -190);
    ink.addColorStop(0, dark ? '#9179ff' : '#271296');
    ink.addColorStop(.45, dark ? '#a18aff' : '#5130e6');
    ink.addColorStop(1, dark ? '#cbbcff' : '#9473ff');
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.05;
    ctx.globalAlpha = dark ? .83 : .87;
    for (const path of curves) {
      ctx.beginPath();
      for (let j = 0; j < path.length; j += 2) {
        ctx.lineTo((path[j] - (x0 + x1) / 2) * scale, (path[j + 1] - (y0 + y1) / 2) * scale);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function covers(doc) {
    let seed = 928;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plot = scene(doc.getElementById('clusters'), 420, 250);
    plot.fillStyle = '#e7e3ff';
    plot.fillRect(0, 0, 420, 250);
    for (let y = 6; y < 250; y += 12) {
      for (let x = 6; x < 420; x += 12) {
        plot.fillStyle = '#afa6dc'; plot.fillRect(x, y, 1, 1);
      }
    }
    // Three clouds with overlapping boundaries, and a selected neighborhood.
    for (const [x, y, color] of [[132, 142, '#4820d4'], [284, 95, '#805dfe'], [243, 195, '#ad94fb']]) {
      for (let i = 0; i < 455; i++) {
        const t = rand() * 2 * PI, r = Math.sqrt(-2 * Math.log(rand()));
        const px = x + r * 44 * cos(t), py = y + r * 25 * sin(t) - (px - x) * .55;
        plot.fillStyle = color;
        plot.beginPath(); plot.arc(px, py, .95 + rand() * 1.6, 0, 2 * PI); plot.fill();
      }
    }
    plot.strokeStyle = '#25124d'; plot.lineWidth = 1;
    plot.setLineDash([3, 3]); plot.beginPath(); plot.arc(204, 120, 45, 0, 2 * PI); plot.stroke();
    plot.fillStyle = '#201737'; plot.beginPath(); plot.arc(204, 120, 5, 0, 2 * PI); plot.fill();
    plot.strokeStyle = 'white'; plot.lineWidth = 2; plot.setLineDash([]); plot.stroke();

    const raster = scene(doc.getElementById('streams'), 420, 250);
    raster.fillStyle = '#101a1d'; raster.fillRect(0, 0, 420, 250);
    const colors = ['#223336','#294a47','#36736a','#47ac95','#5bebbd','#b9ffdd'];
    for (let y = 0; y < 26; y++) {
      for (let x = 0; x < 43; x++) {
        const dist = y - 12.5 - sin(x / 6) * 4 - cos(x / 4) * 1.4;
        const strength = Math.exp(-Math.abs(dist) / (3 + 2.6 * sin(x / 4))) * (.58 + rand() * .85);
        const index = Math.min(5, Math.floor(strength * 6 + rand() * .9));
        raster.fillStyle = colors[index];
        raster.fillRect(x * 10 + 1, y * 10 + 1, 7.5, 7.5);
      }
    }
    const ridge = scene(doc.getElementById('terrain'), 420, 250);
    ridge.fillStyle = '#ffead9'; ridge.fillRect(0, 0, 420, 250);
    for (let i = 0; i < 55; i++) {
      ridge.beginPath();
      for (let x = -2; x < 425; x += 2) {
        const h = 114 * Math.exp(-((x - 255 + i * 2.2) ** 2) / 6500);
        const y = 148 + i * 3.3 - .09 * x - h * (.89 + .16 * sin(x / 30 + i / 16)) + 26 * cos(x / 47 + i / 9);
        ridge.lineTo(x, y);
      }
      ridge.lineTo(426, 420); ridge.lineTo(-2, 420); ridge.closePath();
      ridge.fillStyle = '#ffe6d1'; ridge.fill();
      ridge.strokeStyle = '#dc531f'; ridge.lineWidth = 1.2; ridge.stroke();
    }
    // Each line is one record. The offsets align into a rolling wave.
    const records = scene(doc.getElementById('records'), 420, 250);
    records.fillStyle = '#0c2055'; records.fillRect(0, 0, 420, 250);
    for (let row = -10; row < 36; row++) {
      const y = row * 10;
      const offset = 9 * sin(row * .25);
      for (let col = -2; col < 23; col++) {
        const x = col * 23 + offset;
        const wave = 56 * sin(col * .3 + row * .08);
        const d = Math.abs(y - 125 + wave * .33);
        const intensity = Math.exp(-d * d / 4400);
        const light = 32 + 50 * intensity + rand() * 12;
        records.fillStyle = 'hsl(' + (223 - intensity * 25) + ', 95%, ' + light + '%)';
        records.fillRect(x, y + wave - .11 * (x - 210), 4 + rand() * 16, 2 + intensity * 2);
      }
    }

    // Compact circuit traces. One path crosses the entire diagnostic grid.
    const routes = scene(doc.getElementById('routes'), 420, 250);
    routes.fillStyle = '#fff0b3'; routes.fillRect(0, 0, 420, 250);
    routes.lineJoin = 'round';
    routes.lineCap = 'round';
    const wire = (points, color, width) => {
      routes.strokeStyle = color;
      routes.lineWidth = width;
      routes.beginPath();
      for (const [x,y] of points) routes.lineTo(x,y);
      routes.stroke();
    };
    const terminal = (x, y, radius, color) => {
      routes.beginPath(); routes.arc(x, y, radius, 0, PI * 2);
      routes.fillStyle = color; routes.fill();
    };
    for (let y = -2; y < 16; y++) {
      for (let x = -1; x < 24; x++) {
        const u = x * 18 + 4, v = y * 18 + 8;
        const end = rand() < .5 ? [u + 18, v] : [u, v + 18];
        wire([[u,v],end], '#946d12', 1.65);
        if (rand() < .16) terminal(u, v, 3, '#553e09');
      }
    }
    const route = [[-6,188],[58,188],[58,152],[94,152],[94,170],[148,170],[148,98],
      [184,98],[184,134],[238,134],[238,80],[292,80],[292,44],[346,44],[346,98],[426,98]];
    wire(route, '#fff0b3', 11);
    wire(route, '#dc3b15', 5);
    for (const i of [2,6,9,12]) {
      const [x,y] = route[i];
      terminal(x,y,8.5,'#fff0b3'); terminal(x,y,6.5,'#2c210a'); terminal(x,y,2.6,'#fff0b3');
    }

    // An isolated excursion across otherwise correlated log streams.
    const pulse = scene(doc.getElementById('pulse'), 420, 250);
    pulse.fillStyle = '#211832'; pulse.fillRect(0, 0, 420, 250);
    for (let x = 0; x < 420; x += 14) {
      for (let y = 0; y < 250; y += 14) {
        pulse.fillStyle = '#665674'; pulse.fillRect(x, y, 1, 1);
      }
    }
    const signal = (x, n) => {
      const t = x - 239 - n * 1.35;
      return 122 + n * 7.8 + 7 * sin(x / 21 + n / 8) + 3 * sin(x / 8 - n / 4)
        - (n === 0 ? 91 : 34) * Math.exp(-t * t / 390) * cos(t / 4.8)
        + 23 * Math.exp(-((x - 100 - n * 2) ** 2) / 750) * sin(x / 6 + n / 7);
    };
    function line(n, color, width) {
      pulse.strokeStyle = color; pulse.lineWidth = width;
      pulse.beginPath();
      for (let x = -2; x <= 422; x++) pulse.lineTo(x, signal(x, n));
      pulse.stroke();
    }
    for (let i = -20; i <= 20; i++) if (i !== 0) line(i, '#b495df', 1.15);
    line(0, '#211832', 6); line(0, '#ff795e', 2.8);
    pulse.beginPath(); pulse.arc(239, signal(239,0), 5, 0, 2 * PI);
    pulse.fillStyle = '#ff795e'; pulse.fill(); pulse.strokeStyle = '#211832'; pulse.lineWidth = 2; pulse.stroke();

    // The same target with and without the distortion in the incident trace.
    const incident = scene(doc.getElementById('incident'), 420, 250);
    for (const side of [-1, 1]) {
      incident.save();
      incident.fillStyle = side < 0 ? '#ff6855' : '#ffe8da';
      incident.beginPath();
      incident.rect(side < 0 ? 0 : 210, 0, 210, 250);
      incident.fill();
      incident.clip();
      incident.lineWidth = 6;
      incident.strokeStyle = side < 0 ? '#451529' : '#ef473b';
      for (let r = 19; r < 300; r += 13) {
        incident.beginPath();
        for (let i = 0; i <= 250; i++) {
          const a = PI * (i / 250 - .5);
          const shift = side < 0
            ? (13 * sin(5 * a + .017 * r) + 6 * sin(9 * a - .019 * r)) * cos(a) * Math.min(1, r / 90)
            : 0;
          incident.lineTo(210 + side * (r + shift) * cos(a), 125 + (r + shift) * sin(a));
        }
        incident.stroke();
      }
      incident.restore();
    }
    incident.fillStyle = '#3c1426';
    incident.fillRect(209,0,2,250);
    incident.beginPath(); incident.arc(210, 125, 11, 0, 2 * PI); incident.fill();
    incident.fillStyle = '#fff4df';
    incident.beginPath(); incident.arc(210, 125, 4, 0, 2 * PI); incident.fill();

    // A cascade of parallel requests. Each duration resolves into three phases.
    const fall = scene(doc.getElementById('waterfall'), 420, 250);
    fall.fillStyle = '#111525'; fall.fillRect(0,0,420,250);
    for (let x = 8; x < 420; x += 24) {
      fall.fillStyle = '#2d334a'; fall.fillRect(x,0,1,250);
      fall.fillStyle = '#727a92'; fall.fillRect(x,0,1,6); fall.fillRect(x,244,1,6);
    }
    for (let i = 0; i < 20; i++) {
      const x = 7 + 47 * Math.floor(i / 3) + (i % 3) * 5;
      const y = 9 + i * 12;
      const hue = 170 + i * 11;
      const w = 24 + rand() * 102;
      fall.fillStyle = '#2a3346'; fall.fillRect(0, y + 3, x, 1);
      for (const offset of [-236, 236, 0]) {
        fall.globalAlpha = offset ? .24 : 1;
        const start = x + offset;
        const wait = 9 + rand() * 27;
        fall.fillStyle = 'hsl(' + hue + ', 92%, 78%)'; fall.fillRect(start, y, 5, 7);
        fall.fillStyle = 'hsl(' + hue + ', 78%, 48%)'; fall.fillRect(start + 7, y, wait, 7);
        fall.fillStyle = 'hsl(' + hue + ', 95%, 67%)'; fall.fillRect(start + wait + 9, y, w, 7);
      }
    }
    fall.fillStyle = '#ffed82'; fall.fillRect(246,0,1.5,250);
    fall.beginPath(); fall.arc(247, 132.5, 6, 0, 2 * PI); fall.fill();
    fall.strokeStyle = '#111525'; fall.lineWidth = 2; fall.stroke();

    // Overlapping voices alternate in front of one another at the two crossings.
    const voices = scene(doc.getElementById('dialogue'), 420, 250);
    voices.fillStyle = '#e0f6ef'; voices.fillRect(0,0,420,250);
    function voice(side) {
      voices.lineWidth = 1.65;
      for (let i = 0; i < 24; i++) {
        const f = i / 23;
        voices.beginPath();
        for (let j = 0; j <= 220; j++) {
          const a = j * 2 * PI / 220;
          const x = 210 + side * (71 + (101 + 25 * f) * cos(a) + 23 * sin(a));
          const y = 124 + (98 - 64 * f) * sin(a) - 18 * cos(a + f * PI) - .145 * (x - 210);
          voices.lineTo(x,y);
        }
        voices.strokeStyle = side < 0
          ? 'hsl(' + (224 + 54 * f) + ', 85%, 50%)'
          : 'hsl(' + (194 - 39 * f) + ', 100%, 31%)';
        voices.stroke();
      }
    }
    voice(-1); voice(1);
    voices.save(); voices.beginPath(); voices.rect(135, 0, 150, 125); voices.clip();
    voice(-1); voices.restore();
  }

  w.Signals = { draw, forms, covers };
})(window);
