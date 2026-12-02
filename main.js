// Konduktor utama: 2-Workspace + BEM + Aeroakustik (dBA) + Haba Cip + Auto-Skala Geometri
import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';

import { PRESETS } from './presets.js';
import { getGlobalMetrics } from './aeroMath.js';
import { createViewer } from './viewer3D.js';
import { rebuildFan3D } from './fanBuilder.js';
import { rebuildShroud3D, gcd } from './shroudBuilder.js';
import { drawCharts2D } from './charts2D.js';
import { buildReportText, downloadHTMLReport, initParamExporter } from './paramExporter.js';

const $ = (id) => document.getElementById(id);
const viewer = createViewer($('canvasWrap'));

let activeWorkspace = 'rotor';
let lockedPhi = 0.30;
let prevFrameSize = 120;
let scaleNoteTimer = null;

function readParams() {
  return {
    frameSize: Number($('selFrameSize').value),
    frameDepth: Number($('selFrameDepth').value),
    tipClearance: Number($('inpTipClearance').value),
    hubRatio: Number($('inpHubRatio').value),
    blades: Number($('inpBlades').value),
    rpm: Number($('inpRPM').value),
    targetVz: Number($('inpVz').value),
    autoTwist: $('chkAutoTwist').checked,
    aoa: Number($('inpAoA').value),
    rootTwist: Number($('inpRootTwist').value),
    tipTwist: Number($('inpTipTwist').value),
    rootChord: Number($('inpRootChord').value),
    taper: Number($('inpTaper').value),
    midBulge: Number($('inpMidBulge').value),
    sweepMode: $('selSweepMode').value,
    sweepAmp: Number($('inpSweepAmp').value),
    camberRoot: Number($('inpCamberRoot').value),
    camberTip: Number($('inpCamberTip').value),
    thickRoot: Number($('inpThickRoot').value),
    thickTip: Number($('inpThickTip').value),
    teMin: Number($('inpTEMin').value),
    barrierRing: $('chkBarrierRing').checked,
    ringThick: Number($('inpRingThick').value),
    shaftBore: Number($('inpShaftBore').value),
    heatsinkType: $('selHeatsink').value,
    heatLoadW: Number($('inpHeatLoad').value),
    deltaTAir: Number($('inpDeltaT').value),
    ambientTemp: Number($('inpAmbient').value)
  };
}

function readShroudParams() {
  return {
    frameMode: $('selFrameMode').value,
    strutCount: Number($('inpStrutCount').value),
    strutSweepDeg: Number($('inpStrutSweep').value),
    strutWidth: Number($('inpStrutWidth').value),
    strutDepth: Number($('inpStrutDepth').value),
    showGhostRotor: $('chkGhostRotor').checked
  };
}

function syncLabels(p) {
  $('valTipClearance').textContent = `${p.tipClearance.toFixed(1)} mm`;
  $('valHubRatio').textContent = p.hubRatio.toFixed(2);
  $('valBlades').textContent = p.blades;
  $('valRPM').textContent = `${p.rpm} rpm`;
  $('valVz').textContent = `${p.targetVz.toFixed(1)} m/s`;
  $('valAoA').textContent = `${p.aoa.toFixed(1)}°`;
  $('valRootTwist').textContent = `${p.rootTwist}°`;
  $('valTipTwist').textContent = `${p.tipTwist}°`;
  $('valRootChord').textContent = `${p.rootChord} mm`;
  $('valTaper').textContent = `${p.taper.toFixed(2)} x`;
  $('valMidBulge').textContent = `${p.midBulge.toFixed(2)} x`;
  $('valSweepAmp').textContent = `${p.sweepAmp} mm`;
  $('valCamberRoot').textContent = `${p.camberRoot.toFixed(1)}%`;
  $('valCamberTip').textContent = `${p.camberTip.toFixed(1)}%`;
  $('valThickRoot').textContent = `${p.thickRoot.toFixed(1)}%`;
  $('valThickTip').textContent = `${p.thickTip.toFixed(1)}%`;
  $('valTEMin').textContent = `${p.teMin.toFixed(1)} mm`;
  $('valShaftBore').textContent = `${p.shaftBore.toFixed(1)} mm`;
  $('valRingThick').textContent = `${p.ringThick.toFixed(1)} mm`;
  $('valHeatLoad').textContent = `${p.heatLoadW} W`;
  $('valDeltaT').textContent = `${p.deltaTAir} °C`;
  $('valAmbient').textContent = `${p.ambientTemp} °C`;

  $('wrapAoA').classList.toggle('hidden', !p.autoTwist);
  $('wrapManualTwist').classList.toggle('hidden', p.autoTwist);
  $('wrapRingThick').classList.toggle('hidden', !p.barrierRing);
  $('badgeMode').textContent = p.autoTwist ? 'FREE VORTEX' : 'MANUAL TWIST';
}

