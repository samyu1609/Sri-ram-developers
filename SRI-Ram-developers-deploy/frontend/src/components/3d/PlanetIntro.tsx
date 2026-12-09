import React, { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Building2,
  Compass,
  EyeOff,
  Globe,
  MapPin,
  Phone,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { HERO_BG_IMAGE } from '@/data/homeContent';
import { BRAND_NAMES } from '@/components/common/BrandName';
import { CrestMark, LionMark } from '@/components/common/BrandLogos';
import {
  createEarthAtmosphereMaterial,
  createEarthNightLightsMaterial,
  createJupiterTextures,
  createMarsTextures,
  createMercuryTextures,
  createMoonTextures,
  createNeptuneTextures,
  createSaturnRingTexture,
  createSaturnTextures,
  createSunSurfaceTexture,
  createUranusTextures,
  createVenusTextures,
} from './planetTextures';
import { createAmbientScore, type AmbientScore, type AmbientLevel } from './solarAmbient';

interface PlanetIntroProps {
  onComplete: () => void;
  forcePlay?: boolean;
}

interface PlanetMeta {
  id: string;
  nameEn: string;
  nameTa: string;
  nameHi: string;
  size: number;
  distance: number;
  orbitSpeed: number;
  rotationSpeed: number;
  initialAngle: number;
  color: string;
  orbitColor: number;
  descEn: string;
  descTa: string;
  descHi: string;
  hasRings?: boolean;
  isUranusRing?: boolean;
  tiltDeg?: number;
}

const PLANET_META: PlanetMeta[] = [
  {
    id: 'mercury',
    nameEn: 'Mercury',
    nameTa: 'புதன்',
    nameHi: 'बुध',
    size: 2.5,
    distance: 40,
    orbitSpeed: 0.022,
    rotationSpeed: 0.012,
    initialAngle: 0.9,
    color: '#B8ABA0',
    orbitColor: 0x9ca3af,
    descEn: 'Cratered silicate crust • Closest rocky world to the Sun',
    descTa: 'சூரியனுக்கு மிக அருகில் உள்ள பாறை & விண்கல் பள்ளங்கள் நிறைந்த கோள்',
    descHi: 'सूर्य के सबसे निकट चट्टानी और क्रेटरों से भरा ग्रह',
  },
  {
    id: 'venus',
    nameEn: 'Venus',
    nameTa: 'வெள்ளி',
    nameHi: 'शुक्र',
    size: 4.3,
    distance: 56,
    orbitSpeed: 0.016,
    rotationSpeed: -0.008,
    initialAngle: 2.1,
    color: '#E6B978',
    orbitColor: 0xfbbf24,
    descEn: 'Golden super-rotating sulfuric cloud bands • Evening star',
    descTa: 'தங்க நிற அடர்ந்த மேக வளையங்களுடன் ஒளிரும் விடிவெள்ளி',
    descHi: 'सुनहरे घने बादलों की पट्टियों वाला चमकीला भोर का तारा',
    tiltDeg: 3,
  },
  {
    id: 'earth',
    nameEn: 'Earth',
    nameTa: 'பூமி',
    nameHi: 'पृथ्वी',
    size: 7.2,
    distance: 82,
    orbitSpeed: 0.0085,
    rotationSpeed: 0.0055,
    initialAngle: 0.65,
    color: '#38BDF8',
    orbitColor: 0x10b981,
    descEn: 'Living Blue Marble • Oceans, Continents, Clouds, City Lights & Perundurai',
    descTa: 'நீலக் கடல்கள், பசுமைக் கண்டங்கள், மேகங்கள், நகர விளக்குகள் & பெருந்துறை',
    descHi: 'नीले महासागर, हरे महाद्वीप, बादल, शहर की रोशनी और पेरुंदुरै',
    tiltDeg: 23.4,
  },
  {
    id: 'mars',
    nameEn: 'Mars',
    nameTa: 'செவ்வாய்',
    nameHi: 'मंगल',
    size: 3.7,
    distance: 108,
    orbitSpeed: 0.007,
    rotationSpeed: 0.014,
    initialAngle: 5.2,
    color: '#D96B43',
    orbitColor: 0xe05a47,
    descEn: 'Iron-oxide canyons, dark basalt plains & dry-ice polar caps',
    descTa: 'செந்நிற இரும்புப் பாறைகள், எரிமலைப் பள்ளங்கள் & பனி முகடுகள்',
    descHi: 'आयरन-ऑक्साइड की लाल घाटियाँ, गहरे बेसाल्ट मैदान और शुष्क बर्फ़ की ध्रुवीय टोपियाँ',
    tiltDeg: 25.2,
  },
  {
    id: 'jupiter',
    nameEn: 'Jupiter',
    nameTa: 'வியாழன்',
    nameHi: 'बृहस्पति',
    size: 13.0,
    distance: 148,
    orbitSpeed: 0.0045,
    rotationSpeed: 0.025,
    initialAngle: 1.55,
    color: '#D8A373',
    orbitColor: 0xd97706,
    descEn: 'Gas giant • Turbulent equatorial jet belts & Great Red Spot',
    descTa: 'வியாழன் பெருங்கோள் • சுழலும் புயல் பட்டைகள் & செம்புள்ளிக் கண்',
    descHi: 'गैस का विशाल ग्रह • तूफ़ानी भूमध्यरेखीय पट्टियाँ और महान लाल धब्बा',
    tiltDeg: 3.1,
  },
  {
    id: 'saturn',
    nameEn: 'Saturn',
    nameTa: 'சனி',
    nameHi: 'शनि',
    size: 10.6,
    distance: 194,
    orbitSpeed: 0.0034,
    rotationSpeed: 0.022,
    initialAngle: 2.65,
    color: '#D8BE88',
    orbitColor: 0xe8c76a,
    descEn: 'Crystalline water-ice rings with Cassini Division & amber bands',
    descTa: 'பனி வளையங்கள் & காசினி இடைவெளியுடன் மிளிரும் தங்கக் கோள்',
    descHi: 'कैसिनी विभाजन और सुनहरी पट्टियों वाले क्रिस्टलीय जल-बर्फ़ के छल्ले',
    hasRings: true,
    tiltDeg: 26.7,
  },
  {
    id: 'uranus',
    nameEn: 'Uranus',
    nameTa: 'யுரேனஸ்',
    nameHi: 'अरुण',
    size: 6.8,
    distance: 236,
    orbitSpeed: 0.0024,
    rotationSpeed: -0.015,
    initialAngle: 4.1,
    color: '#7DD3FC',
    orbitColor: 0x38bdf8,
    descEn: '98° tilted methane ice giant with delicate vertical icy ring',
    descTa: 'சாய்ந்த அச்சும் மென்மையான நீலப் பச்சை வளையமும் கொண்ட பனிக்கோள்',
    descHi: 'झुके अक्ष और नाज़ुक नीले-हरे छल्ले वाला बर्फ़ीला ग्रह',
    isUranusRing: true,
    tiltDeg: 97.8,
  },
  {
    id: 'neptune',
    nameEn: 'Neptune',
    nameTa: 'நெப்டியூன்',
    nameHi: 'वरुण',
    size: 6.5,
    distance: 272,
    orbitSpeed: 0.0018,
    rotationSpeed: 0.016,
    initialAngle: 5.9,
    color: '#456FE0',
    orbitColor: 0x2563eb,
    descEn: 'Deep sapphire world with high-altitude white methane cirrus streaks',
    descTa: 'ஆழ்நீலப் பெருங்கோள் & வேகமாக வீசும் மீத்தேன் புயல் மேகங்கள்',
    descHi: 'गहरा नीला विशाल ग्रह और तेज़ मीथेन तूफ़ानी बादल',
    tiltDeg: 28.3,
  },
];

/** Instant tiny fallback canvas texture so Earth is bright blue & green on frame 0 before JPEG decodes */
const createInstantEarthFallback = (): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#eef6ff');
  grad.addColorStop(0.12, '#0b3b75');
  grad.addColorStop(0.5, '#0c6ca8');
  grad.addColorStop(0.88, '#0b3b75');
  grad.addColorStop(1, '#eef6ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#2d6a4f';
  ctx.beginPath();
  ctx.ellipse(90, 29, 10, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(66, 30, 11, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(34, 28, 12, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

/** Split text into visible characters (keeps Tamil letter+vowel-sign clusters together). */
const splitGraphemes = (text: string): string[] => {
  const Seg = (Intl as unknown as {
    Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => {
      segment: (s: string) => Iterable<{ segment: string }>;
    };
  }).Segmenter;
  if (Seg) {
    return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(text), (x) => x.segment);
  }
  return Array.from(text);
};

const PHASE_TO_LEVEL: Record<'solar' | 'approach' | 'earth' | 'reveal', AmbientLevel> = {
  solar: 0,
  approach: 1,
  earth: 2,
  reveal: 3,
};

export const PlanetIntro: React.FC<PlanetIntroProps> = ({ onComplete, forcePlay = false }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { t, language, setLanguage } = useLanguage();
  const isTa = language === 'ta';
  const isHi = language === 'hi';
  const brandNames = BRAND_NAMES[language];
  const brandFont = isTa ? 'font-tamil-serif' : isHi ? 'font-hindi-serif' : 'font-serif';

  const [phaseLabel, setPhaseLabel] = useState<'solar' | 'approach' | 'earth' | 'reveal'>('solar');
  const phaseRef = useRef<'solar' | 'approach' | 'earth' | 'reveal'>('solar');
  const [brandVisible, setBrandVisible] = useState<boolean>(false);
  const brandVisibleRef = useRef(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [activePlanetId, setActivePlanetId] = useState<string | null>(null);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sriram_intro_muted') === '1';
    } catch {
      return false;
    }
  });
  const [audioRunning, setAudioRunning] = useState(false);
  const audioRef = useRef<AmbientScore | null>(null);
  const mutedRef = useRef(muted);

  const focusedPlanetRef = useRef<string | null>(null);
  const dragOffsetRef = useRef<{ yaw: number; pitch: number; zoom: number }>({
    yaw: 0,
    pitch: 0,
    zoom: 1,
  });

  const updatePhase = (next: 'solar' | 'approach' | 'earth' | 'reveal') => {
    if (phaseRef.current === next) return;
    phaseRef.current = next;
    setPhaseLabel(next);
  };

  const updateBrandVisible = (next: boolean) => {
    if (brandVisibleRef.current === next) return;
    brandVisibleRef.current = next;
    setBrandVisible(next);
  };

  const audioStartedRef = useRef(false);

  const handleFinish = () => {
    try { sessionStorage.setItem('sriram_solar_intro_viewed', 'true'); } catch { /* storage may be blocked */ }
    audioRef.current?.stop(1.4);
    onComplete();
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    audioRef.current?.setMuted(next);
    if (!next) {
      void audioRef.current?.start().then((started) => {
        if (started) audioStartedRef.current = true;
      });
    }
    try {
      localStorage.setItem('sriram_intro_muted', next ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
    setMuted(next);
  };

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem('sriram_solar_intro_viewed') === 'true'; } catch { /* storage may be blocked */ }
    if (seen && !forcePlay) {
      onComplete();
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      try { sessionStorage.setItem('sriram_solar_intro_viewed', 'true'); } catch { /* storage may be blocked */ }
      onComplete();
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    // Original ambient audio is created on the first deliberate user gesture only.
    const audio = createAmbientScore({ muted: mutedRef.current });
    audioRef.current = audio;
    const unlockEvents = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;
    let audioUnlocked = false;
    const unlockAudio = () => {
      if (!audio || audioUnlocked || audioStartedRef.current || mutedRef.current) return;
      void audio.start().then((started) => {
        if (!started || audioUnlocked) return;
        audioUnlocked = true;
        audioStartedRef.current = true;
        unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockAudio));
      });
    };
    if (audio) {
      audio.onStateChange(setAudioRunning);
      unlockEvents.forEach((ev) => window.addEventListener(ev, unlockAudio, { passive: true }));
    }

    let disposed = false;
    updateBrandVisible(false);
    setWebglFallback(false);
    updatePhase('solar');
    setActivePlanetId(null);
    focusedPlanetRef.current = null;
    dragOffsetRef.current = { yaw: 0, pitch: 0, zoom: 1 };

    const isMobile = window.innerWidth < 768;
    const sphereSeg = isMobile ? 36 : 56;
    const earthSeg = isMobile ? 48 : 72;

    const getFramingMultiplier = () => {
      if (!container) return 1;
      const aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      return Math.max(1.3, Math.min(5.4, 2.85 / Math.max(aspect, 0.5)));
    };

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      7000
    );
    const pMult0 = getFramingMultiplier();
    camera.position.set(0, 108 * pMult0, 285 * pMult0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? 'low-power' : 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      updatePhase('reveal');
      updateBrandVisible(true);
      unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockAudio));
      audio?.stop(0.2);
      if (audioRef.current === audio) audioRef.current = null;
      return () => {
        unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockAudio));
        if (audioRef.current === audio) audioRef.current = null;
        audio?.stop(0.2);
      };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // --- LIGHTING ---
    scene.add(new THREE.AmbientLight(0x283858, 0.65));
    scene.add(new THREE.HemisphereLight(0x9ec5ff, 0x0b1120, 0.35));

    const sunLight = new THREE.PointLight(0xfff5e0, 3.8, 0, 0);
    sunLight.position.set(0, 0, 0);
    scene.add(sunLight);

    const rimFill = new THREE.DirectionalLight(0x8bb8ff, 0.35);
    rimFill.position.set(-180, 70, 120);
    scene.add(rimFill);

    // --- RADIAL GLOW HELPER ---
    const createGlowTexture = (stops: Array<[number, string]>): THREE.CanvasTexture => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // --- 1. MILKY WAY STARFIELD (FAST SYNCHRONOUS BUILD) ---
    const starCount = isMobile ? 2800 : 4800;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starClasses: Array<[number, number, number]> = [
      [0.72, 0.85, 1.0],
      [0.95, 0.97, 1.0],
      [1.0, 0.96, 0.88],
      [1.0, 0.88, 0.66],
      [1.0, 0.78, 0.55],
    ];

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const isGalactic = i < starCount * 0.48;
      const radius = 900 + Math.random() * 1900;
      const theta = Math.random() * Math.PI * 2;
      const phi = isGalactic
        ? Math.PI / 2 + (Math.random() - 0.5) * 0.28 + (Math.random() - 0.5) * 0.14
        : Math.acos(Math.random() * 2 - 1);

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y0 = radius * Math.cos(phi);
      const z0 = radius * Math.sin(phi) * Math.sin(theta);

      const tilt = 0.42;
      starPositions[i3] = x;
      starPositions[i3 + 1] = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
      starPositions[i3 + 2] = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);

      const c = starClasses[Math.floor(Math.random() * starClasses.length)];
      const brightness = isGalactic ? 0.65 + Math.random() * 0.35 : 0.45 + Math.random() * 0.55;
      starColors[i3] = c[0] * brightness;
      starColors[i3 + 1] = c[1] * brightness;
      starColors[i3 + 2] = c[2] * brightness;
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        size: isMobile ? 2.6 : 2.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(starField);

    const dustGroup = new THREE.Group();
    scene.add(dustGroup);
    const galacticGlowColors = [
      [
        [0, 'rgba(56, 132, 220, 0.14)'],
        [0.45, 'rgba(30, 64, 155, 0.06)'],
        [1, 'rgba(0,0,0,0)'],
      ],
      [
        [0, 'rgba(218, 178, 118, 0.10)'],
        [0.45, 'rgba(135, 92, 62, 0.04)'],
        [1, 'rgba(0,0,0,0)'],
      ],
    ] as Array<Array<[number, string]>>;

    galacticGlowColors.forEach((stops, groupIdx) => {
      const tex = createGlowTexture(stops);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let j = 0; j < 14; j++) {
        const sprite = new THREE.Sprite(mat);
        const r = 850 + Math.random() * 650;
        const a = (j / 14) * Math.PI * 2 + groupIdx * 0.4;
        const y0 = (Math.random() - 0.5) * 160;
        const z0 = r * Math.sin(a);
        sprite.position.set(
          r * Math.cos(a),
          y0 * Math.cos(0.42) - z0 * Math.sin(0.42),
          y0 * Math.sin(0.42) + z0 * Math.cos(0.42)
        );
        const s = 290 + Math.random() * 220;
        sprite.scale.set(s, s, 1);
        dustGroup.add(sprite);
      }
    });

    // --- 2. RADIANT SUN ---
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);

    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc64d });
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(20, sphereSeg, sphereSeg), sunMat);
    sunGroup.add(sunMesh);

    const innerCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture([
          [0, 'rgba(255, 250, 224, 0.95)'],
          [0.32, 'rgba(255, 188, 66, 0.52)'],
          [0.65, 'rgba(255, 112, 24, 0.14)'],
          [1, 'rgba(0,0,0,0)'],
        ]),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerCorona.scale.set(66, 66, 1);
    sunGroup.add(innerCorona);

    const outerCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture([
          [0, 'rgba(255, 198, 92, 0.32)'],
          [0.45, 'rgba(255, 115, 36, 0.10)'],
          [1, 'rgba(0,0,0,0)'],
        ]),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerCorona.scale.set(138, 138, 1);
    sunGroup.add(outerCorona);

    // --- 3. ASTEROID BELT ---
    const asteroidCount = isMobile ? 160 : 280;
    const asteroidBelt = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9, metalness: 0.15 }),
      asteroidCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < asteroidCount; i++) {
      const ang = (i / asteroidCount) * Math.PI * 2 + Math.random() * 0.25;
      const dist = 121 + (Math.random() - 0.5) * 14;
      dummy.position.set(Math.cos(ang) * dist, (Math.random() - 0.5) * 3.8, Math.sin(ang) * dist);
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const sc = 0.45 + Math.random() * 1.15;
      dummy.scale.set(sc * 1.2, sc * 0.85, sc);
      dummy.updateMatrix();
      asteroidBelt.setMatrixAt(i, dummy.matrix);
    }
    scene.add(asteroidBelt);

    // --- 4. SOLAR SYSTEM NODES (IMMEDIATE GEOMETRY FRAME 0, THEN TEXTURES UPGRADE NON-BLOCKINGLY) ---
    interface PlanetNode {
      id: string;
      orbitGroup: THREE.Group;
      mesh: THREE.Mesh;
      tiltGroup: THREE.Group;
      meta: PlanetMeta;
      earthClouds?: THREE.Mesh;
      moonPivot?: THREE.Group;
      moonMesh?: THREE.Mesh;
      beaconRing?: THREE.Mesh;
    }

    const planetNodes: PlanetNode[] = [];
    let earthRefNode: PlanetNode | null = null;
    const sunWorldOrigin = new THREE.Vector3(0, 0, 0);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const texLoader = new THREE.TextureLoader();

    let earthMatRef: THREE.MeshStandardMaterial | null = null;
    let earthCloudMatRef: THREE.MeshStandardMaterial | null = null;
    let earthNightMatRef: THREE.ShaderMaterial | null = null;

    PLANET_META.forEach((p) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.y = p.initialAngle;
      scene.add(orbitGroup);

      const orbitCurve = new THREE.EllipseCurve(0, 0, p.distance, p.distance, 0, 2 * Math.PI, false, 0);
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(
        orbitCurve.getPoints(150).map((pt) => new THREE.Vector3(pt.x, 0, pt.y))
      );
      scene.add(
        new THREE.Line(
          orbitGeo,
          new THREE.LineBasicMaterial({
            color: p.orbitColor,
            transparent: true,
            opacity: p.id === 'earth' ? 0.55 : 0.24,
          })
        )
      );

      const tiltGroup = new THREE.Group();
      tiltGroup.position.set(p.distance, 0, 0);
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(p.tiltDeg ?? 0);
      orbitGroup.add(tiltGroup);

      let mesh: THREE.Mesh;
      let earthClouds: THREE.Mesh | undefined;
      let moonPivot: THREE.Group | undefined;
      let moonMesh: THREE.Mesh | undefined;
      let beaconRing: THREE.Mesh | undefined;

      if (p.id === 'earth') {
        const instantFallback = createInstantEarthFallback();
        earthMatRef = new THREE.MeshStandardMaterial({
          map: instantFallback,
          bumpScale: 0.42,
          roughness: 0.72,
          metalness: 0.08,
          emissive: new THREE.Color(0x0b1f33),
          emissiveIntensity: 0.12,
        });
        mesh = new THREE.Mesh(new THREE.SphereGeometry(p.size, earthSeg, earthSeg), earthMatRef);
        mesh.rotation.y = 2.05;
        tiltGroup.add(mesh);

        // Clouds sphere (receives lightweight alphaMap once loaded)
        earthCloudMatRef = new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          roughness: 0.92,
        });
        earthClouds = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.018, earthSeg, earthSeg),
          earthCloudMatRef
        );
        earthClouds.rotation.y = mesh.rotation.y + 0.15;
        tiltGroup.add(earthClouds);

        // Rayleigh Atmosphere Limb Halo
        const atmoMat = createEarthAtmosphereMaterial(sunWorldOrigin);
        tiltGroup.add(new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.11, earthSeg, earthSeg), atmoMat));

        // Perundurai, Tamil Nadu Golden Beacon (u=0.7035, v=0.462)
        const phi = 0.7035 * Math.PI * 2;
        const theta = 0.462 * Math.PI;
        const pinPos = new THREE.Vector3(
          -p.size * 1.014 * Math.cos(phi) * Math.sin(theta),
          p.size * 1.014 * Math.cos(theta),
          p.size * 1.014 * Math.sin(phi) * Math.sin(theta)
        );
        const pinDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        pinDot.position.copy(pinPos);
        mesh.add(pinDot);

        beaconRing = new THREE.Mesh(
          new THREE.RingGeometry(0.22, 0.34, 24),
          new THREE.MeshBasicMaterial({
            color: 0xe8c76a,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
          })
        );
        beaconRing.position.copy(pinPos);
        beaconRing.lookAt(pinPos.clone().multiplyScalar(2));
        mesh.add(beaconRing);

        // Orbiting Moon
        moonPivot = new THREE.Group();
        moonPivot.rotation.z = THREE.MathUtils.degToRad(5.1);
        moonPivot.rotation.y = 0.9;
        tiltGroup.add(moonPivot);

        moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.75, 32, 32),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
        );
        moonMesh.position.set(15.8, 0, 0);
        moonPivot.add(moonMesh);
      } else {
        // Immediate solid-colored spheres on frame 0 so frame 1 paints in <20ms!
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.size, sphereSeg, sphereSeg),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(p.color),
            roughness: p.id === 'jupiter' || p.id === 'saturn' ? 0.55 : 0.78,
            metalness: 0.04,
            emissive: new THREE.Color(p.color),
            emissiveIntensity: 0.16,
          })
        );
        tiltGroup.add(mesh);

        if (p.hasRings) {
          const ringGeo = new THREE.RingGeometry(p.size * 1.32, p.size * 2.55, 72);
          const posAttr = ringGeo.attributes.position;
          const uvAttr = ringGeo.attributes.uv;
          const innerR = p.size * 1.32;
          const outerR = p.size * 2.55;
          for (let i = 0; i < posAttr.count; i++) {
            const vx = posAttr.getX(i);
            const vy = posAttr.getY(i);
            const r = Math.sqrt(vx * vx + vy * vy);
            uvAttr.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
          }
          const ringMesh = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({
              map: createSaturnRingTexture(),
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.92,
            })
          );
          ringMesh.rotation.x = Math.PI / 2;
          tiltGroup.add(ringMesh);
        }

        if (p.isUranusRing) {
          const uranusRing = new THREE.Mesh(
            new THREE.RingGeometry(p.size * 1.35, p.size * 1.65, 48),
            new THREE.MeshBasicMaterial({
              color: 0xa5f3fc,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.38,
            })
          );
          uranusRing.rotation.x = Math.PI / 2;
          tiltGroup.add(uranusRing);
        }
      }

      const node: PlanetNode = {
        id: p.id,
        orbitGroup,
        mesh,
        tiltGroup,
        meta: p,
        earthClouds,
        moonPivot,
        moonMesh,
        beaconRing,
      };
      planetNodes.push(node);
      if (p.id === 'earth') {
        earthRefNode = node;
      }
    });

    // Paint Frame 0 immediately so there is ZERO blank screen!
    renderer.render(scene, camera);

    // Hydrate Earth HD satellite maps asynchronously + procedural planet maps on next animation frame
    const applyAsyncTexture = (url: string, isSrgb: boolean, onReady: (t: THREE.Texture) => void) => {
      texLoader.load(url, (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        onReady(tex);
      });
    };

    if (earthMatRef && earthRefNode) {
      applyAsyncTexture('/images/earth-daymap.jpg', true, (tex) => {
        if (!earthMatRef) return;
        earthMatRef.map = tex;
        earthMatRef.needsUpdate = true;
      });
      applyAsyncTexture('/images/earth-bump.jpg', false, (tex) => {
        if (!earthMatRef) return;
        earthMatRef.bumpMap = tex;
        earthMatRef.needsUpdate = true;
      });
      applyAsyncTexture('/images/earth-roughness.jpg', false, (tex) => {
        if (!earthMatRef) return;
        earthMatRef.roughnessMap = tex;
        earthMatRef.roughness = 0.92;
        earthMatRef.needsUpdate = true;
      });
      applyAsyncTexture('/images/earth-clouds-alpha.jpg', false, (tex) => {
        if (!earthCloudMatRef) return;
        earthCloudMatRef.alphaMap = tex;
        earthCloudMatRef.opacity = 0.88;
        earthCloudMatRef.needsUpdate = true;
      });
      applyAsyncTexture('/images/earth-night.jpg', true, (tex) => {
        if (!earthRefNode || disposed) return;
        earthNightMatRef = createEarthNightLightsMaterial(tex, sunWorldOrigin);
        const nightMesh = new THREE.Mesh(
          new THREE.SphereGeometry(earthRefNode.meta.size * 1.003, earthSeg, earthSeg),
          earthNightMatRef
        );
        earthRefNode.mesh.add(nightMesh);
      });
    }

    // Generate one procedural surface per idle interval to avoid a long first-frame
    // stall. Mobile devices use smaller canvas maps to reduce CPU and GPU pressure.
    let upgradeTimer: number | undefined;
    const textureQuality = isMobile ? 0.58 : 1;
    const upgradeTasks: Array<() => void> = [
      () => {
        sunMat.map = createSunSurfaceTexture(textureQuality);
        sunMat.color.setHex(0xffffff);
        sunMat.needsUpdate = true;
      },
      ...planetNodes.flatMap((node) => {
        if (node.id === 'earth') {
          if (!node.moonMesh) return [];
          return [() => {
            const moonTex = createMoonTextures(textureQuality);
            const moonMat = node.moonMesh!.material as THREE.MeshStandardMaterial;
            moonMat.map = moonTex.map;
            moonMat.bumpMap = moonTex.bumpMap;
            moonMat.bumpScale = 0.25;
            moonMat.needsUpdate = true;
          }];
        }
        return [() => {
          const texPair = (() => {
            switch (node.id) {
              case 'mercury': return createMercuryTextures(textureQuality);
              case 'venus': return createVenusTextures(textureQuality);
              case 'mars': return createMarsTextures(textureQuality);
              case 'jupiter': return createJupiterTextures(textureQuality);
              case 'saturn': return createSaturnTextures(textureQuality);
              case 'uranus': return createUranusTextures(textureQuality);
              default: return createNeptuneTextures(textureQuality);
            }
          })();
          const planetMat = node.mesh.material as THREE.MeshStandardMaterial;
          planetMat.color.setHex(0xffffff);
          planetMat.map = texPair.map;
          planetMat.bumpMap = texPair.bumpMap;
          planetMat.bumpScale = 0.25;
          planetMat.needsUpdate = true;
        }];
      }),
    ];
    const upgradeNextTexture = () => {
      if (disposed) return;
      const task = upgradeTasks.shift();
      task?.();
      if (upgradeTasks.length) {
        upgradeTimer = window.setTimeout(upgradeNextTexture, isMobile ? 90 : 35);
      }
    };
    upgradeTimer = window.setTimeout(upgradeNextTexture, 90);

    // --- POINTER DRAG / ZOOM ---
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragOffsetRef.current.yaw -= dx * 0.008;
      dragOffsetRef.current.pitch = Math.max(-0.9, Math.min(0.9, dragOffsetRef.current.pitch + dy * 0.006));
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!focusedPlanetRef.current) return;
      dragOffsetRef.current.zoom = Math.max(0.55, Math.min(1.85, dragOffsetRef.current.zoom + e.deltaY * 0.0008));
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: true });

    const getSunlitOrbitCameraPos = (
      targetWorldPos: THREE.Vector3,
      dist: number,
      yawOffset: number,
      pitchOffset: number
    ) => {
      const toSun = targetWorldPos.clone().negate();
      if (toSun.lengthSq() < 1) {
        return new THREE.Vector3(0, dist * 0.4, dist);
      }
      toSun.normalize();
      const baseAngle = Math.atan2(toSun.z, toSun.x) + 0.68 + yawOffset;
      const elev = 0.24 + pitchOffset;
      const horiz = dist * Math.cos(elev);
      return new THREE.Vector3(
        targetWorldPos.x + Math.cos(baseAngle) * horiz,
        targetWorldPos.y + Math.sin(elev) * dist,
        targetWorldPos.z + Math.sin(baseAngle) * horiz
      );
    };

    // --- ANIMATION LOOP ---
    let frameId = 0;
    const startTime = performance.now();
    let hiddenAt = 0;
    let pausedDuration = 0;
    let previousFrameTime = startTime;
    const smoothLookAt = new THREE.Vector3(0, 0, 0);
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frameId);
      setWebglFallback(true);
      updatePhase('reveal');
      updateBrandVisible(true);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        cancelAnimationFrame(frameId);
        return;
      }
      const now = performance.now();
      if (hiddenAt) pausedDuration += now - hiddenAt;
      hiddenAt = 0;
      previousFrameTime = now;
      if (!disposed) frameId = requestAnimationFrame(animate);
    };
    domEl.addEventListener('webglcontextlost', handleContextLost, false);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const animate = () => {
      if (disposed || document.hidden) return;
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const elapsed = (now - startTime - pausedDuration) / 1000;
      const frameScale = Math.min(3, Math.max(0.25, (now - previousFrameTime) / (1000 / 60)));
      previousFrameTime = now;
      const pMult = getFramingMultiplier();

      sunMesh.rotation.y += 0.0018 * frameScale;
      starField.rotation.y += 0.00014 * frameScale;
      dustGroup.rotation.y += 0.0001 * frameScale;
      asteroidBelt.rotation.y += 0.0008 * frameScale;

      planetNodes.forEach((pNode) => {
        pNode.orbitGroup.rotation.y += pNode.meta.orbitSpeed * 0.42 * frameScale;
        pNode.mesh.rotation.y += pNode.meta.rotationSpeed * frameScale;
        if (pNode.earthClouds) {
          pNode.earthClouds.rotation.y += pNode.meta.rotationSpeed * 1.45 * frameScale;
        }
        if (pNode.moonPivot) {
          pNode.moonPivot.rotation.y += 0.009 * frameScale;
        }
        if (pNode.beaconRing) {
          const pulse = 1 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * 4.2));
          pNode.beaconRing.scale.set(pulse, pulse, 1);
          const ringMat = pNode.beaconRing.material as THREE.MeshBasicMaterial;
          ringMat.opacity = 0.4 + 0.5 * (1 - (pulse - 1) / 0.45);
        }
      });

      if (focusedPlanetRef.current) {
        const targetNode = planetNodes.find((n) => n.id === focusedPlanetRef.current);
        if (targetNode) {
          const worldPos = new THREE.Vector3();
          targetNode.tiltGroup.getWorldPosition(worldPos);
          const viewDist = targetNode.meta.size * 3.1 * pMult * dragOffsetRef.current.zoom;
          const desiredPos = getSunlitOrbitCameraPos(
            worldPos,
            viewDist,
            dragOffsetRef.current.yaw,
            dragOffsetRef.current.pitch
          );
          camera.position.lerp(desiredPos, 0.075);
          smoothLookAt.lerp(worldPos, 0.1);
          camera.lookAt(smoothLookAt);
          renderer.render(scene, camera);
          return;
        }
      }

      const smoothStep = (v: number) => {
        const c = Math.max(0, Math.min(1, v));
        return c * c * (3 - 2 * c);
      };

      if (elapsed < 2.6) {
        updatePhase('solar');
        const tVal = smoothStep(elapsed / 2.6);
        camera.position.set(
          Math.sin(tVal * 0.45) * 42 * pMult,
          (108 - tVal * 16) * pMult,
          (285 - tVal * 55) * pMult
        );
        camera.lookAt(0, 0, 0);
      } else if (elapsed < 6.4) {
        updatePhase('approach');
        const tVal = smoothStep((elapsed - 2.6) / 3.8);
        const startPos = new THREE.Vector3(Math.sin(0.45) * 42 * pMult, 92 * pMult, 230 * pMult);
        if (earthRefNode) {
          const ePos = new THREE.Vector3();
          earthRefNode.tiltGroup.getWorldPosition(ePos);
          const midApproachPos = getSunlitOrbitCameraPos(ePos, 46 * pMult, 0.25, 0.12);
          camera.position.lerpVectors(startPos, midApproachPos, tVal);
          smoothLookAt.lerpVectors(new THREE.Vector3(0, 0, 0), ePos, tVal);
          camera.lookAt(smoothLookAt);
        }
      } else if (elapsed < 13.5) {
        updatePhase('earth');
        const tVal = smoothStep((elapsed - 6.4) / 7.1);
        if (earthRefNode) {
          const ePos = new THREE.Vector3();
          earthRefNode.tiltGroup.getWorldPosition(ePos);
          const dist = (29 - tVal * 11) * pMult;
          const desiredPos = getSunlitOrbitCameraPos(
            ePos,
            dist,
            0.25 - tVal * 0.75 + dragOffsetRef.current.yaw,
            0.12 - tVal * 0.08 + dragOffsetRef.current.pitch
          );
          camera.position.lerp(desiredPos, 0.12);
          smoothLookAt.lerp(ePos, 0.14);
          camera.lookAt(smoothLookAt);
        }
      } else if (elapsed < 15.5) {
        updatePhase('earth');
        const tVal = smoothStep((elapsed - 13.5) / 2.0);
        if (earthRefNode) {
          const ePos = new THREE.Vector3();
          earthRefNode.tiltGroup.getWorldPosition(ePos);
          const desiredPos = getSunlitOrbitCameraPos(ePos, (18 - tVal * 7) * pMult, -0.5, 0.02);
          camera.position.lerp(desiredPos, 0.14);
          smoothLookAt.lerp(ePos, 0.18);
          camera.lookAt(smoothLookAt);
        }
      } else {
        updatePhase('reveal');
        updateBrandVisible(true);
        if (earthRefNode) {
          // Keep Earth filling the screen behind the company name, with a slow cinematic pull-back
          const ePos = new THREE.Vector3();
          earthRefNode.tiltGroup.getWorldPosition(ePos);
          const tReveal = smoothStep((elapsed - 15.5) / 7);
          const desiredPos = getSunlitOrbitCameraPos(
            ePos,
            (11 + tReveal * 4) * pMult,
            -0.5 - tReveal * 0.35,
            0.02 + tReveal * 0.05
          );
          camera.position.lerp(desiredPos, 0.1);
          smoothLookAt.lerp(ePos, 0.2);
          camera.lookAt(smoothLookAt);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockAudio));
      audio?.stop(1.4);
      if (audioRef.current === audio) audioRef.current = null;
      if (upgradeTimer !== undefined) window.clearTimeout(upgradeTimer);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      domEl.removeEventListener('webglcontextlost', handleContextLost, false);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frameId);
      if (container && renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      scene.traverse((object) => {
        const renderable = object as THREE.Object3D & {
          geometry?: THREE.BufferGeometry;
          material?: THREE.Material | THREE.Material[];
        };
        renderable.geometry?.dispose();
        const materials = renderable.material
          ? Array.isArray(renderable.material) ? renderable.material : [renderable.material]
          : [];
        materials.forEach((material) => {
          Object.values(material).forEach((value) => {
            if (value instanceof THREE.Texture) value.dispose();
          });
          const uniforms = (material as THREE.ShaderMaterial).uniforms;
          if (uniforms) {
            Object.values(uniforms).forEach((uniform) => {
              if (uniform?.value instanceof THREE.Texture) uniform.value.dispose();
            });
          }
          material.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
      scene.clear();
    };
  }, [forcePlay]);

  // Music grows richer as the journey gets closer to Earth
  useEffect(() => {
    audioRef.current?.setLevel(PHASE_TO_LEVEL[phaseLabel]);
  }, [phaseLabel]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    handleFinish();
  };

  const handleSelectPlanet = (planetId: string | null) => {
    setActivePlanetId(planetId);
    focusedPlanetRef.current = planetId;
    dragOffsetRef.current = { yaw: 0, pitch: 0, zoom: 1 };
    if (planetId === 'earth') {
      updatePhase('earth');
    } else if (planetId === null) {
      updatePhase('solar');
    }
  };

  const activePlanet = PLANET_META.find((p) => p.id === activePlanetId) || null;

  return (
    <div
      onContextMenu={handleContextMenu}
      className="fixed inset-0 z-50 select-none overflow-hidden bg-[#042017] text-white"
    >
      {/* Luminous immediate deep-space sapphire radial gradient so zero dark blank flicker ever happens */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(24,62,118,0.34)_0%,rgba(6,16,38,0.88)_65%,rgba(2,5,11,0.98)_100%)]" />

      {/* 3D WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {webglFallback && (
        <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden bg-[#020b18]" aria-hidden="true">
          <div className="absolute left-1/2 top-[43%] aspect-square w-[min(78vw,72vh)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border border-sky-200/30 shadow-[0_0_80px_24px_rgba(56,189,248,0.28)]">
            <img src="/images/earth-daymap.jpg" alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_34%_38%,rgba(255,255,255,0.12),transparent_34%),linear-gradient(105deg,rgba(1,8,24,0.72),transparent_54%,rgba(56,189,248,0.22))]" />
          </div>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_22%,rgba(2,8,18,0.58)_72%,rgba(2,8,18,0.94)_100%)]" />
        </div>
      )}

      {/* Header Overlay Controls — Responsive mobile & desktop alignment */}
      <div className="absolute top-3.5 sm:top-5 left-3.5 sm:left-5 right-3.5 sm:right-5 flex items-center justify-between gap-2 z-40 pointer-events-auto">
        <div
          className={`flex items-center gap-2.5 min-w-0 transition-opacity duration-700 ${
            brandVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white/95 border border-[#10b981]/55 backdrop-blur-md flex items-center justify-center shadow-lg shrink-0 p-1">
            <CrestMark size="xs" />
          </div>
          <div className="min-w-0">
            <div className="font-serif text-xs sm:text-sm font-bold text-white tracking-wider flex items-center gap-2 truncate">
              <span className="truncate">{t('brand.name')}</span>
              <LionMark size="xs" className="hidden sm:inline-block shrink-0" />
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shrink-0">
                CINEMATIC SOLAR SYSTEM
              </span>
            </div>
            <div className="text-[9px] sm:text-[10px] uppercase font-semibold text-[#6ee7b7] tracking-wider sm:tracking-widest truncate">
              {phaseLabel === 'earth'
                ? isTa
                  ? 'பூமி • கடல்கள் & பெருந்துறை'
                  : (language === 'hi' ? 'पृथ्वी • महासागर, महाद्वीप और पेरुंदुरै' : 'Earth • Oceans, Continents & Perundurai')
                : isTa
                  ? 'சூரியக் குடும்ப விண்வெளி உலா'
                  : (language === 'hi' ? '3D सौर मंडल और पृथ्वी अनुभव' : '3D Solar & Earth Experience')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <LanguageSwitcher variant="dark" />
          </div>
          <label className="sr-only" htmlFor="intro-language">Select language</label>
          <select
            id="intro-language"
            value={language}
            onChange={(event) => setLanguage(event.target.value as 'en' | 'ta' | 'hi')}
            className="h-8 w-[4.4rem] rounded-full border border-emerald-400/50 bg-[#042017]/90 px-1.5 text-[10px] font-bold text-white sm:hidden"
          >
            <option value="en">English</option>
            <option value="ta">தமிழ்</option>
            <option value="hi">हिन्दी</option>
          </select>

          {!brandVisible && activePlanetId !== 'earth' && (
            <button
              onClick={() => handleSelectPlanet('earth')}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-full bg-emerald-500/20 border border-emerald-400/55 hover:bg-emerald-500/35 text-emerald-200 font-semibold text-xs tracking-wide backdrop-blur-md transition-all shadow-md cursor-pointer items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-300" />
              <span>{isTa ? 'பூமியைப் பார்' : (language === 'hi' ? 'पृथ्वी देखें' : 'Inspect Earth')}</span>
            </button>
          )}

          {activePlanetId && (
            <button
              onClick={() => handleSelectPlanet(null)}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#042017]/85 border border-[#10b981]/50 hover:bg-[#10b981]/20 text-[#6ee7b7] font-semibold text-[11px] sm:text-xs backdrop-blur-md transition-all shadow-md cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden xs:inline">{isTa ? 'முழுக் காட்சி' : (language === 'hi' ? 'कक्षा' : 'Orbit')}</span>
            </button>
          )}

          <button
            onClick={toggleMute}
            aria-label={muted ? (isTa ? 'அறிமுக ஒலியை இயக்கு' : isHi ? 'परिचय ध्वनि चालू करें' : 'Unmute intro audio') : (isTa ? 'அறிமுக ஒலியை நிறுத்து' : isHi ? 'परिचय ध्वनि बंद करें' : 'Mute intro audio')}
            title={muted ? (isTa ? 'இசை இயக்கு' : (language === 'hi' ? 'ध्वनि चालू' : 'Sound on')) : isTa ? 'இசை நிறுத்து' : (language === 'hi' ? 'ध्वनि बंद' : 'Sound off')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#042017]/90 border border-white/25 hover:border-[#10b981] hover:bg-black/80 backdrop-blur-md transition-all shadow-md cursor-pointer flex items-center justify-center"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#6ee7b7]" />
            )}
          </button>

          <button
            onClick={handleFinish}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#042017]/90 border border-white/25 hover:border-[#10b981] hover:bg-black/80 text-white font-semibold text-[11px] sm:text-xs tracking-wider uppercase backdrop-blur-md transition-all shadow-md cursor-pointer whitespace-nowrap"
          >
            <EyeOff className="w-3.5 h-3.5 text-[#6ee7b7]" />
            <span>{isTa ? 'தவிர்' : (language === 'hi' ? 'छोड़ें' : 'Skip')}</span>
          </button>
        </div>
      </div>

      {/* Audio is synthesized locally and begins only after a user gesture. */}
      {!audioRunning && !muted && !brandVisible && (
        <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none animate-fade-in">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#042017]/85 border border-emerald-400/40 backdrop-blur-md text-[10px] sm:text-[11px] font-semibold text-emerald-200 shadow-lg whitespace-nowrap">
            <Volume2 className="w-3.5 h-3.5 text-[#6ee7b7] animate-pulse" />
            <span>{isTa ? 'மென்மையான அறிமுக ஒலியைத் தொட திரையைத் தொடவும்' : (language === 'hi' ? 'मूल परिवेशी ध्वनि शुरू करने के लिए टैप करें' : 'Tap to start original ambient audio')}</span>
          </div>
        </div>
      )}

      {/* Interactive Planet Details + Bottom Bar */}
      {!brandVisible && (
        <div className="absolute bottom-4 sm:bottom-6 left-3 right-3 sm:left-4 sm:right-4 z-20 flex flex-col items-center gap-2.5 sm:gap-3 pointer-events-auto">
          {activePlanet ? (
            <div className="animate-fade-in px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl bg-[#042017]/92 border border-[#10b981]/45 backdrop-blur-lg shadow-2xl text-center w-full max-w-lg">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full shadow-sm shrink-0 animate-pulse"
                  style={{ backgroundColor: activePlanet.color }}
                />
                <div className="text-left min-w-0">
                  <div className="text-[11px] sm:text-xs font-bold text-white flex flex-wrap items-center gap-1.5">
                    <span style={{ color: activePlanet.color }}>
                      {language === 'hi' ? activePlanet.nameHi : isTa ? activePlanet.nameTa : activePlanet.nameEn}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      • {isTa ? 'சுழற்ற திரையை இழுக்கவும்' : (language === 'hi' ? 'घुमाने के लिए खींचें' : 'Drag to rotate')}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-200 mt-0.5 line-clamp-2">
                    {language === 'hi' ? activePlanet.descHi : isTa ? activePlanet.descTa : activePlanet.descEn}
                  </div>
                </div>
              </div>
            </div>
          ) : phaseLabel === 'earth' ? (
            <div className="animate-fade-in px-3.5 py-1.5 sm:py-2 rounded-full bg-[#042017]/88 border border-emerald-400/40 backdrop-blur-md text-[10px] sm:text-[11px] text-emerald-200 flex items-center gap-2 shadow-lg max-w-full text-center">
              <Compass className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" />
              <span className="truncate">
                {isTa
                  ? 'பூமி • கடல்கள், கண்டங்கள், மேகங்கள், நகர விளக்குகள் & பெருந்துறை'
                  : (language === 'hi' ? 'पृथ्वी • महासागर, महाद्वीप, बादल, रात की रोशनी और पेरुंदुरै' : 'Planet Earth • Oceans, Continents, Clouds, Night Lights & Perundurai')}
              </span>
            </div>
          ) : null}

          {/* Horizontally scrollable planetary picker bar on phone */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-[#042017]/90 border border-white/15 backdrop-blur-md shadow-xl max-w-full overflow-x-auto no-scrollbar">
            <button
              onClick={() => handleSelectPlanet(null)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activePlanetId === null
                  ? 'bg-gradient-to-r from-emerald-500 to-emerald-400 text-[#042017] font-extrabold shadow-md'
                  : 'text-slate-200 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>☀️</span>
              <span>{isTa ? 'சூரியன்' : (language === 'hi' ? 'सौर मंडल' : 'Solar')}</span>
            </button>

            <div className="h-4 w-px bg-white/15 shrink-0" />

            {PLANET_META.map((p) => {
              const isSelected = activePlanetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectPlanet(p.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white/20 text-white shadow-md border border-white/40'
                      : p.id === 'earth'
                        ? 'text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25'
                        : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                  style={{
                    borderLeft: isSelected ? `3px solid ${p.color}` : undefined,
                  }}
                >
                  <span
                    className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full inline-block shadow-sm shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{language === 'hi' ? p.nameHi : isTa ? p.nameTa : p.nameEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scene 5: "Rising city" reveal — a skyline draws itself, then the name rises out of the horizon */}
      {brandVisible && (
        <div className="intro-veil absolute inset-0 z-30 overflow-y-auto overflow-x-hidden text-center pointer-events-auto">
          <div className="reveal-sky pointer-events-none fixed inset-0" aria-hidden="true" />
          <div className="reveal-rays pointer-events-none fixed left-1/2 top-[38%]" aria-hidden="true" />
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => (
              <span key={index} className="reveal-dust" style={{ left: `${(index * 53) % 100}%`, animationDelay: `${(index % 9) * 0.55}s`, animationDuration: `${6 + (index % 5)}s` }} />
            ))}
          </div>

          <div className="relative z-10 mx-auto flex min-h-full w-full max-w-5xl flex-col items-center justify-center px-5 pb-8 pt-16 sm:px-10">
            <div className="reveal-emblem relative flex items-center justify-center gap-5 sm:gap-8" aria-hidden="true">
              <span className="reveal-wing reveal-wing-left" />
              <CrestMark size="lg" className="drop-shadow-2xl" />
              <span className="h-12 w-px bg-gradient-to-b from-transparent via-[#f4d589] to-transparent" />
              <LionMark size="lg" className="drop-shadow-2xl" />
              <span className="reveal-wing reveal-wing-right" />
            </div>

            <p className="intro-rise mt-4 text-[11px] font-bold uppercase tracking-[0.34em] text-[#f4d589] sm:text-xs" style={{ animationDelay: '0.5s' }}>
              {isTa ? 'பெருந்துறை • ஈரோடு' : isHi ? 'पेरुंदुरै • इरोड' : 'Perundurai • Erode'}
            </p>

            <h1
              aria-label={`${brandNames.main} ${brandNames.sub}`}
              className={`reveal-name mt-2 font-extrabold ${brandFont} ${isTa || isHi ? 'leading-[1.45]' : 'leading-[1.12] tracking-[0.04em] keep-tracking'}`}
              style={{ fontSize: isTa || isHi ? 'clamp(2rem, min(8.5vw, 11vh), 5.5rem)' : 'clamp(2.4rem, min(10vw, 15vh), 7.5rem)' }}
            >
              {(() => {
                let letterIndex = 0;
                return brandNames.main.split(' ').map((word, wi) => (
                  <span key={`${language}-${wi}`} className="reveal-word mx-[0.12em] inline-block whitespace-nowrap" aria-hidden="true">
                    {/* Indic scripts animate word by word so conjuncts such as ஸ்ரீ never break apart */}
                    {(isTa || isHi ? [word] : splitGraphemes(word)).map((ch, ci) => {
                      const i = isTa || isHi ? (letterIndex += 4) - 4 : letterIndex++;
                      return <span key={ci} className="reveal-letter" style={{ '--i': i } as CSSProperties}>{ch}</span>;
                    })}
                  </span>
                ));
              })()}
            </h1>

            {/* Original line-art skyline that draws itself under the name */}
            <svg className="reveal-skyline h-auto w-full max-w-2xl" viewBox="0 0 640 90" fill="none" aria-hidden="true">
              <path pathLength={1} d="M0 86H40V62H56V86M56 86V44L78 30L100 44V86M100 86H124V54H150V86M150 86V20H186V86M186 86H208V60L232 42L256 60V86M256 86H282V34H298V14H322V34H340V86M340 86H366V58L392 40L418 58V86M418 86H444V26H478V86M478 86H504V52H528V86M528 86V46L552 32L576 46V86M576 86H596V64H612V86H640" />
              <path pathLength={1} d="M70 86V68H86V86M160 32H176M160 44H176M160 56H176M160 68H176M224 86V70H240V86M298 46H322M298 58H322M298 70H322M384 86V68H400V86M453 38H469M453 50H469M453 62H469M544 86V68H560V86M310 14V4" />
            </svg>

            <div className="intro-line flex w-full max-w-2xl items-center justify-center gap-3" style={{ animationDelay: '1.9s' }}>
              <span className="h-px min-w-6 flex-1 bg-gradient-to-r from-transparent to-[#f4d589]" />
              <p className={`font-bold text-[#fdf0c8] ${brandFont} ${isTa || isHi ? 'text-base sm:text-2xl' : 'text-xs uppercase tracking-[0.3em] sm:text-xl sm:tracking-[0.46em] keep-tracking'}`}>{brandNames.sub}</p>
              <span className="h-px min-w-6 flex-1 bg-gradient-to-l from-transparent to-[#f4d589]" />
            </div>

            <p className="intro-rise mt-4 max-w-2xl text-sm font-semibold leading-relaxed text-white" style={{ animationDelay: '2.3s' }}>
              {t('brand.tagline')}
            </p>
            <p className="intro-rise mt-2 max-w-xl text-xs leading-relaxed text-emerald-100/85 sm:text-sm" style={{ animationDelay: '2.6s' }}>
              {isTa
                ? 'தமிழ்நாடு பெருந்துறையில் ரியல் எஸ்டேட் மேம்பாடு, கட்டுமானம் மற்றும் நிலையான உள்கட்டமைப்புப் பணிகள்.'
                : isHi ? 'पेरुंदुरै, तमिलनाडु में संपत्ति विकास, निर्माण और सतत अवसंरचना गतिविधियाँ।' : 'Property development, construction and sustainable infrastructure in Perundurai, Tamil Nadu.'}
            </p>
            {webglFallback && (
              <p className="mt-3 text-[11px] font-medium text-emerald-200/90">
                {isTa ? 'இந்த சாதனத்தில் 3D காட்சி கிடைக்கவில்லை; பூமி மற்றும் நிறுவன அறிமுகத்தை இங்கே பார்க்கலாம்.' : isHi ? 'इस डिवाइस पर 3D दृश्य उपलब्ध नहीं है; पृथ्वी और कंपनी का परिचय यहाँ दिखाया गया है।' : 'The 3D scene is unavailable on this device. The Earth and company introduction are shown here instead.'}
              </p>
            )}

            <div
              className="intro-rise mt-6 flex w-full flex-col sm:w-auto sm:flex-row items-center justify-center gap-3 sm:gap-4"
              style={{ animationDelay: '2.9s' }}
            >
              <button
                onClick={handleFinish}
                className="w-full sm:w-auto px-9 py-3.5 rounded-xl reveal-cta hover:brightness-110 text-[#2a1c02] font-extrabold text-sm tracking-wide shadow-lg transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isTa ? 'வலைதளத்திற்குள் செல்ல' : (language === 'hi' ? 'आधिकारिक पोर्टल में प्रवेश करें' : 'Enter Official Portal')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  updateBrandVisible(false);
                  focusedPlanetRef.current = 'earth';
                  setActivePlanetId('earth');
                  updatePhase('earth');
                }}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-emerald-400/45 hover:bg-emerald-500/20 text-xs font-bold text-emerald-200 hover:text-white transition-all inline-flex items-center justify-center gap-2 cursor-pointer backdrop-blur-sm"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-300" />
                <span>{isTa ? 'பூமியை மீண்டும் பார்' : (language === 'hi' ? 'जीवंत पृथ्वी देखें' : 'Inspect Living Earth')}</span>
              </button>
            </div>

            <div
              className="intro-rise mt-6 flex flex-col lg:flex-row items-center gap-1.5 sm:gap-5 text-[10px] sm:text-xs text-slate-300/80"
              style={{ animationDelay: '3.3s' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" />
                {t('company.address')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Phone className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" />
                +91 97916 66137
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
