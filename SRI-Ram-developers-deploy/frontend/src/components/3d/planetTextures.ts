import * as THREE from 'three';

/**
 * Deterministic 2D hash + tileable value noise engine for planetary surface relief and gas bands.
 */
const hash2D = (ix: number, iy: number, periodX: number, seed: number): number => {
  const wx = ((ix % periodX) + periodX) % periodX;
  const n = Math.sin(wx * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
};

const smoothValueNoise2D = (x: number, y: number, periodX: number, seed: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, periodX, seed);
  const b = hash2D(ix + 1, iy, periodX, seed);
  const c = hash2D(ix, iy + 1, periodX, seed);
  const d = hash2D(ix + 1, iy + 1, periodX, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};

const fbmTileable = (u: number, v: number, baseFreq: number, octaves: number, seed: number): number => {
  let value = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothValueNoise2D(u * freq * 2, v * freq, freq * 2, seed + i * 19);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return value / norm;
};

const lerpColor = (c1: [number, number, number], c2: [number, number, number], t: number): [number, number, number] => {
  const cl = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * cl),
    Math.round(c1[1] + (c2[1] - c1[1]) * cl),
    Math.round(c1[2] + (c2[2] - c1[2]) * cl),
  ];
};

const qualitySize = (size: number, scale: number) => Math.max(48, Math.round(size * scale));

const buildNoiseTexturePair = (
  w: number,
  h: number,
  colorSampler: (u: number, v: number, n1: number, n2: number) => { rgb: [number, number, number]; bump: number },
  seed: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(w, h);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbmTileable(u, v, 5, 3, seed);
      const n2 = fbmTileable(u + n1 * 0.08, v + n1 * 0.04, 9, 2, seed + 137);
      const { rgb, bump } = colorSampler(u, v, n1, n2);
      const idx = (y * w + x) * 4;

      cImg.data[idx] = rgb[0];
      cImg.data[idx + 1] = rgb[1];
      cImg.data[idx + 2] = rgb[2];
      cImg.data[idx + 3] = 255;

      const bVal = Math.max(0, Math.min(255, Math.round(bump * 255)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { map, bumpMap };
};

export const createSunSurfaceTexture = (quality = 1): THREE.CanvasTexture => {
  const { map } = buildNoiseTexturePair(
    qualitySize(192, quality),
    qualitySize(96, quality),
    (u, _v, n1, n2) => {
      const cell = Math.pow(Math.sin(n2 * Math.PI) * 0.5 + 0.5, 1.4);
      const spot = Math.max(0, (0.36 - n1) * 3.0);
      let rgb = lerpColor([255, 118, 12], [255, 224, 92], cell * 0.75 + n1 * 0.35);
      if (cell > 0.78) {
        rgb = lerpColor(rgb, [255, 250, 210], (cell - 0.78) * 3.5);
      }
      if (spot > 0.1) {
        rgb = lerpColor(rgb, [160, 28, 8], Math.min(0.85, spot));
      }
      return { rgb, bump: 0.5 };
    },
    11
  );
  return map;
};

export const createMoonTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(192, quality),
    qualitySize(96, quality),
    (u, v, n1, n2) => {
      // Lunar Maria basalt basins + bright silicate highlands + fine craters
      const basin = n1 < 0.44 ? (0.44 - n1) * 2.1 : 0;
      const craters = Math.pow(Math.abs(Math.sin(n2 * 18) * Math.cos(u * 40 + v * 25)), 6) * 0.25;
      let base = lerpColor([92, 95, 102], [202, 200, 194], Math.min(1, n1 * 1.15));
      base = lerpColor(base, [64, 68, 76], Math.min(0.85, basin));
      base = lerpColor(base, [230, 228, 222], craters);
      return { rgb: base, bump: Math.max(0.1, n2 * 0.7 - basin * 0.35 + craters * 0.5) };
    },
    29
  );
};

export const createMercuryTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(160, quality),
    qualitySize(80, quality),
    (_u, _v, n1, n2) => {
      const craterField = Math.pow(1 - Math.abs(n2 - 0.5) * 2, 3);
      let rgb = lerpColor([108, 98, 92], [186, 173, 158], n1);
      rgb = lerpColor(rgb, [215, 204, 190], craterField * 0.45);
      return { rgb, bump: n1 * 0.55 + craterField * 0.45 };
    },
    41
  );
};

export const createVenusTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(160, quality),
    qualitySize(80, quality),
    (_u, v, n1, n2) => {
      const band = Math.sin(v * Math.PI * 10 + n1 * 5.2) * 0.5 + 0.5;
      const rgb = lerpColor([212, 145, 76], [255, 232, 168], band * 0.6 + n2 * 0.4);
      return { rgb, bump: 0.45 + band * 0.2 };
    },
    53
  );
};

export const createMarsTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(192, quality),
    qualitySize(96, quality),
    (_u, v, n1, n2) => {
      const polar = Math.abs(v - 0.5) * 2;
      const iceThresh = 0.88 - n2 * 0.08;
      if (polar > iceThresh) {
        return { rgb: [248, 245, 242], bump: 0.85 };
      }
      const basalt = n1 < 0.38 ? (0.38 - n1) * 2.5 : 0;
      let rgb = lerpColor([184, 72, 42], [234, 128, 76], n2);
      rgb = lerpColor(rgb, [76, 36, 32], Math.min(0.85, basalt));
      return { rgb, bump: n1 * 0.6 + n2 * 0.4 };
    },
    67
  );
};

