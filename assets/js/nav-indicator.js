/* Dynamic Liquid Glass navigation for the shared site header.
   Supported Chromium builds get live backdrop refraction from the simulated surface normals.
   Other engines retain the translucent material, adaptive lighting and rim. */
(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const pill = nav.querySelector(".nav__pill");
  const glass = nav.querySelector(".nav__glass");
  const tabs = Array.from(nav.querySelectorAll("[data-nav-tab]"));
  if (!pill || !glass || !tabs.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const hasChromiumBackdropRefraction = () => {
    const brands = navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)
      ? navigator.userAgentData.brands.map(item => item.brand)
      : [];
    const chromiumBrand = brands.some(name => /Chromium|Google Chrome|Microsoft Edge|Opera/i.test(name));
    const ua = navigator.userAgent || "";
    const chromiumUA = /(?:Chrome|Chromium|Edg|OPR)\//.test(ua) && !/(?:CriOS|FxiOS|EdgiOS)\//.test(ua);
    return Boolean((chromiumBrand || chromiumUA) &&
      window.CSS &&
      CSS.supports("backdrop-filter", 'url("#cj-liquid-glass-nav-filter") blur(1px)'));
  };

  let filterImage = null;
  let filterSvg = null;
  let refractionFilter = null;

  const installRefractionFilter = () => {
    const svgNS = "http://www.w3.org/2000/svg";
    filterSvg = document.createElementNS(svgNS, "svg");
    filterSvg.setAttribute("aria-hidden", "true");
    filterSvg.setAttribute("width", "1");
    filterSvg.setAttribute("height", "1");
    filterSvg.setAttribute("focusable", "false");
    filterSvg.style.cssText = "position:fixed;left:-2px;top:-2px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";

    const defs = document.createElementNS(svgNS, "defs");
    refractionFilter = document.createElementNS(svgNS, "filter");
    refractionFilter.setAttribute("id", "cj-liquid-glass-nav-filter");
    refractionFilter.setAttribute("filterUnits", "userSpaceOnUse");
    refractionFilter.setAttribute("primitiveUnits", "userSpaceOnUse");
    refractionFilter.setAttribute("color-interpolation-filters", "sRGB");

    filterImage = document.createElementNS(svgNS, "feImage");
    filterImage.setAttribute("x", "0");
    filterImage.setAttribute("y", "0");
    filterImage.setAttribute("width", "1");
    filterImage.setAttribute("height", "1");
    filterImage.setAttribute("preserveAspectRatio", "none");
    filterImage.setAttribute("result", "cj-refraction-map");

    const displacement = document.createElementNS(svgNS, "feDisplacementMap");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("in2", "cj-refraction-map");
    displacement.setAttribute("scale", "18");
    displacement.setAttribute("xChannelSelector", "R");
    displacement.setAttribute("yChannelSelector", "G");
    displacement.setAttribute("result", "cj-refracted-backdrop");

    refractionFilter.append(filterImage, displacement);
    defs.appendChild(refractionFilter);
    filterSvg.appendChild(defs);
    document.body.appendChild(filterSvg);
  };

  const bakeRefractionMap = () => {
    if (!filterImage) return;

    const rect = nav.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const filterBleedX = rect.width * .12;
    const filterBleedY = rect.height * .35;
    refractionFilter.setAttribute("x", (-filterBleedX).toFixed(2));
    refractionFilter.setAttribute("y", (-filterBleedY).toFixed(2));
    refractionFilter.setAttribute("width", (rect.width + filterBleedX * 2).toFixed(2));
    refractionFilter.setAttribute("height", (rect.height + filterBleedY * 2).toFixed(2));
    filterImage.setAttribute("x", "0");
    filterImage.setAttribute("y", "0");
    filterImage.setAttribute("width", rect.width.toFixed(2));
    filterImage.setAttribute("height", rect.height.toFixed(2));

    const mapWidth = Math.round(clamp(rect.width * 1.2, 256, 512));
    const mapHeight = Math.round(clamp(mapWidth * rect.height / rect.width, 64, 160));
    const canvas = document.createElement("canvas");
    canvas.width = mapWidth;
    canvas.height = mapHeight;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return;

    const pixels = context.createImageData(mapWidth, mapHeight);
    const halfWidth = rect.width / 2;
    const halfHeight = rect.height / 2;
    const radius = Math.max(1, halfHeight - .8);
    const halfStraight = Math.max(0, halfWidth - radius);
    const edgeDepth = clamp(rect.height * .19, 6, 13);

    for (let py = 0; py < mapHeight; py++) {
      const y = ((py + .5) / mapHeight - .5) * rect.height;
      for (let px = 0; px < mapWidth; px++) {
        const x = ((px + .5) / mapWidth - .5) * rect.width;
        const closestX = clamp(x, -halfStraight, halfStraight);
        const dx = x - closestX;
        const dy = y;
        const distance = Math.hypot(dx, dy);
        const depth = radius - distance;
        const offset = (py * mapWidth + px) * 4;

        let red = 128;
        let green = 128;
        if (depth > 0 && distance > .001) {
          const intensity = 1 - smoothstep(0, edgeDepth, depth);
          const inwardX = -dx / distance;
          const inwardY = -dy / distance;
          const strength = 112 * intensity;
          red = Math.round(clamp(128 + inwardX * strength, 0, 255));
          green = Math.round(clamp(128 + inwardY * strength, 0, 255));
        }

        pixels.data[offset] = red;
        pixels.data[offset + 1] = green;
        pixels.data[offset + 2] = 128;
        pixels.data[offset + 3] = 255;
      }
    }

    context.putImageData(pixels, 0, 0);
    const dataUrl = canvas.toDataURL("image/png");
    filterImage.setAttribute("href", dataUrl);
    filterImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", dataUrl);
  };

  const refractionAvailable = hasChromiumBackdropRefraction();
  if (refractionAvailable) {
    installRefractionFilter();
    glass.style.setProperty(
      "backdrop-filter",
      'url("#cj-liquid-glass-nav-filter") blur(1.15px) saturate(1.42)'
    );
    glass.style.setProperty(
      "-webkit-backdrop-filter",
      'url("#cj-liquid-glass-nav-filter") blur(1.15px) saturate(1.42)'
    );
  }
  nav.dataset.liquidGlass = refractionAvailable ? "refraction" : "frosted";

  let hoverTab = null;
  let focusTab = null;
  let target = null;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let accumulator = 0;
  let initialized = false;
  let particles = [];
  let restDensity = 1;
  let targetWidth = 1;
  let canvas = null;
  let context = null;
  let fieldCanvas = null;
  let fieldContext = null;
  let blurCanvas = null;
  let blurContext = null;
  let refractionCanvas = null;
  let refractionContext = null;
  let refractionFrame = 0;
  let renderWidth = 0;
  let renderHeight = 0;
  let renderScale = 1;

  // 2D weakly-compressible SPH solver.
  // Particle forces follow the Navier-Stokes momentum equation:
  // pressure, viscous stress and a free-surface surface-tension term.
  // Fixed substeps keep the integration stable across display refresh rates.
  const particleSpacing = 4.8;
  const smoothingLength = 10.4;
  const smoothingLength2 = smoothingLength * smoothingLength;
  const particleMass = particleSpacing * particleSpacing;
  const poly6Coefficient = 4 / (Math.PI * Math.pow(smoothingLength, 8));
  const gradientCoefficient = -24 / (Math.PI * Math.pow(smoothingLength, 8));
  const laplacianCoefficient = 48 / (Math.PI * Math.pow(smoothingLength, 8));
  const viscosityCoefficient = 40 / (Math.PI * Math.pow(smoothingLength, 5));
  const bulkModulus = 2200;
  const equationOfStateGamma = 7;
  const dynamicViscosity = 34;
  const surfaceTension = 50;
  const airDrag = .16;
  const fixedStep = 1 / 240;
  const maxSubsteps = 8;
  const maxParticleSpeed = 1100;

  const activeTab = () =>
    focusTab ||
    hoverTab ||
    tabs.find(tab => tab.hasAttribute("aria-current")) ||
    tabs[0];

  const stopFluid = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrameTime = 0;
    accumulator = 0;
  };

  const createCanvas = () => {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    pill.appendChild(canvas);
    context = canvas.getContext("2d", { alpha: true, desynchronized: true });
    fieldCanvas = document.createElement("canvas");
    fieldContext = fieldCanvas.getContext("2d", { alpha: true });
    blurCanvas = document.createElement("canvas");
    blurContext = blurCanvas.getContext("2d", { alpha: true, willReadFrequently: true });
    if (filterImage) {
      refractionCanvas = document.createElement("canvas");
      refractionContext = refractionCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
    }
    pill.style.cssText += ";top:0;left:0;width:100%;height:100%;border:0;border-radius:0;background:none;box-shadow:none;opacity:1;transform:none;overflow:visible";
    pill.setAttribute("data-ready", "");
    resizeRenderer();
  };

  const resizeRenderer = () => {
    if (!canvas || !context) return;
    const rect = nav.getBoundingClientRect();
    renderScale = Math.min(window.devicePixelRatio || 1, 1.5);
    renderWidth = Math.max(1, Math.round(rect.width * renderScale));
    renderHeight = Math.max(1, Math.round(rect.height * renderScale));
    canvas.width = renderWidth;
    canvas.height = renderHeight;
    fieldCanvas.width = renderWidth;
    fieldCanvas.height = renderHeight;
    blurCanvas.width = renderWidth;
    blurCanvas.height = renderHeight;
    if (refractionCanvas) {
      refractionCanvas.width = renderWidth;
      refractionCanvas.height = renderHeight;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
  };

  const buildGrid = () => {
    const grid = new Map();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const gx = Math.floor(p.x / smoothingLength);
      const gy = Math.floor(p.y / smoothingLength);
      const key = gx + ":" + gy;
      let bucket = grid.get(key);
      if (!bucket) grid.set(key, bucket = []);
      bucket.push(i);
    }
    return grid;
  };

  const visitNeighbours = (grid, particle, callback) => {
    const gx = Math.floor(particle.x / smoothingLength);
    const gy = Math.floor(particle.y / smoothingLength);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = grid.get((gx + ox) + ":" + (gy + oy));
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) callback(bucket[k]);
      }
    }
  };

  const kernel = r2 => {
    const q = smoothingLength2 - r2;
    return q > 0 ? poly6Coefficient * q * q * q : 0;
  };

  const calculateDensity = (grid, calibrate = false) => {
    let maximumDensity = 0;
    for (let i = 0; i < particles.length; i++) {
      const pi = particles[i];
      let density = 0;
      visitNeighbours(grid, pi, j => {
        const pj = particles[j];
        const dx = pi.x - pj.x;
        const dy = pi.y - pj.y;
        const r2 = dx * dx + dy * dy;
        if (r2 < smoothingLength2) density += particleMass * kernel(r2);
      });
      pi.density = Math.max(density, 1e-6);
      maximumDensity = Math.max(maximumDensity, pi.density);
    }
    if (calibrate || !initialized) restDensity = Math.max(maximumDensity, 1e-6);
  };

  const calculateForces = (grid, actuatorX, actuatorY) => {
    const count = particles.length;
    let centerX = 0;
    let centerY = 0;
    let meanVx = 0;
    let meanVy = 0;

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      centerX += p.x;
      centerY += p.y;
      meanVx += p.vx;
      meanVy += p.vy;
    }
    centerX /= count;
    centerY /= count;
    meanVx /= count;
    meanVy /= count;

    // A damped external actuator moves the fluid's centre of mass.
    // It does not prescribe the surface shape or individual particle paths.
    let desiredVx = clamp((actuatorX - centerX) * 3.8, -720, 720);
    let desiredVy = clamp((actuatorY - centerY) * 3.8, -420, 420);
    let driveX = clamp((desiredVx - meanVx) * 13, -9000, 9000);
    let driveY = clamp((desiredVy - meanVy) * 13, -6000, 6000);

    // Pressure must be evaluated for every particle before any pair force
    // reads a neighbour's pressure. This avoids order dependent forces.
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const ratio = Math.min(1.65, p.density / restDensity);
      p.pressure = ratio > 1
        ? bulkModulus * (Math.pow(ratio, equationOfStateGamma) - 1)
        : 0;
    }

    for (let i = 0; i < count; i++) {
      const pi = particles[i];
      const rhoI = pi.density;
      let ax = driveX;
      let ay = driveY;
      let gradX = 0;
      let gradY = 0;
      let lapColor = 0;

      visitNeighbours(grid, pi, j => {
        if (j === i) return;
        const pj = particles[j];
        const dx = pi.x - pj.x;
        const dy = pi.y - pj.y;
        const r2 = dx * dx + dy * dy;
        if (r2 >= smoothingLength2 || r2 < 1e-8) return;

        const r = Math.sqrt(r2);
        const q = smoothingLength2 - r2;
        const gradScale = gradientCoefficient * q * q;
        const gradXij = gradScale * dx;
        const gradYij = gradScale * dy;
        const rhoJ = Math.max(pj.density, 1e-6);
        const pressureScale = -particleMass *
          (pi.pressure + pj.pressure) /
          (2 * rhoI * rhoJ);

        ax += pressureScale * gradXij;
        ay += pressureScale * gradYij;

        const viscLap = viscosityCoefficient * (smoothingLength - r);
        const viscScale = dynamicViscosity * particleMass * viscLap / rhoJ;
        ax += viscScale * (pj.vx - pi.vx);
        ay += viscScale * (pj.vy - pi.vy);

        const colorMass = particleMass / rhoJ;
        gradX += colorMass * gradXij;
        gradY += colorMass * gradYij;
        const lapKernel = laplacianCoefficient * q * (3 * r2 - smoothingLength2);
        lapColor += colorMass * lapKernel;
      });

      const gradMagnitude = Math.hypot(gradX, gradY);
      if (gradMagnitude > .0008) {
        // Curvature of the smoothed particle colour field:
        // kappa = -Laplacian(c) / |gradient(c)|.
        const curvature = -lapColor / gradMagnitude;
        const surfaceScale = surfaceTension * curvature / rhoI;
        ax += surfaceScale * gradX;
        ay += surfaceScale * gradY;
      }

      ax -= airDrag * pi.vx;
      ay -= airDrag * pi.vy;
      pi.ax = ax;
      pi.ay = ay;
    }
  };

  const integrateFluid = dt => {
    const grid = buildGrid();
    calculateDensity(grid);
    const navWidth = nav.clientWidth;
    const navHeight = nav.clientHeight;
    const centerX = target ? target.x + target.width * .5 : navWidth * .5;
    const centerY = navHeight * .5;
    calculateForces(grid, centerX, centerY);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxParticleSpeed) {
        const scale = maxParticleSpeed / speed;
        p.vx *= scale;
        p.vy *= scale;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Solid nav boundaries with low restitution and tangential friction.
      if (p.x < 2) { p.x = 2; p.vx = Math.abs(p.vx) * .22; p.vy *= .985; }
      if (p.x > navWidth - 2) { p.x = navWidth - 2; p.vx = -Math.abs(p.vx) * .22; p.vy *= .985; }
      if (p.y < 2) { p.y = 2; p.vy = Math.abs(p.vy) * .22; p.vx *= .985; }
      if (p.y > navHeight - 2) { p.y = navHeight - 2; p.vy = -Math.abs(p.vy) * .22; p.vx *= .985; }
    }
  };

  const seedFluid = destination => {
    particles = [];
    const height = nav.clientHeight;
    const radius = Math.max(9, height * .5 - 3);
    const halfWidth = Math.max(radius, destination.width * .5 - 2);
    const halfStraight = Math.max(0, halfWidth - radius);
    const centerX = destination.x + destination.width * .5;
    const centerY = height * .5;
    const spacing = particleSpacing;
    const startX = -halfWidth;
    const endX = halfWidth;
    const startY = -radius;
    const endY = radius;

    for (let row = 0, y = startY; y <= endY; row++, y += spacing) {
      const offset = row % 2 ? spacing * .5 : 0;
      for (let x = startX + offset; x <= endX; x += spacing) {
        const nearestX = clamp(x, -halfStraight, halfStraight);
        const dx = x - nearestX;
        if (dx * dx + y * y > radius * radius) continue;
        particles.push({
          x: centerX + x,
          y: centerY + y,
          vx: 0,
          vy: 0,
          ax: 0,
          ay: 0,
          density: 0,
          pressure: 0
        });
      }
    }

    if (particles.length < 18) {
      for (let row = -2; row <= 2; row++) {
        for (let col = -4; col <= 4; col++) {
          particles.push({
            x: centerX + col * spacing,
            y: centerY + row * spacing,
            vx: 0, vy: 0, ax: 0, ay: 0, density: 0, pressure: 0
          });
        }
      }
    }

    const grid = buildGrid();
    calculateDensity(grid, true);
    initialized = true;
    targetWidth = destination.width;
    accumulator = 0;
    lastFrameTime = 0;
    refractionFrame = 0;
    renderFluid();
  };

  const resizeFluidToTarget = destination => {
    if (!particles.length || targetWidth <= 0) {
      seedFluid(destination);
      return;
    }
    const ratio = clamp(destination.width / targetWidth, .78, 1.28);
    if (Math.abs(ratio - 1) > .015) {
      let cx = 0;
      let cy = 0;
      for (const p of particles) { cx += p.x; cy += p.y; }
      cx /= particles.length;
      cy /= particles.length;
      // A width change is an imposed boundary deformation. The inverse
      // vertical strain preserves the 2D particle area before fluid relaxation.
      for (const p of particles) {
        p.x = cx + (p.x - cx) * ratio;
        p.y = cy + (p.y - cy) / ratio;
        p.vx *= ratio;
        p.vy /= ratio;
      }
    }
    targetWidth = destination.width;
  };

  const renderFluid = () => {
    if (!context || !particles.length || !renderWidth || !renderHeight) return;
    const scale = renderScale;
    fieldContext.clearRect(0, 0, renderWidth, renderHeight);
    fieldContext.globalCompositeOperation = "lighter";
    fieldContext.fillStyle = "rgba(255,255,255,.16)";
    const blobRadius = smoothingLength * .57 * scale;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      fieldContext.beginPath();
      fieldContext.arc(p.x * scale, p.y * scale, blobRadius, 0, Math.PI * 2);
      fieldContext.fill();
    }

    blurContext.clearRect(0, 0, renderWidth, renderHeight);
    blurContext.filter = "blur(" + (2.4 * scale).toFixed(2) + "px)";
    blurContext.drawImage(fieldCanvas, 0, 0);
    blurContext.filter = "none";

    const field = blurContext.getImageData(0, 0, renderWidth, renderHeight);
    const source = field.data;
    const output = context.createImageData(renderWidth, renderHeight);
    const pixels = output.data;
    const displacement = refractionContext ? refractionContext.createImageData(renderWidth, renderHeight) : null;
    const displacementPixels = displacement ? displacement.data : null;
    if (displacementPixels) {
      for (let i = 0; i < displacementPixels.length; i += 4) {
        displacementPixels[i] = 128;
        displacementPixels[i + 1] = 128;
        displacementPixels[i + 2] = 128;
        displacementPixels[i + 3] = 255;
      }
    }
    const threshold = 62;
    const lightX = -.42;
    const lightY = -.91;

    for (let y = 1; y < renderHeight - 1; y++) {
      const row = y * renderWidth;
      for (let x = 1; x < renderWidth - 1; x++) {
        const index = (row + x) * 4;
        const alpha = source[index + 3];
        if (alpha <= threshold) {
          if (displacementPixels) {
            displacementPixels[index] = 128;
            displacementPixels[index + 1] = 128;
            displacementPixels[index + 2] = 128;
            displacementPixels[index + 3] = 255;
          }
          continue;
        }
        const t = clamp((alpha - threshold) / 62, 0, 1);
        const coverage = t * t * (3 - 2 * t);
        const nxRaw = source[index + 3 + 4] - source[index + 3 - 4];
        const nyRaw = source[index + renderWidth * 4 + 3] - source[index - renderWidth * 4 + 3];
        const normalLength = Math.hypot(nxRaw, nyRaw) || 1;
        const nx = -nxRaw / normalLength;
        const ny = -nyRaw / normalLength;
        const diffuse = Math.max(0, nx * lightX + ny * lightY);
        const specular = Math.pow(diffuse, 18) * .62;
        const fresnel = Math.pow(1 - Math.min(1, Math.abs(ny)), 2) * .42;
        if (displacementPixels) {
          const edgeStrength = coverage * 86;
          displacementPixels[index] = Math.round(clamp(128 + nx * edgeStrength, 0, 255));
          displacementPixels[index + 1] = Math.round(clamp(128 + ny * edgeStrength, 0, 255));
          displacementPixels[index + 2] = 128;
          displacementPixels[index + 3] = 255;
        }
        const vertical = y / renderHeight;
        const top = [150, 197, 255];
        const bottom = [14, 43, 111];
        const mid = [53, 112, 207];
        const blend = vertical < .52 ? smoothstep(0, .52, vertical) : smoothstep(.52, 1, vertical);
        const from = vertical < .52 ? top : mid;
        const to = vertical < .52 ? mid : bottom;
        for (let channel = 0; channel < 3; channel++) {
          const base = from[channel] + (to[channel] - from[channel]) * blend;
          const lit = base + specular * 255 + fresnel * 92;
          pixels[index + channel] = clamp(Math.round(lit), 0, 255);
        }
        pixels[index + 3] = Math.round(coverage * 210);
      }
    }
    context.clearRect(0, 0, renderWidth, renderHeight);
    context.putImageData(output, 0, 0);
    if (displacement && refractionContext && filterImage && (++refractionFrame % 2 === 1)) {
      refractionContext.putImageData(displacement, 0, 0);
      const displacementUrl = refractionCanvas.toDataURL("image/png");
      filterImage.setAttribute("href", displacementUrl);
      filterImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", displacementUrl);
    }

    // Fine inner caustic and a restrained top-edge glint.
    context.globalCompositeOperation = "source-atop";
    const sheen = context.createLinearGradient(0, 0, 0, renderHeight);
    sheen.addColorStop(0, "rgba(255,255,255,.28)");
    sheen.addColorStop(.22, "rgba(220,238,255,.08)");
    sheen.addColorStop(.62, "rgba(50,116,220,0)");
    sheen.addColorStop(1, "rgba(1,14,53,.16)");
    context.fillStyle = sheen;
    context.fillRect(0, 0, renderWidth, renderHeight);
    context.globalCompositeOperation = "source-over";
  };

  const fluidFrame = timestamp => {
    animationFrame = 0;
    if (!target || reducedMotion.matches || document.hidden) return;
    const elapsed = lastFrameTime
      ? clamp((timestamp - lastFrameTime) / 1000, 0, .05)
      : 1 / 60;
    lastFrameTime = timestamp;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= fixedStep && steps < maxSubsteps) {
      integrateFluid(fixedStep);
      accumulator -= fixedStep;
      steps++;
    }
    if (steps === maxSubsteps) accumulator = Math.min(accumulator, fixedStep);
    renderFluid();

    let cx = 0;
    let cy = 0;
    let meanSpeed = 0;
    for (const p of particles) {
      cx += p.x;
      cy += p.y;
      meanSpeed += Math.hypot(p.vx, p.vy);
    }
    cx /= particles.length;
    cy /= particles.length;
    meanSpeed /= particles.length;
    const destinationX = target.x + target.width * .5;
    const destinationY = nav.clientHeight * .5;

    if (Math.hypot(destinationX - cx, destinationY - cy) > .28 || meanSpeed > .8) {
      animationFrame = requestAnimationFrame(fluidFrame);
    } else {
      lastFrameTime = 0;
      accumulator = 0;
    }
  };

  const measure = (instant = false, focusedTab = null) => {
    const item = focusedTab || activeTab();
    if (!item) return;
    const navRect = nav.getBoundingClientRect();
    const tabRect = item.getBoundingClientRect();
    const nextTarget = {
      x: tabRect.left - navRect.left - nav.clientLeft,
      width: tabRect.width
    };
    const changedWidth = target && Math.abs(target.width - nextTarget.width) > .5;
    target = nextTarget;

    createCanvas();
    if (instant || !initialized || reducedMotion.matches) {
      stopFluid();
      seedFluid(target);
      return;
    }
    if (changedWidth) resizeFluidToTarget(target);
    if (!animationFrame) animationFrame = requestAnimationFrame(fluidFrame);
  };

  tabs.forEach(tab => {
    tab.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;
      focusTab = null;
      hoverTab = tab;
      measure();
    });

    tab.addEventListener("focus", () => {
      hoverTab = null;
      focusTab = tab;
      measure(false, tab);
    });
  });

  nav.addEventListener("pointerleave", () => {
    hoverTab = null;
    measure();
    nav.style.setProperty("--cj-light-x", "50%");
    nav.style.setProperty("--cj-light-y", "18%");
    nav.style.setProperty("--cj-light-strength", ".48");
    nav.style.setProperty("--cj-rim-angle", "135deg");
  });

  window.addEventListener("focus", event => {
    const focusedTab = tabs.find(tab => tab === event.target);
    if (!focusedTab) return;
    hoverTab = null;
    focusTab = focusedTab;
    measure(false, focusedTab);
  }, true);

  nav.addEventListener("focusout", event => {
    if (!nav.contains(event.relatedTarget)) {
      focusTab = null;
      measure();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopFluid();
      return;
    }
    measure(true);
  });

  let pointerFrame = 0;
  let pointerEvent = null;
  nav.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    pointerEvent = event;
    if (pointerFrame) return;

    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      if (!pointerEvent) return;
      const rect = nav.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = pointerEvent.clientX - rect.left;
      const py = pointerEvent.clientY - rect.top;
      nav.style.setProperty("--cj-light-x", (px / rect.width * 100).toFixed(1) + "%");
      nav.style.setProperty("--cj-light-y", (py / rect.height * 100).toFixed(1) + "%");
      nav.style.setProperty("--cj-light-strength", ".92");
      nav.style.setProperty(
        "--cj-rim-angle",
        (Math.atan2(py - rect.height / 2, px - rect.width / 2) * 180 / Math.PI + 90).toFixed(1) + "deg"
      );
      pointerEvent = null;
    });
  }, { passive: true });

  window.addEventListener("resize", () => {
    resizeRenderer();
    bakeRefractionMap();
    measure(true);
  }, { passive: true });

  window.addEventListener("pageshow", () => {
    resizeRenderer();
    bakeRefractionMap();
    measure(true);
  });

  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => {
      resizeRenderer();
      bakeRefractionMap();
      measure(true);
    });
    observer.observe(nav);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      bakeRefractionMap();
      measure(true);
    });
  }

  const onMotionPreferenceChange = () => measure(true);
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener("change", onMotionPreferenceChange);
  } else if (reducedMotion.addListener) {
    reducedMotion.addListener(onMotionPreferenceChange);
  }

  createCanvas();
  bakeRefractionMap();
  measure(true);
})();
