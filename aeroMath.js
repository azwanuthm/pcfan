// Enjin matematik aerodinamik skala kecil (Low Reynolds Number, Re_c < 10^5)
// Dilengkapi Model BEM Ringkas, Rangkaian Haba Cip, Model Aeroakustik (dBA) & Enjin Diagnostik

const RHO_AIR = 1.184;     // kg/m^3 pada ~25°C
const MU_AIR = 1.849e-5;   // Pa·s kelikatan dinamik udara
const CP_AIR = 1007;       // J/(kg·K) muatan haba tentu udara

export const HEATSINK_PRESETS = {
  stock: {
    label: 'Stock Cooler / Low-Profile',
    rCond: 0.25,
    rConvRef: 0.40 // Jumlah R_th ≈ 0.65 °C/W pada Vz = 3.0 m/s
  },
  tower: {
    label: 'Single-Tower Air Cooler',
    rCond: 0.14,
    rConvRef: 0.21 // Jumlah R_th ≈ 0.35 °C/W pada Vz = 3.0 m/s
  },
  dualtower: {
    label: 'Dual-Tower / High-End Air',
    rCond: 0.10,
    rConvRef: 0.14 // Jumlah R_th ≈ 0.24 °C/W pada Vz = 3.0 m/s
  },
  radiator: {
    label: 'Radiator Cecair (AIO 240/360mm)',
    rCond: 0.08,
    rConvRef: 0.10 // Jumlah R_th ≈ 0.18 °C/W pada Vz = 3.0 m/s
  }
};