export const createJupiterTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(256, quality),
    qualitySize(128, quality),
    (u, v, n1, n2) => {
      const bandWave = Math.sin(v * Math.PI * 16 + n1 * 3.4) * 0.5 + 0.5;
      let rgb = lerpColor([154, 88, 48], [244, 224, 192], bandWave);
      rgb = lerpColor(rgb, [206, 138, 86], n2 * 0.48);

      // Great Red Spot at u=0.65, v=0.66
      const dx = (u - 0.65) * 1.0;
      const dy = (v - 0.66) * 1.9;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.085) {
        const ring = Math.sin(d * 80 + n2 * 4) * 0.5 + 0.5;
        const spotCol = lerpColor([178, 46, 30], [236, 108, 66], ring);
        rgb = lerpColor(rgb, spotCol, Math.max(0, (0.085 - d) / 0.04));
      }
      return { rgb, bump: 0.4 + bandWave * 0.25 };
    },
    83
  );
};

export const createSaturnTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(192, quality),
    qualitySize(96, quality),
    (_u, v, n1, n2) => {
      const band = Math.sin(v * Math.PI * 14 + n1 * 2.2) * 0.5 + 0.5;
      const rgb = lerpColor([196, 152, 92], [248, 228, 178], band * 0.72 + n2 * 0.28);
      return { rgb, bump: 0.45 + band * 0.15 };
    },
    97
  );
};

export const createSaturnRingTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0.0, 'rgba(218, 188, 132, 0.0)');
  grad.addColorStop(0.14, 'rgba(212, 182, 128, 0.78)');
  grad.addColorStop(0.28, 'rgba(244, 224, 178, 0.94)');
  grad.addColorStop(0.45, 'rgba(196, 158, 104, 0.95)');
  grad.addColorStop(0.56, 'rgba(252, 238, 200, 0.96)');
  grad.addColorStop(0.59, 'rgba(30, 24, 20, 0.12)'); // Cassini Division
  grad.addColorStop(0.64, 'rgba(232, 202, 152, 0.88)');
  grad.addColorStop(0.84, 'rgba(202, 162, 114, 0.65)');
  grad.addColorStop(1.0, 'rgba(196, 158, 104, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

export const createUranusTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(160, quality),
    qualitySize(80, quality),
    (_u, v, n1, _n2) => {
      const band = Math.sin(v * Math.PI * 6 + n1 * 1.5) * 0.5 + 0.5;
      const rgb = lerpColor([112, 208, 212], [176, 238, 236], band * 0.65 + n1 * 0.35);
      return { rgb, bump: 0.48 };
    },
    109
  );
};

export const createNeptuneTextures = (quality = 1): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } => {
  return buildNoiseTexturePair(
    qualitySize(160, quality),
    qualitySize(80, quality),
    (u, v, n1, n2) => {
      const band = Math.sin(v * Math.PI * 10 + n1 * 2.8) * 0.5 + 0.5;
      let rgb = lerpColor([26, 62, 168], [64, 128, 238], band * 0.7 + n2 * 0.3);
      // High-altitude white methane cirrus wisps
      if (n2 > 0.73 && Math.abs(v - 0.5) < 0.32) {
        rgb = lerpColor(rgb, [235, 246, 255], (n2 - 0.73) * 3.0);
      }
      // Great Dark Spot
      const d = Math.hypot((u - 0.44) * 1.1, (v - 0.42) * 1.9);
      if (d < 0.07) {
        rgb = lerpColor(rgb, [14, 28, 86], 0.75);
      }
      return { rgb, bump: 0.5 + n2 * 0.2 };
    },
    131
  );
};

/**
 * Rayleigh Blue Atmospheric Scattering Fresnel Glow ShaderMaterial (limb rim glow + day-side scatter).
 */
export const createEarthAtmosphereMaterial = (sunPos: THREE.Vector3): THREE.ShaderMaterial => {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPosition: { value: sunPos.clone() },
      uDayColor: { value: new THREE.Color('#38bdf8') },
      uTwilightColor: { value: new THREE.Color('#fb923c') },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vPosWorld = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunPosition;
      uniform vec3 uDayColor;
      uniform vec3 uTwilightColor;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vPosWorld);
        vec3 sunDir = normalize(uSunPosition - vPosWorld);
        float rim = clamp(1.0 - max(dot(viewDir, -vNormalWorld), 0.0), 0.0, 1.0);
        float sunDot = dot(-vNormalWorld, sunDir);
        float dayFactor = smoothstep(-0.35, 0.55, sunDot);
        float twilightBand = exp(-pow(sunDot * 3.8, 2.0)) * 0.55;
        vec3 col = mix(uDayColor, uTwilightColor, twilightBand);
        float alpha = pow(rim, 2.8) * (0.18 + 0.95 * dayFactor);
        gl_FragColor = vec4(col, alpha * 0.9);
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
};

/**
 * Night-Side Golden City Lights + Warm Sunset Terminator Rim ShaderMaterial on Earth.
 */
export const createEarthNightLightsMaterial = (
  nightMap: THREE.Texture,
  sunPos: THREE.Vector3
): THREE.ShaderMaterial => {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNightMap: { value: nightMap },
      uSunPosition: { value: sunPos.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vPosWorld = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uNightMap;
      uniform vec3 uSunPosition;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vec3 sunDir = normalize(uSunPosition - vPosWorld);
        float sunDot = dot(normalize(vNormalWorld), sunDir);
        float nightMask = smoothstep(0.14, -0.22, sunDot);
        vec3 lights = texture2D(uNightMap, vUv).rgb * nightMask * 1.45;
        // Subtle warm sunset glow along day-night terminator
        float terminator = exp(-pow(sunDot * 10.0, 2.0)) * 0.16;
        vec3 warmRim = vec3(1.0, 0.45, 0.14) * terminator;
        gl_FragColor = vec4(lights + warmRim, 1.0);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
};
