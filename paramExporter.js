// Plugin eksport rekod parameter (.txt) & Laporan Kejuruteraan / Self-Study / Panduan CFD (.html)
import { gcd } from './shroudBuilder.js';

function getVal(id, fallback = '-') {
  const el = document.getElementById(id);
  return el ? el.value : fallback;
}

function getChecked(id) {
  const el = document.getElementById(id);
  return el ? el.checked : false;
}

function getText(id, fallback = '-') {
  const el = document.getElementById(id);
  return el ? el.textContent.trim() : fallback;
}

function fmtSigned(val, dec = 1) {
  return `${val >= 0 ? '+' : ''}${val.toFixed(dec)}`;
}

export function buildReportText(exportType = 'Panduan SWFS & Rekod Parameter') {
  const frameSize = Number(getVal('selFrameSize', 120));
  const frameDepth = Number(getVal('selFrameDepth', 25));
  const rpm = Number(getVal('inpRPM', 1800));
  const omega = ((2 * Math.PI * rpm) / 60).toFixed(2);
  const autoTwist = getChecked('chkAutoTwist');
  const barrierRing = getChecked('chkBarrierRing');
  const timestamp = new Date().toLocaleString('ms-MY');

  return `=== REKOD PARAMETER KIPAS PAKSI SKALA KECIL (PC / ELEKTRONIK) ===
Tarikh / Masa : ${timestamp}
Jenis Eksport : ${exportType}

1. PIAWAIAN BINGKAI & DIMENSI UTAMA
   - Saiz Bingkai (Frame) : ${frameSize} x ${frameSize} x ${frameDepth} mm
   - Kelegaan Hujung (Tip): ${getVal('inpTipClearance')} mm
   - Nisbah Hab (dh/dt)   : ${getVal('inpHubRatio')}
   - Bilangan Bilah (Z)   : ${getVal('inpBlades')}
   - Diameter Rotor Luar  : ${getText('outDiameter')}
   - Lubang Aci (Bore)    : ${getVal('inpShaftBore')} mm
   - Barrier Ring (GPU)   : ${barrierRing ? `Aktif (Tebal ${getVal('inpRingThick')} mm)` : 'Tidak Aktif'}

2. TITIK OPERASI & AERODINAMIK (LOW-Re)
   - Kelajuan Motor (RPM) : ${rpm} rpm  (ω = ${omega} rad/s)
   - Sasaran Halaju (Vz)  : ${getVal('inpVz')} m/s
   - Nisbah Aliran (φ)    : ${getText('outPhi')}
   - Mod Twist            : ${autoTwist ? `Auto-Twist Free Vortex (AoA = ${getVal('inpAoA')}°)` : `Manual (${getVal('inpRootTwist')}° -> ${getVal('inpTipTwist')}°)`}
   - Sudut Root -> Tip    : ${getText('outTwistRange')}
   - Nombor Reynolds (Mid): ${getText('outReMid')}
   - Solidity (Mid-Span)  : ${getText('outSolidity')}

3. PROFIL BILAH NIPIS (THIN CIRCULAR-ARC)
   - Kord Pangkal (Root)  : ${getVal('inpRootChord')} mm
   - Kembangan (Taper)    : ${getVal('inpTaper')} x
   - Mid-Bulge            : ${getVal('inpMidBulge')} x
   - Sapuan (Sweep)       : ${getVal('inpSweepAmp')} mm  (Mod: ${getVal('selSweepMode')})
   - Camber (Root -> Tip) : ${getVal('inpCamberRoot')}% -> ${getVal('inpCamberTip')}%
   - Tebal (Root -> Tip)  : ${getVal('inpThickRoot')}% -> ${getVal('inpThickTip')}%
   - Tebal Min. TE        : ${getVal('inpTEMin')} mm

4. PRESTASI BEM, AEROAKUSTIK & BEBAN HABA
   - Kadar Aliran (Q)     : ${getText('outFlowCFM')}
   - Tekanan Statik (BEM) : ${getText('outStaticP')}
   - Anggaran Kuasa (W)   : ${getText('outPowerW')}
   - Laju Hujung (Utip)   : ${getText('outTipSpeed')}
   - Frekuensi BPF (Hz)   : ${getText('outBPF')}
   - Anggaran Hingar (1m) : ${getText('outNoiseDBA')}
   - Beban Haba Sasaran   : ${getVal('inpHeatLoad')} W  (ΔT had = ${getVal('inpDeltaT')} °C, Tamb = ${getVal('inpAmbient')} °C)
   - Aliran Diperlukan    : ${getText('outReqFlow')}  |  Margin: ${getText('outThermalMargin')}
   - Anggaran Suhu Cip    : ${getText('outChipTemp')}

5. PANDUAN RINGKAS SWFS & CETAKAN 3D (SLA)
   - Unit Fail STEP/STL   : Milimeter (mm)
   - Rotating Region SWFS : Local Region (Averaging/Sliding), ω = ${omega} rad/s
   - Cadangan Cetakan 3D  : Guna Resin SLA (Tough/Engineering Resin), TE >= 0.5 mm,
                            Tip Clearance >= 0.8 mm, dan lakukan imbangan statik (balancing).`;
}

