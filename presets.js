// 6 Pratetap Rujukan Industri mengikut kategori penggunaan sebenar (semua ditala dalam zon seimbang)

export const PRESETS = {
  silent140: {
    category: 'Casis & Aliran Senyap',
    title: 'Casis Senyap 140mm',
    note: 'Diameter besar (140mm) menghasilkan aliran udara tinggi pada 1200 RPM sahaja. Sesuai untuk melihat bagaimana saiz besar mengurangkan hingar (< 22 dBA) sambil mengekalkan penyejukan selesa.',
    values: {
      frameSize: 140, frameDepth: 25, tipClearance: 0.6, hubRatio: 0.36, blades: 7,
      rpm: 1200, targetVz: 2.4, autoTwist: true, aoa: 5.5, rootTwist: 44, tipTwist: 20,
      rootChord: 26, taper: 1.20, midBulge: 0.20, sweepMode: 'progressive', sweepAmp: 10,
      camberRoot: 8.0, camberTip: 4.5, thickRoot: 6.0, thickTip: 3.5, teMin: 0.5,
      barrierRing: false, ringThick: 1.2, shaftBore: 3.0,
      heatsinkType: 'tower', heatLoadW: 65, deltaTAir: 12, ambientTemp: 28
    }
  },
  noctua120: {
    category: 'CPU Desktop Standard',
    title: 'Hybrid 120mm (All-Rounder)',
    note: '9 bilah Progressive Bend (tebal 25mm, jurang hujung 0.5mm). Penanda aras seimbang antara aliran (CFM), tekanan statik, dan hingar untuk penyejukan CPU desktop 65W.',
    values: {
      frameSize: 120, frameDepth: 25, tipClearance: 0.5, hubRatio: 0.38, blades: 9,
      rpm: 1800, targetVz: 3.2, autoTwist: true, aoa: 5.5, rootTwist: 46, tipTwist: 22,
      rootChord: 24, taper: 1.25, midBulge: 0.25, sweepMode: 'progressive', sweepAmp: 10,
      camberRoot: 8.5, camberTip: 5.0, thickRoot: 6.0, thickTip: 3.5, teMin: 0.5,
      barrierRing: false, ringThick: 1.2, shaftBore: 3.0,
      heatsinkType: 'stock', heatLoadW: 65, deltaTAir: 12, ambientTemp: 28
    }
  },
  t30_120: {
    category: 'Tekanan Statik Tinggi',
    title: 'Radiator 30mm (AIO / Perf)',
    note: 'Bingkai tebal 30mm dengan kord lebar untuk tekanan statik tinggi menembusi sirip radiator cecair (AIO) yang padat pada beban haba berat (150W).',
    values: {
      frameSize: 120, frameDepth: 30, tipClearance: 0.5, hubRatio: 0.40, blades: 7,
      rpm: 2200, targetVz: 4.0, autoTwist: true, aoa: 6.0, rootTwist: 46, tipTwist: 23,
      rootChord: 32, taper: 1.15, midBulge: 0.20, sweepMode: 'forward', sweepAmp: 10,
      camberRoot: 8.5, camberTip: 5.5, thickRoot: 6.5, thickTip: 3.5, teMin: 0.5,
      barrierRing: false, ringThick: 1.2, shaftBore: 3.0,
      heatsinkType: 'radiator', heatLoadW: 150, deltaTAir: 12, ambientTemp: 28
    }
  },
  gpu92: {
    category: 'Kad Grafik (Slim Profile)',
    title: 'GPU 92mm (Barrier Ring)',
    note: 'Profil nipis 15mm dengan Barrier Ring (gelang hujung) untuk menghalang kebocoran pusaran hujung & mengukuhkan struktur bilah pada kelajuan 2400 RPM.',
    values: {
      frameSize: 92, frameDepth: 15, tipClearance: 0.8, hubRatio: 0.42, blades: 9,
      rpm: 2400, targetVz: 3.4, autoTwist: true, aoa: 5.0, rootTwist: 44, tipTwist: 22,
      rootChord: 18, taper: 1.15, midBulge: 0.20, sweepMode: 'forward', sweepAmp: 7,
      camberRoot: 8.0, camberTip: 4.5, thickRoot: 5.5, thickTip: 3.5, teMin: 0.5,
      barrierRing: true, ringThick: 1.2, shaftBore: 3.0,
      heatsinkType: 'tower', heatLoadW: 85, deltaTAir: 15, ambientTemp: 28
    }
  },
  sff80: {
    category: 'Kompak / PSU / SFF',
    title: 'SFF / PSU 80mm',
    note: 'Kipas kompak 80×25mm untuk bekalan kuasa (PSU) atau casis Small Form Factor. Memerlukan RPM lebih tinggi (2500 RPM) bagi mengekalkan aliran udara 45W.',
    values: {
      frameSize: 80, frameDepth: 25, tipClearance: 0.6, hubRatio: 0.38, blades: 7,
      rpm: 2500, targetVz: 3.0, autoTwist: true, aoa: 5.5, rootTwist: 45, tipTwist: 22,
      rootChord: 17, taper: 1.20, midBulge: 0.20, sweepMode: 'progressive', sweepAmp: 6,
      camberRoot: 8.5, camberTip: 5.0, thickRoot: 6.0, thickTip: 3.5, teMin: 0.5,
      barrierRing: false, ringThick: 1.2, shaftBore: 3.0,
      heatsinkType: 'stock', heatLoadW: 45, deltaTAir: 12, ambientTemp: 28
    }
  },
  mini60: {
    category: 'Elektronik / LED / Cetakan SLA',
    title: 'Mini 60mm (SLA 3D Print)',
    note: 'Saiz 60×25mm (sepadan tapak heatsink 60×60mm) dengan TE ≥ 0.6mm & jurang 0.8mm untuk cetakan resin SLA. Ditala pada 4000 RPM bagi modul elektronik/LED 25W.',
    values: {
      frameSize: 60, frameDepth: 25, tipClearance: 0.8, hubRatio: 0.40, blades: 7,
      rpm: 4000, targetVz: 3.6, autoTwist: true, aoa: 5.5, rootTwist: 46, tipTwist: 23,
      rootChord: 15, taper: 1.15, midBulge: 0.15, sweepMode: 'progressive', sweepAmp: 4,
      camberRoot: 8.5, camberTip: 5.0, thickRoot: 6.5, thickTip: 4.0, teMin: 0.6,
      barrierRing: false, ringThick: 1.2, shaftBore: 2.5,
      heatsinkType: 'stock', heatLoadW: 25, deltaTAir: 12, ambientTemp: 28
    }
  }
};
