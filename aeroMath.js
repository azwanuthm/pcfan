// Enjin matematik aerodinamik skala kecil (Low Reynolds Number, Re_c < 10^5)
// Dilengkapi Model BEM Ringkas (Tekanan Statik & Kuasa) dan Enjin Diagnostik

const RHO_AIR = 1.184;     // kg/m^3 pada ~25°C
const MU_AIR = 1.849e-5;   // Pa·s kelikatan dinamik udara
const CP_AIR = 1007;       // J/(kg·K) muatan haba tentu udara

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

  // Kekangan paksi: pastikan bilah muat dalam frameDepth (tinggal 2.5mm kelegaan)
  const maxAxial = Math.max(6, p.frameDepth - 2.5);
  const sinT = Math.max(0.15, Math.sin((twistDeg * Math.PI) / 180));
  const maxAllowedChord = maxAxial / sinT;
  const clamped = chord > maxAllowedChord;
  if (clamped) chord = maxAllowedChord;

  return { chord, clamped };
}

// Lengkungan sapuan (Sweep) dalam mm (positif = arah putaran / forward sweep)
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

  // Nombor Reynolds tempatan berasaskan kord
  const Re = (RHO_AIR * W * chordM) / MU_AIR;

  // Solidity tempatan σ = (Z * c) / (2 * π * r)
  const solidity = (p.blades * chord) / (2 * Math.PI * rMm);

  // Risiko stall lebih awal pada Re rendah (sekitar > 10.5° untuk thin airfoil)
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

// Ringkasan metrik global kipas (BEM Tekanan Statik, Kuasa, Aeroakustik, Haba & Diagnostik)
export function getGlobalMetrics(p) {
  const { rHub, rTip, span } = getRadii(p);
  const R = rTip / 1000;
  const Rh = rHub / 1000;
  const area = Math.PI * (R * R - Rh * Rh);
  const omega = (2 * Math.PI * p.rpm) / 60;
  const uTip = omega * R;

  // Kadar aliran isipadu anggaran
  const flowM3s = area * p.targetVz;
  const flowCFM = flowM3s * 2118.88;
  const flowM3h = flowM3s * 3600;
  const phi = uTip > 0 ? p.targetVz / uTip : 0;

  // Blade Passing Frequency (Hz)
  const bpfHz = (p.blades * p.rpm) / 60;

  // Semakan stesen Root, Mid, Tip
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

    // Teori aerofoil nipis: α0 ≈ 2 * (f/c) rad
    const aoaRad = (st.aoaDeg * Math.PI) / 180;
    const alphaEff = aoaRad + 2 * camberFrac;

    // Faktor gangguan kaskad (Weinig ringkas) bagi solidity tinggi
    const cascadeFactor = 1 / (1 + 0.65 * st.solidity);

    // Pekali angkatan CL dengan kesan stall lembut pada Re rendah
    let cl = 2 * Math.PI * Math.sin(alphaEff) * cascadeFactor;
    if (st.aoaDeg > 10.5) {
      const over = st.aoaDeg - 10.5;
      cl *= Math.max(0.35, 1 - 0.06 * over);
    }
    cl = Math.max(-0.5, Math.min(1.25, cl));

    // Pekali seretan CD (geseran kelikatan Low-Re + seretan sudut serangan)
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

  // Kesan kebocoran hujung (Tip Clearance) & bonus Barrier Ring
  const tipEff = p.barrierRing
    ? 0.96
    : Math.max(0.62, 1 - 0.08 * (p.tipClearance / 0.5));

  const totalThrustN = Math.max(0, thrustPerBlade * p.blades * tipEff);
  const staticPressurePa = area > 0 ? totalThrustN / area : 0;
  const staticPressureMmH2O = staticPressurePa / 9.80665;

  // Kuasa aci & anggaran kuasa elektrik motor BLDC kecil (η_motor ≈ 45%)
  const shaftPowerW = Math.max(0, torquePerBlade * p.blades * omega);
  const powerElecW = shaftPowerW / 0.45;

  // Kalkulator Pemindahan Haba: Q_req = Q_heat / (rho * cp * dT)
  const reqFlowM3s = p.heatLoadW / (RHO_AIR * CP_AIR * Math.max(1, p.deltaTAir));
  const reqFlowCFM = reqFlowM3s * 2118.88;
  const thermalMarginPct = reqFlowM3s > 0 ? ((flowM3s - reqFlowM3s) / reqFlowM3s) * 100 : 0;

  // Ketebalan hab dipadankan dengan had bingkai
  const hubDepth = Math.min(p.frameDepth - 2.0, Math.max(10, p.frameDepth * 0.78));

  // --- Enjin Diagnostik Kejuruteraan (6 Semakan Fizikal) ---
  const diagnostics = [];
  if (phi > 0.45) {
    diagnostics.push({ level: 'error', text: `φ terlalu tinggi (${phi.toFixed(2)}): Aliran mustahil bagi RPM ini; naikkan RPM atau turunkan Vz.` });
  } else if (phi < 0.15) {
    diagnostics.push({ level: 'warn', text: `φ terlalu rendah (${phi.toFixed(2)}): RPM terlalu laju bagi Vz; membazir kuasa & bising.` });
  }

  if (mid.aoaDeg < 0) {
    diagnostics.push({ level: 'error', text: `Sudut serangan negatif (α=${mid.aoaDeg.toFixed(1)}°): Bilah hanya membelah udara, tiada angkatan.` });
  } else if (mid.aoaDeg > 10.5 || root.aoaDeg > 10.5 || tip.aoaDeg > 10.5) {
    diagnostics.push({ level: 'error', text: 'Risiko Thin-Airfoil Stall (α > 10.5°): Aliran berpisah, tekanan merudum.' });
  }

  if (p.autoTwist && anyTwistClamped) {
    diagnostics.push({ level: 'warn', text: 'Mod Free Vortex tepu (8° / 72°): Bilah terlalu rata atau terlalu curam.' });
  }

  if (uTip > 25) {
    diagnostics.push({ level: 'warn', text: `Laju hujung sangat tinggi (${uTip.toFixed(1)} m/s): Tahap hingar kipas server.` });
  } else if (uTip > 20) {
    diagnostics.push({ level: 'warn', text: `Laju hujung tinggi (${uTip.toFixed(1)} m/s): Hingar aerodinamik ketara.` });
  }

  if (mid.solidity < 0.5) {
    diagnostics.push({ level: 'warn', text: `Solidity rendah (${Math.round(mid.solidity * 100)}%): Tekanan statik lemah untuk heatsink/radiator.` });
  }

  if (mid.Re < 10000) {
    diagnostics.push({ level: 'warn', text: `Ultra-Low Re (${Math.round(mid.Re).toLocaleString()}): Seretan kelikatan tinggi, kecekapan merosot.` });
  }

  return {
    rHub, rTip, span,
    diameterMm: rTip * 2,
    hubDepth,
    omega, uTip,
    flowM3s, flowCFM, flowM3h,
    phi,
    staticPressurePa,
    staticPressureMmH2O,
    shaftPowerW,
    powerElecW,
    bpfHz,
    reMid: mid.Re,
    solidityMid: mid.solidity,
    rootTwist: root.twistDeg,
    tipTwist: tip.twistDeg,
    anyClamped,
    reqFlowM3s, reqFlowCFM, thermalMarginPct,
    diagnostics
  };
}