function renderDiagnostics(diags) {
  const box = $('diagBox');
  if (!diags || diags.length === 0) {
    box.className = 'rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[10.5px] leading-snug text-emerald-800 font-semibold';
    box.innerHTML = '✓ Reka Bentuk Seimbang (Dalam Julat Fizikal)';
    return;
  }

  const hasError = diags.some((d) => d.level === 'error');
  box.className = hasError
    ? 'rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[10.5px] leading-snug text-rose-800 space-y-1'
    : 'rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[10.5px] leading-snug text-amber-800 space-y-1';

  const top = [...diags]
    .sort((a, b) => (a.level === 'error' ? -1 : 1) - (b.level === 'error' ? -1 : 1))
    .slice(0, 3);

  box.innerHTML = top
    .map((d) => `<div class="font-semibold">${d.level === 'error' ? '⛔' : '⚠'} ${d.text}</div>`)
    .join('');
}

function updateAll() {
  const p = readParams();
  const sp = readShroudParams();
  const isShroud = activeWorkspace === 'shroud';

  syncLabels(p);

  const m = getGlobalMetrics(p, sp);
  $('clampWarn').classList.toggle('hidden', !m.anyClamped);
  renderDiagnostics(m.diagnostics);

  // Kemas kini panel metrik
  $('outDiameter').textContent = `${m.diameterMm.toFixed(1)} mm`;
  $('outFlowCFM').textContent = `${m.flowCFM.toFixed(1)} CFM`;
  $('outStaticP').textContent = `${m.staticPressureMmH2O.toFixed(2)} mmH₂O (${m.staticPressurePa.toFixed(0)} Pa)`;
  $('outPowerW').textContent = `${m.powerElecW.toFixed(2)} W`;

  const phiEl = $('outPhi');
  phiEl.textContent = m.phi.toFixed(2);
  phiEl.className = (m.phi >= 0.20 && m.phi <= 0.35)
    ? 'font-bold text-emerald-400'
    : (m.phi > 0.45 || m.phi < 0.15 ? 'font-bold text-rose-400' : 'font-bold text-amber-300');

  $('outTipSpeed').textContent = `${m.uTip.toFixed(1)} m/s`;
  $('outReMid').textContent = `${Math.round(m.reMid).toLocaleString()}`;
  $('outBPF').textContent = `${m.bpfHz.toFixed(0)} Hz`;

  const noiseEl = $('outNoiseDBA');
  noiseEl.textContent = `${m.splDba.toFixed(1)} dBA`;
  noiseEl.className = m.splDba < 25
    ? 'font-bold text-emerald-400'
    : (m.splDba <= 35 ? 'font-bold text-amber-300' : 'font-bold text-rose-400');

  $('outSolidity').textContent = `${(m.solidityMid * 100).toFixed(0)}%`;
  $('outTwistRange').textContent = `${m.rootTwist.toFixed(0)}° → ${m.tipTwist.toFixed(0)}°`;
  $('outReqFlow').textContent = `${m.reqFlowCFM.toFixed(1)} CFM`;

  const marginEl = $('outThermalMargin');
  marginEl.textContent = `${m.thermalMarginPct >= 0 ? '+' : ''}${m.thermalMarginPct.toFixed(0)}%`;
  marginEl.className = m.thermalMarginPct >= 0 ? 'font-bold text-emerald-400' : 'font-bold text-rose-400';

  const chipEl = $('outChipTemp');
  chipEl.textContent = `${m.chipTempC.toFixed(1)} °C`;
  chipEl.className = m.chipTempC < 80
    ? 'font-bold text-emerald-400'
    : (m.chipTempC <= 95 ? 'font-bold text-amber-300' : 'font-bold text-rose-400');

  // Kemas kini label Workspace 2 (Shroud & Stator)
  $('valStrutCount').textContent = sp.strutCount;
  $('valStrutSweep').textContent = `${sp.strutSweepDeg}°`;
  $('valStrutWidth').textContent = `${sp.strutWidth.toFixed(1)} mm`;
  $('valStrutDepth').textContent = `${sp.strutDepth.toFixed(1)} mm`;
  $('wrapStatorControls').classList.toggle('hidden', sp.frameMode === 'gpu');

  const isNotCoprime = sp.frameMode !== 'gpu' && gcd(p.blades, sp.strutCount) > 1;
  $('coprimeWarn').classList.toggle('hidden', !isNotCoprime);

  $('syncFrame').textContent = `${p.frameSize}×${p.frameDepth}`;
  $('syncBore').textContent = `${(m.diameterMm + 2 * p.tipClearance).toFixed(1)} mm`;
  $('syncGap').textContent = `${p.tipClearance.toFixed(1)} mm`;
  $('syncBlades').textContent = p.blades;

  // Kemas kini 3D Rotor & Shroud
  rebuildFan3D(p, viewer, {
    showRibs: !isShroud && $('chkRibs').checked,
    showFrame: false,
    showAxis: $('chkAxis').checked
  });
  viewer.rotorGroup.visible = !isShroud || sp.showGhostRotor;

  rebuildShroud3D(p, sp, viewer, {
    visible: isShroud || $('chkFrame').checked,
    solidMode: isShroud
  });

  // Kemas kini graf 2D
  const stationU = Number($('selStation').value);
  drawCharts2D(p, stationU, $('canvasAirfoil'), $('canvasTriangle'), $('stationBadge'));
}