function gcdLocal(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function getRadii(p) {
  const frameWall = p.frameSize <= 60 ? 2.0 : 2.5;
  const rTip = Math.max(12, p.frameSize / 2 - frameWall - p.tipClearance);
  const rHub = Math.max(5, rTip * p.hubRatio);
  const span = Math.max(4, rTip - rHub);
  return { rHub, rTip, span, frameWall };
}

// Kord dengan kawalan had ketebalan bingkai (frameDepth)
export function getChord(u, p, twistDeg) {
  const linear = p.rootChord * (1 + (p.taper - 1) * u);
  const bulge = p.rootChord * p.midBulge * Math.sin(Math.PI * u);
  let chord = Math.max(4, linear + bulge);

  const maxAxial = Math.max(6, p.frameDepth - 2.5);
  const sinT = Math.max(0.15, Math.sin((twistDeg * Math.PI) / 180));
  const maxAllowedChord = maxAxial / sinT;
  const clamped = chord > maxAllowedChord;
  if (clamped) chord = maxAllowedChord;

  return { chord, clamped };
}

// Lengkungan sapuan (Sweep) dalam mm
export function getSweep(u, p) {
  const uPos = Math.max(0, u);
  if (p.sweepMode === 'straight') return 0;
  if (p.sweepMode === 'forward') {
    return p.sweepAmp * Math.pow(uPos, 1.55);
  }
  return p.sweepAmp * (-0.45 * Math.sin(Math.PI * uPos) + 1.15 * Math.pow(uPos, 2.2));
}

// Analisis aerodinamik tempatan pada stesen jejari u ∈ [0, 1]
export function getStationAero(u, p) {
  const { rHub, rTip, span } = getRadii(p);
  const rMm = rHub + u * span;
  const rM = rMm / 1000;
  const omega = (2 * Math.PI * p.rpm) / 60;
  const U = omega * rM;
  const Vz = p.targetVz;
  const W = Math.hypot(U, Vz);

  const betaRad = Math.atan2(Vz, Math.max(0.05, U));
  const betaDeg = (betaRad * 180) / Math.PI;

  let twistDeg;
  let twistClamped = false;
  if (p.autoTwist) {
    const rawTwist = betaDeg + p.aoa;
    twistClamped = rawTwist < 8 || rawTwist > 72;
    twistDeg = Math.min(72, Math.max(8, rawTwist));
  } else {
    twistDeg = p.rootTwist + (p.tipTwist - p.rootTwist) * u;
  }

  const aoaDeg = twistDeg - betaDeg;
  const { chord, clamped } = getChord(u, p, twistDeg);
  const chordM = chord / 1000;

  const Re = (RHO_AIR * W * chordM) / MU_AIR;
  const solidity = (p.blades * chord) / (2 * Math.PI * rMm);
  const stallRisk = aoaDeg > 10.5 || aoaDeg < -1.0;

  return {
    u, rMm, U, Vz, W, betaDeg, twistDeg, twistClamped, aoaDeg,
    chord, clamped, Re, solidity, stallRisk
  };
}

// Penjana koordinat 2D profil Thin Circular-Arc dengan hidung bulat (NACA thickness)
export function generateThinAirfoil(chord, camberPct, thickPct, teMinMm, nPts = 28) {
  const f = (camberPct / 100) * chord;
  const tMax = Math.max(teMinMm, (thickPct / 100) * chord);
  const upper = [];
  const lower = [];

  for (let i = 0; i <= nPts; i++) {
    const beta = (i / nPts) * Math.PI;
    const xNorm = 0.5 * (1 - Math.cos(beta));
    const x = (xNorm - 0.5) * chord;

    const yc = 4 * f * xNorm * (1 - xNorm);
    const dycDx = 4 * (f / chord) * (1 - 2 * xNorm);
    const theta = Math.atan(dycDx);

    const x2 = xNorm * xNorm;
    const x3 = x2 * xNorm;
    const x4 = x2 * x2;
    const ytNaca = (tMax / 0.2) * (
      0.2969 * Math.sqrt(xNorm) -
      0.1260 * xNorm -
      0.3516 * x2 +
      0.2843 * x3 -
      0.1015 * x4
    );

    const yt = Math.max(0, ytNaca + 0.5 * teMinMm * x3);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    upper.push({ x: x - yt * sinT, y: yc + yt * cosT });
    lower.push({ x: x + yt * sinT, y: yc - yt * cosT });
  }

  const loop = [];
  for (let i = nPts; i >= 0; i--) loop.push(upper[i]);
  for (let i = 1; i <= nPts; i++) loop.push(lower[i]);
  return loop;
}

// Ringkasan metrik global kipas (BEM, Haba Cip, Aeroakustik dBA & Diagnostik)
export function getGlobalMetrics(p, sp = null) {
  const { rHub, rTip, span } = getRadii(p);
  const R = rTip / 1000;
  const Rh = rHub / 1000;
  const area = Math.PI * (R * R - Rh * Rh);
  const omega = (2 * Math.PI * p.rpm) / 60;
  const uTip = omega * R;

  const flowM3s = area * p.targetVz;
  const flowCFM = flowM3s * 2118.88;
  const flowM3h = flowM3s * 3600;
  const phi = uTip > 0 ? p.targetVz / uTip : 0;
  const bpfHz = (p.blades * p.rpm) / 60;

  const root = getStationAero(0, p);
  const mid = getStationAero(0.5, p);
  const tip = getStationAero(1, p);
  const anyClamped = root.clamped || mid.clamped || tip.clamped;
  const anyTwistClamped = root.twistClamped || mid.twistClamped || tip.twistClamped;

  // --- Integrasi BEM Ringkas (10 segmen jejari) ---
  const nSeg = 10;
  const dr = (span / 1000) / nSeg;
  let thrustPerBlade = 0;
  let torquePerBlade = 0;

  for (let i = 0; i < nSeg; i++) {
    const u = (i + 0.5) / nSeg;
    const st = getStationAero(u, p);
    const camberFrac = (p.camberRoot + (p.camberTip - p.camberRoot) * u) / 100;

    const aoaRad = (st.aoaDeg * Math.PI) / 180;
    const alphaEff = aoaRad + 2 * camberFrac;
    const cascadeFactor = 1 / (1 + 0.65 * st.solidity);

    let cl = 2 * Math.PI * Math.sin(alphaEff) * cascadeFactor;
    if (st.aoaDeg > 10.5) {
      const over = st.aoaDeg - 10.5;
      cl *= Math.max(0.35, 1 - 0.06 * over);
    }
    cl = Math.max(-0.5, Math.min(1.25, cl));

    const cd0 = 0.025 + 350 / Math.max(2000, st.Re);
    const cdAlpha = 0.012 * Math.pow(Math.max(0, Math.abs(st.aoaDeg) - 3.5), 1.55);
    const cdStall = st.aoaDeg > 10.5 ? 0.04 * (st.aoaDeg - 10.5) : 0;
    const cd = Math.min(0.85, cd0 + cdAlpha + cdStall);

    const q = 0.5 * RHO_AIR * st.W * st.W;
    const cM = st.chord / 1000;
    const rM = st.rMm / 1000;
    const betaRad = (st.betaDeg * Math.PI) / 180;

    const dL = q * cM * cl * dr;
    const dD = q * cM * cd * dr;

    const dT = dL * Math.cos(betaRad) - dD * Math.sin(betaRad);
    const dFtheta = dL * Math.sin(betaRad) + dD * Math.cos(betaRad);

    thrustPerBlade += dT;
    torquePerBlade += dFtheta * rM;
  }

  const tipEff = p.barrierRing
    ? 0.96
    : Math.max(0.62, 1 - 0.08 * (p.tipClearance / 0.5));

  const totalThrustN = Math.max(0, thrustPerBlade * p.blades * tipEff);
  const staticPressurePa = area > 0 ? totalThrustN / area : 0;
  const staticPressureMmH2O = staticPressurePa / 9.80665;

  const shaftPowerW = Math.max(0, torquePerBlade * p.blades * omega);
  const powerElecW = shaftPowerW / 0.45;

  // --- Model Aeroakustik Semi-Empirikal (Anggaran SPL dBA @ 1m) ---
  // Ditambat pada rujukan kipas PC 120mm (Utip=10.74 m/s, A=0.00873 m²) ≈ 27.5 dBA (bilah lurus)
  const lpBase = 27.5
    + 50 * Math.log10(Math.max(1.0, uTip) / 10.74)
    + 10 * Math.log10(Math.max(1e-4, area) / 0.00873);

  const sweepRatio = p.sweepMode === 'straight' ? 0 : p.sweepAmp / Math.max(1, span);
  let dLSweep = 0;
  if (p.sweepMode !== 'straight' && p.sweepAmp > 0) {
    const maxRed = p.sweepMode === 'progressive' ? -3.5 : -3.0;
    dLSweep = maxRed * Math.min(1, sweepRatio / 0.30);
    // Sapuan terlalu ekstrem (>35%) mencetuskan aliran silang yang mengurangkan kelebihan akustik
    if (sweepRatio > 0.35) {
      dLSweep += Math.min(1.5, 4.0 * (sweepRatio - 0.35));
    }
  }

  const dLTip = p.barrierRing
    ? -1.5
    : Math.max(0, (p.tipClearance - 0.5) * 1.5);

  let dLStator = 0;
  const isNotCoprime = Boolean(sp && sp.frameMode !== 'gpu' && gcdLocal(p.blades, sp.strutCount) > 1);
  if (sp && sp.frameMode !== 'gpu') {
    if (isNotCoprime) dLStator += 4.0;
    dLStator -= 1.5 * Math.min(1, (sp.strutSweepDeg || 0) / 30);
  }

  const maxAoa = Math.max(root.aoaDeg, mid.aoaDeg, tip.aoaDeg);
  let dLStall = 0;
  if (maxAoa > 10.5) {
    dLStall = Math.min(6.0, 2.5 + 0.5 * (maxAoa - 10.5));
  } else if (mid.aoaDeg < 0) {
    dLStall = 2.0;
  }

  const splDba = Math.max(12.0, lpBase + dLSweep + dLTip + dLStator + dLStall);

  // --- Kalkulator Pemindahan Haba & Anggaran Suhu Cip ---
  const reqFlowM3s = p.heatLoadW / (RHO_AIR * CP_AIR * Math.max(1, p.deltaTAir));
  const reqFlowCFM = reqFlowM3s * 2118.88;
  const thermalMarginPct = reqFlowM3s > 0 ? ((flowM3s - reqFlowM3s) / reqFlowM3s) * 100 : 0;

  const hs = HEATSINK_PRESETS[p.heatsinkType] || HEATSINK_PRESETS.stock;
  const vRef = 3.0;
  const rConvEff = hs.rConvRef * Math.pow(vRef / Math.max(0.4, p.targetVz), 0.6);
  const rThEff = hs.rCond + rConvEff;
  const actualDeltaTAir = flowM3s > 0 ? p.heatLoadW / (RHO_AIR * CP_AIR * flowM3s) : 99;
  const ambientTemp = p.ambientTemp ?? 28;
  const chipTempC = ambientTemp + actualDeltaTAir + p.heatLoadW * rThEff;

  const hubDepth = Math.min(p.frameDepth - 2.0, Math.max(10, p.frameDepth * 0.78));

  // --- Enjin Diagnostik Kejuruteraan ---
  const diagnostics = [];
  if (chipTempC > 95) {
    diagnostics.push({ level: 'error', text: `Suhu cip tinggi (${chipTempC.toFixed(1)}°C > 95°C): Risiko thermal throttling; naikkan aliran atau guna heatsink lebih baik.` });
  }
  if (phi > 0.45) {
    diagnostics.push({ level: 'error', text: `φ terlalu tinggi (${phi.toFixed(2)}): Aliran mustahil bagi RPM ini; naikkan RPM atau turunkan Vz.` });
  } else if (phi < 0.15) {
    diagnostics.push({ level: 'warn', text: `φ terlalu rendah (${phi.toFixed(2)}): RPM terlalu laju bagi Vz; membazir kuasa & bising.` });
  }

  if (mid.aoaDeg < 0) {
    diagnostics.push({ level: 'error', text: `Sudut serangan negatif (α=${mid.aoaDeg.toFixed(1)}°): Bilah hanya membelah udara, tiada angkatan.` });
  } else if (maxAoa > 10.5) {
    diagnostics.push({ level: 'error', text: 'Risiko Thin-Airfoil Stall (α > 10.5°): Aliran berpisah, tekanan merudum & hingar melonjak.' });
  }

  if (mid.solidity > 1.35) {
    diagnostics.push({ level: 'warn', text: `Solidity terlalu tinggi (${Math.round(mid.solidity * 100)}%): Bilah bertindih berlebihan; meningkatkan sekatan aliran & seretan.` });
  } else if (mid.solidity < 0.5) {
    diagnostics.push({ level: 'warn', text: `Solidity rendah (${Math.round(mid.solidity * 100)}%): Tekanan statik lemah untuk heatsink/radiator.` });
  }

  if (sweepRatio > 0.35) {
    diagnostics.push({ level: 'warn', text: `Sapuan bilah terlalu agresif (${Math.round(sweepRatio * 100)}% daripada span): Risiko tegasan struktur & sukar dicetak 3D.` });
  }

  if (isNotCoprime) {
    diagnostics.push({ level: 'warn', text: `Bilah (Z=${p.blades}) & topang stator (S=${sp.strutCount}) bukan coprime: Hingar tonal meningkat (+4.0 dBA).` });
  }

  if (p.autoTwist && anyTwistClamped) {
    diagnostics.push({ level: 'warn', text: 'Mod Free Vortex tepu (8° / 72°): Bilah terlalu rata atau terlalu curam.' });
  }

  if (uTip > 25) {
    diagnostics.push({ level: 'warn', text: `Laju hujung sangat tinggi (${uTip.toFixed(1)} m/s): Tahap hingar kipas server (${splDba.toFixed(1)} dBA).` });
  } else if (uTip > 20) {
    diagnostics.push({ level: 'warn', text: `Laju hujung tinggi (${uTip.toFixed(1)} m/s): Hingar aerodinamik ketara (${splDba.toFixed(1)} dBA).` });
  }

  if (mid.Re < 10000) {
    diagnostics.push({ level: 'warn', text: `Ultra-Low Re (${Math.round(mid.Re).toLocaleString()}): Seretan kelikatan tinggi, kecekapan merosot.` });
  }

  return {
    rHub, rTip, span, areaAnnulus: area,
    diameterMm: rTip * 2,
    hubDepth,
    omega, uTip,
    flowM3s, flowCFM, flowM3h,
    phi,
    totalThrustN,
    staticPressurePa,
    staticPressureMmH2O,
    shaftPowerW,
    powerElecW,
    bpfHz,
    sweepRatio,
    lpBase, dLSweep, dLTip, dLStator, dLStall, splDba,
    reMid: mid.Re,
    solidityMid: mid.solidity,
    rootTwist: root.twistDeg,
    tipTwist: tip.twistDeg,
    anyClamped,
    reqFlowM3s, reqFlowCFM, thermalMarginPct,
    heatsinkLabel: hs.label,
    rCond: hs.rCond,
    rConvEff,
    rThEff,
    actualDeltaTAir,
    chipTempC,
    diagnostics
  };
}
