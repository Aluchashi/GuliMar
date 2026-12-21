/* Position and size the complete touch panel. */
(() => {
  'use strict';
  const KEY = 'gulimar_control_layout_v2';
  const controls = [...document.querySelectorAll('#touch .tjoy, #touch .tbtn')];
  const labels = { 'joy-move': 'চলার জয়স্টিক', 'joy-aim': 'নিশানার জয়স্টিক', 'btn-melee': 'লাঠির আইকন', 'btn-nade': 'বোমার আইকন' };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  let layout = {};
  try {
    const current = localStorage.getItem(KEY);
    if (current) layout = JSON.parse(current) || {};
    else {
      layout = JSON.parse(localStorage.getItem('gulimar_control_layout_v1') || '{}') || {};
      [layout[2], layout[3]] = [layout[3], layout[2]];
      localStorage.setItem(KEY, JSON.stringify(layout));
    }
  } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch (_) {} };
  function apply() {
    const unit = Math.min(innerWidth, innerHeight);
    controls.forEach((el, i) => {
      const p = layout[i];
      if (!p || !Number.isFinite(p.x + p.y + p.size + p.ratio)) {
        ['position','left','top','right','bottom','width','height','margin'].forEach(k => el.style[k] = '');
        return;
      }
      const w = clamp(p.size * unit, 28, innerWidth * .45);
      const h = Math.min(w * p.ratio, innerHeight * .65);
      Object.assign(el.style, {
        position: 'fixed', left: clamp(p.x * innerWidth - w / 2, 0, innerWidth - w) + 'px',
        top: clamp(p.y * innerHeight - h / 2, 0, innerHeight - h) + 'px',
        right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px', margin: '0'
      });
    });
  }
  function read(i) {
    const r = controls[i].getBoundingClientRect();
    return { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight,
      size: r.width / Math.min(innerWidth, innerHeight), ratio: r.height / r.width || 1 };
  }
  apply();
  window.addEventListener('resize', apply);
  let editor = null, selected = 0, drag = null, onClose = null;
  function select(i) {
    selected = i;
    if (!editor) return;
    editor.querySelector('select').value = String(i);
    editor.querySelector('input').value = String(Math.round((layout[i] || read(i)).size * 100));
    controls.forEach((el, n) => el.classList.toggle('editor-selected', n === i));
  }
  function close() {
    if (!editor) return;
    editor.remove(); editor = null; drag = null;
    document.body.classList.remove('editing-controls');
    controls.forEach(el => el.classList.remove('editor-selected'));
    if (onClose) onClose();
  }
  document.addEventListener('pointerdown', e => {
    if (!editor) return;
    const i = controls.findIndex(el => el === e.target || el.contains(e.target));
    if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    select(i);
    const p = layout[i] || (layout[i] = read(i));
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: p.x, py: p.y };
    try { controls[i].setPointerCapture(e.pointerId); } catch (_) {}
  }, true);
  document.addEventListener('pointermove', e => {
    if (!editor || !drag || drag.id !== e.pointerId) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const p = layout[selected];
    p.x = clamp(drag.px + (e.clientX - drag.x) / innerWidth, 0, 1);
    p.y = clamp(drag.py + (e.clientY - drag.y) / innerHeight, 0, 1);
    apply();
  }, true);
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    e.stopImmediatePropagation(); drag = null; save();
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  window.GuliControlLayout = {
    open(callback) {
      if (editor) return;
      onClose = callback;
      document.body.classList.add('editing-controls');
      editor = document.createElement('div');
      editor.className = 'control-editor';
      editor.innerHTML = `<div class="editor-panel">
        <span>কন্ট্রোল টেনে সরাও</span>
        <select aria-label="কন্ট্রোল বেছে নাও"></select>
        <label>আকার <input type="range" min="4" max="45" aria-label="আকার"></label>
        <button type="button" class="editor-reset">আগের অবস্থায়</button>
        <button type="button" class="editor-done">শেষ</button>
      </div>`;
      document.body.appendChild(editor);
      const sel = editor.querySelector('select');
      controls.forEach((el, i) => {
        const o = document.createElement('option');
        o.value = String(i); o.textContent = labels[el.id] || 'কন্ট্রোল ' + (i + 1); sel.appendChild(o);
      });
      sel.addEventListener('change', () => select(Number(sel.value)));
      editor.querySelector('input').addEventListener('input', e => {
        const p = layout[selected] || (layout[selected] = read(selected));
        p.size = Number(e.target.value) / 100; apply(); save();
      });
      editor.querySelector('.editor-reset').addEventListener('click', () => { layout = {}; apply(); save(); select(0); });
      editor.querySelector('.editor-done').addEventListener('click', close);
      select(0);
    }
  };
})();