// --- Penjana Laporan Lengkap Sedia Cetak (.html) untuk Pelajar, Self-Study & Simulasi CFD ---
export function buildHTMLReport(p, sp, m) {
  const timestamp = new Date().toLocaleString('ms-MY');
  const isCoprime = sp.frameMode === 'gpu' ? 'N/A (Mod GPU)' : (gcd(p.blades, sp.strutCount) === 1 ? 'Ya (Selamat Akustik)' : 'TIDAK (Risiko Hingar BPF +4 dBA)');
  const diagHTML = (!m.diagnostics || m.diagnostics.length === 0)
    ? `<div class="ok-box">✓ Reka Bentuk Seimbang — Semua parameter utama berada dalam julat fizikal yang sihat.</div>`
    : m.diagnostics.map((d) => `<div class="${d.level === 'error' ? 'err-box' : 'warn-box'}">${d.level === 'error' ? '⛔' : '⚠'} ${d.text}</div>`).join('');

  const minCellMm = (p.tipClearance / 3).toFixed(2);
  const chipStatus = m.chipTempC < 80 ? 'Selesa (< 80°C)' : (m.chipTempC <= 95 ? 'Panas (80–95°C)' : 'KRITIKAL (> 95°C, Risiko Throttling)');
  const noiseStatus = m.splDba < 25 ? 'Senyap (< 25 dBA)' : (m.splDba <= 35 ? 'Sederhana (25–35 dBA)' : 'Bising (> 35 dBA)');

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Reka Bentuk Kipas Paksi &amp; Panduan CFD (${p.frameSize}x${p.frameDepth}mm)</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 920px; margin: 24px auto; padding: 0 20px; line-height: 1.55; background: #fff; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #0f172a; }
    h2 { font-size: 14.5px; margin-top: 24px; padding-bottom: 4px; border-bottom: 2px solid #0284c7; color: #0369a1; text-transform: uppercase; letter-spacing: 0.4px; }
    h3 { font-size: 13px; margin: 12px 0 4px; color: #0f172a; }
    .meta { font-size: 12px; color: #64748b; margin-bottom: 18px; }
    .print-btn { float: right; background: #0284c7; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .print-btn:hover { background: #0369a1; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .calc-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-top: 8px; font-size: 12.5px; }
    .calc-box p { margin: 6px 0; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px 16px; margin-top: 8px; font-size: 12.5px; }
    .mono { font-family: Consolas, monospace; font-weight: 600; color: #0f172a; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; margin-top: 6px; }
    ul { margin: 6px 0 10px; padding-left: 20px; font-size: 12.5px; }
    li { margin-bottom: 5px; }
    @media print { .print-btn { display: none; } body { margin: 0; } .page-break { page-break-before: always; } }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  <h1>Laporan Reka Bentuk Kipas Paksi &amp; Panduan Simulasi CFD</h1>
  <div class="meta">Dijana pada: ${timestamp} &nbsp;|&nbsp; Spesifikasi: ${p.frameSize}×${p.frameDepth} mm, ${p.blades} Bilah, ${p.rpm} RPM</div>

  <h2>1. Spesifikasi Geometri (Rotor &amp; Shroud)</h2>
  <table>
    <tr><th>Parameter Rotor</th><th>Nilai</th><th>Parameter Profil &amp; Shroud</th><th>Nilai</th></tr>
    <tr><td>Saiz Bingkai (Frame)</td><td>${p.frameSize} × ${p.frameSize} × ${p.frameDepth} mm</td><td>Kord Pangkal / Taper / Bulge</td><td>${p.rootChord} mm / ${p.taper}× / ${p.midBulge}×</td></tr>
    <tr><td>Diameter Rotor (2·r_tip)</td><td>${m.diameterMm.toFixed(1)} mm (r_hub = ${m.rHub.toFixed(1)} mm, span = ${m.span.toFixed(1)} mm)</td><td>Camber (Root → Tip)</td><td>${p.camberRoot}% → ${p.camberTip}%</td></tr>
    <tr><td>Kelegaan Hujung (Tip Gap)</td><td>${p.tipClearance.toFixed(1)} mm</td><td>Ketebalan (Root → Tip)</td><td>${p.thickRoot}% → ${p.thickTip}% (TE min ${p.teMin} mm)</td></tr>
    <tr><td>Bilangan Bilah (Z)</td><td>${p.blades} bilah</td><td>Mod Sapuan (Sweep)</td><td>${p.sweepMode} (${p.sweepAmp} mm, ${(m.sweepRatio * 100).toFixed(0)}% span)</td></tr>
    <tr><td>Mod Pilinan (Twist)</td><td>${p.autoTwist ? `Free Vortex (α = ${p.aoa}°)` : 'Manual'} (${m.rootTwist.toFixed(0)}° → ${m.tipTwist.toFixed(0)}°)</td><td>Mod Shroud &amp; Topang (S)</td><td>${sp.frameMode === 'gpu' ? 'Shroud GPU (Tanpa Stator)' : `Casis (${sp.strutCount} topang, lebar ${sp.strutWidth}mm, sweep ${sp.strutSweepDeg}°)`}</td></tr>
    <tr><td>Barrier Ring / Lubang Aci</td><td>${p.barrierRing ? `Aktif (${p.ringThick} mm)` : 'Tiada'} / ${p.shaftBore} mm</td><td>Semakan Akustik Coprime (Z:S)</td><td>${isCoprime}</td></tr>
  </table>

  <h2>2. Pengiraan Langkah demi Langkah (Analitikal, BEM, Akustik &amp; Haba)</h2>
  <div class="calc-box">
    <p><strong>a) Luas Anulus &amp; Kadar Aliran Udara:</strong><br/>
      A_annulus = π (r_tip² − r_hub²) = π (${(m.rTip/1000).toFixed(4)}² − ${(m.rHub/1000).toFixed(4)}²) = <span class="mono">${m.areaAnnulus.toFixed(5)} m²</span><br/>
      Q = A_annulus × V_z = ${m.areaAnnulus.toFixed(5)} × ${p.targetVz.toFixed(1)} = <span class="mono">${m.flowM3s.toFixed(4)} m³/s = ${m.flowCFM.toFixed(1)} CFM (${m.flowM3h.toFixed(1)} m³/h)</span></p>

    <p><strong>b) Kinematik, Pekali Aliran (φ) &amp; Regim Low-Re:</strong><br/>
      ω = 2πN / 60 = 2π(${p.rpm}) / 60 = <span class="mono">${m.omega.toFixed(2)} rad/s</span> &nbsp;|&nbsp;
      U_tip = ω · r_tip = <span class="mono">${m.uTip.toFixed(2)} m/s</span><br/>
      φ = V_z / U_tip = ${p.targetVz.toFixed(1)} / ${m.uTip.toFixed(2)} = <span class="mono">${m.phi.toFixed(3)}</span> &nbsp;|&nbsp;
      Re_mid = <span class="mono">${Math.round(m.reMid).toLocaleString()}</span> &nbsp;|&nbsp; Solidity_mid = <span class="mono">${(m.solidityMid * 100).toFixed(0)}%</span></p>

    <p><strong>c) Anggaran Prestasi BEM (Tekanan Statik &amp; Kuasa Elektrik):</strong><br/>
      Daya Tujahan Paksi (T) = <span class="mono">${m.totalThrustN.toFixed(3)} N</span> &nbsp;→&nbsp;
      ΔP_s = T / A_annulus = <span class="mono">${m.staticPressurePa.toFixed(1)} Pa (${m.staticPressureMmH2O.toFixed(2)} mmH₂O)</span><br/>
      Kuasa Aci (P_shaft) = <span class="mono">${m.shaftPowerW.toFixed(2)} W</span> &nbsp;→&nbsp; Anggaran Kuasa Elektrik (η_motor ≈ 45%) = <span class="mono">${m.powerElecW.toFixed(2)} W</span></p>

    <p><strong>d) Anggaran Aeroakustik (BPF &amp; Tahap Tekanan Bunyi @ 1 meter):</strong><br/>
      f_BPF = (Z · N) / 60 = (${p.blades} × ${p.rpm}) / 60 = <span class="mono">${m.bpfHz.toFixed(0)} Hz</span><br/>
      L_p = L_asas (${m.lpBase.toFixed(1)}) + ΔL_sweep (${fmtSigned(m.dLSweep)}) + ΔL_tip (${fmtSigned(m.dLTip)}) + ΔL_stator (${fmtSigned(m.dLStator)}) + ΔL_stall (${fmtSigned(m.dLStall)}) = <span class="mono">${m.splDba.toFixed(1)} dBA [${noiseStatus}]</span></p>

    <p><strong>e) Imbangan Haba &amp; Anggaran Suhu Cip (${m.heatsinkLabel}):</strong><br/>
      Q_req = Q_heat / (ρ · c_p · ΔT_had) = ${p.heatLoadW} / (1.184 × 1007 × ${p.deltaTAir}) = <span class="mono">${m.reqFlowCFM.toFixed(1)} CFM</span> &nbsp;|&nbsp; Margin = <span class="mono">${m.thermalMarginPct >= 0 ? '+' : ''}${m.thermalMarginPct.toFixed(0)}%</span><br/>
      R_th,eff = R_cond + R_conv(V_z) = ${m.rCond.toFixed(2)} + ${m.rConvEff.toFixed(2)} = <span class="mono">${m.rThEff.toFixed(2)} °C/W</span> &nbsp;|&nbsp; ΔT_udara,sebenar = <span class="mono">${m.actualDeltaTAir.toFixed(1)} °C</span><br/>
      T_cip = T_amb + ΔT_udara,sebenar + (Q_heat × R_th,eff) = ${p.ambientTemp} + ${m.actualDeltaTAir.toFixed(1)} + (${p.heatLoadW} × ${m.rThEff.toFixed(2)}) = <span class="mono">${m.chipTempC.toFixed(1)} °C [${chipStatus}]</span></p>
  </div>

  <h2>3. Rumusan Diagnostik &amp; Semakan Fizikal</h2>
  ${diagHTML}

  <h2>4. Andaian Fizikal, Model Matematik &amp; Limitasi (Nota Pembelajaran Kendiri)</h2>
  <div class="study-box">
    <h3>4.1 Model Aerodinamik BEM &amp; Regim Low-Reynolds (Re &lt; 10⁵)</h3>
    <ul>
      <li><strong>Sifat Udara Malar:</strong> Ketumpatan ρ = 1.184 kg/m³, kelikatan μ = 1.849×10⁻⁵ Pa·s, dan muatan haba tentu c_p = 1007 J/(kg·K) diandaikan malar pada suhu ~25°C.</li>
      <li><strong>Integrasi Elemen Bilah (10 Segmen):</strong> Pekali angkatan menggunakan teori aerofoil nipis dengan pembetulan kaskad (<em>cascade solidity factor</em>) bagi bilah rapat, manakala seretan memasukkan komponen geseran kelikatan Low-Re serta penalti <em>thin-airfoil stall</em> apabila α &gt; 10.5°.</li>
      <li><strong>Kerugian Hujung &amp; Motor:</strong> Kebocoran pusaran hujung dimodelkan melalui kecekapan <em>tip clearance</em> (atau 96% jika Barrier Ring diaktifkan). Kuasa elektrik mengandaikan kecekapan motor BLDC mikro η_motor ≈ 45%.</li>
    </ul>

    <h3>4.2 Model Rangkaian Rintangan Haba Cip &amp; Limitasi Utama</h3>
    <ul>
      <li><strong>Persamaan Asas:</strong> T_cip = T_amb + ΔT_udara,sebenar + Q_heat · [R_cond + R_conv,ref · (V_ref / V_z)⁰·⁶], dengan V_ref = 3.0 m/s.</li>
      <li><strong>Limitasi 1 (Eksponen 0.6):</strong> Eksponen 0.6 ialah purata empirikal bagi aliran peralihan (antara laminar Re⁰·⁵ dan gelora Re⁰·⁸). Pada halaju terlalu rendah atau terlalu tinggi, ralat ramalan boleh meningkat.</li>
      <li><strong>Limitasi 2 (V_z → 0):</strong> Formula ini tidak merangkumi olakan semula jadi (<em>natural convection</em>) dan sinaran apabila kipas berhenti.</li>
      <li><strong>Limitasi 3 (Kecekapan Sirip η_f):</strong> Pada halaju udara yang sangat tinggi, peningkatan pekali olakan <em>h</em> akan menurunkan kecekapan hujung sirip—menyebabkan penurunan suhu sebenar mula mendatar (<em>diminishing returns</em>).</li>
      <li><strong>Limitasi 4 (Airflow Bypass &amp; Zon Mati Hab):</strong> Model mengandaikan aliran seragam menembusi seluruh sirip. Dalam simulasi CFD sebenar, wujud <em>hub dead zone</em> di belakang hab rotor dan kebocoran udara ke tepi (<em>bypass</em>) jika tekanan statik kipas rendah.</li>
    </ul>

    <h3>4.3 Model Aeroakustik Semi-Empirikal (Anggaran Relatif dBA @ 1m)</h3>
    <ul>
      <li><strong>Skala Halaju Hujung (U_tip⁵):</strong> Mengikut teori hingar dipol kelajuan rendah (<em>Ffowcs Williams–Hawkings</em>), kuasa bunyi berkadar dengan U_tip⁵ (kenaikan 50·log₁₀(U_tip/U_ref)). Nilai ini ialah anggaran relatif untuk membandingkan kesan geometri, bukan pengganti simulasi akustik penuh (CAA).</li>
      <li><strong>Kesan Sapuan Bilah (Spanwise Phase Cancellation):</strong> Bilah melengkung (<em>Forward / Progressive Sweep</em>) menyebabkan bahagian pangkal, tengah, dan hujung bilah melintasi pusaran udara pada masa berbeza—melemahkan denyutan tekanan tajam (pengurangan sekitar −2 hingga −3.5 dBA pada nisbah sweep/span optimum 15%–30%).</li>
      <li><strong>Interaksi Rotor–Stator (Syarat Coprime):</strong> Jika bilangan bilah (Z) dan topang stator (S) berkongsi faktor sepunya (bukan <em>coprime</em>, contohnya Z=8, S=4), semua bilah melintasi topang serentak lalu menghasilkan penalti hingar tonal (+4.0 dBA).</li>
    </ul>
  </div>

  <h2>5. Panduan Persediaan Simulasi CFD (SolidWorks Flow Simulation / ANSYS)</h2>
  <ul>
    <li><strong>Import Geometri (.STEP):</strong> Pastikan unit ditetapkan kepada <strong>Milimeter (mm)</strong>. Himpunkan fail <em>Rotor.step</em>, <em>Shroud.step</em>, dan model <em>Heatsink</em> piawai (pemboleh ubah dimalarkan) secara sepaksi pada paksi-Z.</li>
    <li><strong>Rotating Region (MRF / Local Region):</strong> Bina silinder <em>Rotating Region</em> merangkumi keseluruhan rotor (jejari sedikit kecil daripada dinding dalam shroud). Tetapkan halaju sudut tepat <strong>ω = ${m.omega.toFixed(2)} rad/s</strong> (${p.rpm} RPM) mengelilingi <strong>Paksi-Z</strong>.</li>
    <li><strong>Syarat Sempadan &amp; Haba (Conjugate Heat Transfer):</strong> Tetapkan <em>Environment Pressure</em> (101,325 Pa, ${p.ambientTemp}°C) pada ruang luar. Aktifkan <em>Heat Conduction in Solids</em>, letakkan <em>Volume Heat Source</em> bernilai <strong>${p.heatLoadW} W</strong> pada blok cip silikon, dan tetapkan <em>Contact Resistance</em> (TIM) antara cip dengan tapak heatsink.</li>
    <li><strong>Kehalusan Jaringan (Local Mesh Refinement):</strong> Kelegaan hujung anda ialah <strong>${p.tipClearance.toFixed(1)} mm</strong>. Letakkan <em>local mesh</em> dengan saiz sel ≤ <strong>${minCellMm} mm</strong> di zon jurang hujung supaya <em>tip leakage vortex</em> dapat dikira dengan tepat.</li>
    <li><strong>Model Gelora (Low-Re Flow):</strong> Oleh kerana <em>Re</em> = ${Math.round(m.reMid).toLocaleString()} (&lt; 10⁵), aktifkan mod <strong>Laminar and Turbulent</strong> (dalam SWFS) atau model <strong>k-ω SST</strong> (dalam ANSYS Fluent).</li>
  </ul>

  <h2>6. Jadual Pengesahan &amp; Analisis Ralat (Analitikal vs Simulasi CFD)</h2>
  <table>
    <tr>
      <th>Parameter Prestasi</th>
      <th>Anggaran Aplikasi (Analitikal / BEM)</th>
      <th>Keputusan Simulasi CFD</th>
      <th>Perbezaan (%) &amp; Punca Fizikal</th>
    </tr>
    <tr><td>Kadar Aliran Isipadu (CFM)</td><td>${m.flowCFM.toFixed(1)} CFM</td><td></td><td></td></tr>
    <tr><td>Tekanan Statik Purata (Pa / mmH₂O)</td><td>${m.staticPressurePa.toFixed(1)} Pa (${m.staticPressureMmH2O.toFixed(2)} mmH₂O)</td><td></td><td></td></tr>
    <tr><td>Kuasa Aci / Tork Aerodinamik (W)</td><td>${m.shaftPowerW.toFixed(2)} W</td><td></td><td></td></tr>
    <tr><td>Suhu Maksimum Cip (°C)</td><td>${m.chipTempC.toFixed(1)} °C</td><td></td><td></td></tr>
    <tr><td>Anggaran Hingar / Pemerhatian Pusaran</td><td>${m.splDba.toFixed(1)} dBA (BPF ${m.bpfHz.toFixed(0)} Hz)</td><td></td><td></td></tr>
  </table>
</body>
</html>`;
}

export function downloadHTMLReport(p, sp, m) {
  const html = buildHTMLReport(p, sp, m);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan_CFD_${p.frameSize}x${p.frameDepth}mm_${p.blades}B_${p.rpm}rpm.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadTextFile(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function initParamExporter() {
  const buttons = [
    { id: 'btnExportBladeSTEP', prefix: 'Bilah', label: 'STEP (Satu Bilah)' },
    { id: 'btnExportRotorSTEP', prefix: 'Rotor', label: 'STEP (Rotor Lengkap)' },
    { id: 'btnExportBladeSTL',  prefix: 'Bilah', label: 'STL (Satu Bilah)' },
    { id: 'btnExportRotorSTL',  prefix: 'Rotor', label: 'STL (Rotor Lengkap)' },
    { id: 'btnExportBladeOBJ',  prefix: 'Bilah', label: 'OBJ (Satu Bilah)' },
    { id: 'btnExportRotorOBJ',  prefix: 'Rotor', label: 'OBJ (Rotor Lengkap)' }
  ];

  buttons.forEach(({ id, prefix, label }) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        const size = getVal('selFrameSize', '120');
        const depth = getVal('selFrameDepth', '25');
        const blades = getVal('inpBlades', '7');
        const rpm = getVal('inpRPM', '1800');
        const filename = `${prefix}_${size}x${depth}mm_${blades}B_${rpm}rpm_Params.txt`;
        setTimeout(() => downloadTextFile(buildReportText(label), filename), 300);
      });
    }
  });
}