// --- Auto-Skala Geometri Apabila Saiz Bingkai Ditukar Secara Manual ---
$('selFrameSize').addEventListener('change', () => {
  const newSize = Number($('selFrameSize').value);
  if (newSize === prevFrameSize) return;

  const k = newSize / prevFrameSize;
  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

  // Skalakan geometri bilah & topang sahaja (RPM, Vz, Bilah & Beban Haba dikekalkan untuk pengajaran fizik)
  const newChord = Math.round(clamp(Number($('inpRootChord').value) * k, 8, 45));
  const newSweep = Math.round(clamp(Number($('inpSweepAmp').value) * k, 0, 22));
  const newStrutW = (Math.round(clamp(Number($('inpStrutWidth').value) * k, 2.0, 6.0) * 5) / 5).toFixed(1);

  $('inpRootChord').value = newChord;
  $('inpSweepAmp').value = newSweep;
  $('inpStrutWidth').value = newStrutW;
  prevFrameSize = newSize;

  // Papar notifikasi ringkas kepada pelajar
  const note = $('scaleNote');
  note.textContent = `ℹ Kord (${newChord}mm), sapuan (${newSweep}mm) & topang diskalakan automatik mengikut bingkai ${newSize}mm.`;
  note.classList.remove('hidden');
  clearTimeout(scaleNoteTimer);
  scaleNoteTimer = setTimeout(() => note.classList.add('hidden'), 5500);

  viewer.setCameraView('iso', newSize / 2);
});

// --- Muat Turun Fail & Enjin CAD (.STEP) ---
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBaseName(prefix) {
  const p = readParams();
  return `${prefix}_${p.frameSize}x${p.frameDepth}mm_${p.blades}B_${p.rpm}rpm`;
}

let cadWorker = null;
function setStepBusy(busy, msg = '') {
  $('btnExportBladeSTEP').disabled = busy;
  $('btnExportRotorSTEP').disabled = busy;
  $('btnExportShroudSTEP').disabled = busy;
  $('cadStatus').textContent = msg;
  $('cadStatus').classList.toggle('hidden', !msg || activeWorkspace !== 'rotor');
  $('shroudCadStatus').textContent = msg;
  $('shroudCadStatus').classList.toggle('hidden', !msg || activeWorkspace !== 'shroud');
}

function requestSTEP(mode, prefix) {
  if (!cadWorker) {
    cadWorker = new Worker(new URL('./cad.worker.js', import.meta.url), { type: 'module' });
  }
  const baseName = getBaseName(prefix);
  setStepBusy(true, 'Memulakan enjin CAD...');
  cadWorker.onmessage = (e) => {
    const { type, message, buffer } = e.data;
    if (type === 'progress') setStepBusy(true, message);
    else if (type === 'done') {
      downloadBlob(new Blob([buffer], { type: 'application/step' }), `${baseName}.step`);
      setStepBusy(false);
    } else if (type === 'error') {
      alert('Ralat menjana STEP: ' + message);
      setStepBusy(false);
    }
  };
  cadWorker.postMessage({ mode, params: readParams(), shroudParams: readShroudParams() });
}

// --- Penukar Workspace (Tab) ---
function switchWorkspace(ws) {
  activeWorkspace = ws;
  const isRotor = ws === 'rotor';
  $('wsRotor').classList.toggle('hidden', !isRotor);
  $('wsShroud').classList.toggle('hidden', isRotor);
  $('wsShroud').classList.toggle('flex', !isRotor);

  $('tabRotor').className = isRotor
    ? 'rounded-lg bg-white py-1.5 text-xs font-extrabold text-sky-700 shadow-sm'
    : 'rounded-lg py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900';
  $('tabShroud').className = !isRotor
    ? 'rounded-lg bg-white py-1.5 text-xs font-extrabold text-sky-700 shadow-sm'
    : 'rounded-lg py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900';

  updateAll();
}

$('tabRotor').addEventListener('click', () => switchWorkspace('rotor'));
$('tabShroud').addEventListener('click', () => switchWorkspace('shroud'));

// --- Logik Kunci Nisbah Aliran (Hukum Afiniti Q ∝ N) ---
$('chkLockPhi').addEventListener('change', () => {
  if ($('chkLockPhi').checked) {
    const m = getGlobalMetrics(readParams(), readShroudParams());
    lockedPhi = m.phi > 0.05 ? m.phi : 0.28;
  }
});

$('inpRPM').addEventListener('input', () => {
  if ($('chkLockPhi').checked) {
    const p = readParams();
    const m = getGlobalMetrics(p, readShroudParams());
    const newVz = Math.min(Number($('inpVz').max), Math.max(Number($('inpVz').min), lockedPhi * m.uTip));
    $('inpVz').value = newVz.toFixed(1);
  }
});

$('inpVz').addEventListener('input', () => {
  if ($('chkLockPhi').checked) {
    const m = getGlobalMetrics(readParams(), readShroudParams());
    lockedPhi = m.phi;
  }
});

// --- Event Listeners ---
let debounceTimer;
function scheduleUpdate() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updateAll, 25);
}

document.querySelectorAll('input, select').forEach((el) => {
  el.addEventListener('input', scheduleUpdate);
  el.addEventListener('change', scheduleUpdate);
});

function applyPreset(key) {
  const pr = PRESETS[key];
  if (!pr) return;
  const v = pr.values;

  // Kemas kini kad keterangan & sorotan butang aktif
  $('presetTitle').textContent = pr.title;
  $('presetCat').textContent = pr.category;
  $('presetNote').textContent = pr.note;
  $('scaleNote').classList.add('hidden');

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const active = btn.dataset.preset === key;
    btn.className = active
      ? 'preset-btn rounded-lg border border-sky-500 bg-sky-600 px-2 py-1.5 text-[11px] font-bold text-white shadow-sm'
      : 'preset-btn rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:border-sky-400 hover:bg-sky-50';
  });

  $('selFrameSize').value = v.frameSize;
  prevFrameSize = v.frameSize;
  $('selFrameDepth').value = v.frameDepth;
  $('inpTipClearance').value = v.tipClearance;
  $('inpHubRatio').value = v.hubRatio;
  $('inpBlades').value = v.blades;
  $('inpRPM').value = v.rpm;
  $('inpVz').value = v.targetVz;
  $('chkAutoTwist').checked = v.autoTwist;
  $('inpAoA').value = v.aoa;
  $('inpRootTwist').value = v.rootTwist;
  $('inpTipTwist').value = v.tipTwist;
  $('inpRootChord').value = v.rootChord;
  $('inpTaper').value = v.taper;
  $('inpMidBulge').value = v.midBulge;
  $('selSweepMode').value = v.sweepMode;
  $('inpSweepAmp').value = v.sweepAmp;
  $('inpCamberRoot').value = v.camberRoot;
  $('inpCamberTip').value = v.camberTip;
  $('inpThickRoot').value = v.thickRoot;
  $('inpThickTip').value = v.thickTip;
  $('inpTEMin').value = v.teMin;
  $('chkBarrierRing').checked = v.barrierRing;
  $('inpRingThick').value = v.ringThick;
  $('inpShaftBore').value = v.shaftBore;

  // Segerakkan penyejuk, beban haba & suhu bilik mengikut kategori pratetap
  $('selHeatsink').value = v.heatsinkType || 'stock';
  $('inpHeatLoad').value = v.heatLoadW;
  $('inpDeltaT').value = v.deltaTAir;
  $('inpAmbient').value = v.ambientTemp ?? 28;

  // Segerakkan lebar topang mengikut saiz pratetap
  $('inpStrutWidth').value = (Math.round(Math.min(6.0, Math.max(2.0, 3.4 * (v.frameSize / 120))) * 5) / 5).toFixed(1);

  const m = getGlobalMetrics(readParams(), readShroudParams());
  lockedPhi = m.phi > 0.05 ? m.phi : 0.28;

  updateAll();
  viewer.setCameraView('iso', v.frameSize / 2);
}

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

document.querySelectorAll('.view-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = readParams();
    viewer.setCameraView(btn.dataset.view, p.frameSize / 2);
  });
});

// Butang Eksport CAD & Mesh (Rotor)
$('btnExportBladeSTEP').addEventListener('click', () => requestSTEP('blade', 'Bilah'));
$('btnExportRotorSTEP').addEventListener('click', () => requestSTEP('rotor', 'Rotor'));

$('btnExportBladeSTL').addEventListener('click', () => {
  viewer.singleBladeGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.singleBladeGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('Bilah')}.stl`);
});
$('btnExportRotorSTL').addEventListener('click', () => {
  viewer.rotorGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.rotorGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('Rotor')}.stl`);
});
$('btnExportBladeOBJ').addEventListener('click', () => {
  viewer.singleBladeGroup.updateMatrixWorld(true);
  const txt = new OBJExporter().parse(viewer.singleBladeGroup);
  downloadBlob(new Blob([txt], { type: 'text/plain' }), `${getBaseName('Bilah')}.obj`);
});
$('btnExportRotorOBJ').addEventListener('click', () => {
  viewer.rotorGroup.updateMatrixWorld(true);
  const txt = new OBJExporter().parse(viewer.rotorGroup);
  downloadBlob(new Blob([txt], { type: 'text/plain' }), `${getBaseName('Rotor')}.obj`);
});

// Butang Eksport CAD & Mesh (Shroud / Stator)
$('btnExportShroudSTEP').addEventListener('click', () => requestSTEP('shroud', 'Shroud'));
$('btnExportShroudSTL').addEventListener('click', () => {
  viewer.frameVisualGroup.updateMatrixWorld(true);
  const bin = new STLExporter().parse(viewer.frameVisualGroup, { binary: true });
  downloadBlob(new Blob([bin], { type: 'model/stl' }), `${getBaseName('Shroud')}.stl`);
});

// Butang Laporan Kejuruteraan & CFD (.html)
$('btnDownloadHTMLReport').addEventListener('click', () => {
  const p = readParams();
  const sp = readShroudParams();
  const m = getGlobalMetrics(p, sp);
  downloadHTMLReport(p, sp, m);
});

// Modal Rekod Parameter (.txt)
$('btnSWFSSheet').addEventListener('click', () => {
  $('swfsContent').textContent = buildReportText('Rekod Parameter & Panduan SWFS/SLA');
  $('swfsModal').classList.remove('hidden');
  $('swfsModal').classList.add('flex');
});
$('btnCloseModal').addEventListener('click', () => {
  $('swfsModal').classList.add('hidden');
  $('swfsModal').classList.remove('flex');
});
$('btnCopySWFS').addEventListener('click', () => {
  navigator.clipboard.writeText($('swfsContent').textContent);
  $('btnCopySWFS').textContent = 'Disalin!';
  setTimeout(() => ($('btnCopySWFS').textContent = 'Salin Teks'), 1500);
});
$('btnDownloadSWFS').addEventListener('click', () => {
  downloadBlob(new Blob([$('swfsContent').textContent], { type: 'text/plain;charset=utf-8' }), `${getBaseName('Rotor')}_Params.txt`);
});

// Aktifkan plugin auto-muat turun _Params.txt
initParamExporter();

// Loop Animasi
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if ($('chkSpin').checked) {
    const rpm = Number($('inpRPM').value);
    const omega = (2 * Math.PI * rpm) / 60;
    viewer.rotorGroup.rotation.z += omega * dt * 0.04;
  }
  viewer.controls.update();
  viewer.renderer.render(viewer.scene, viewer.camera);
}

// Mulakan dengan pratetap Hybrid 120mm
applyPreset('noctua120');
animate();
