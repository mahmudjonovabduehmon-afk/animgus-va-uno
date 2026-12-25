// Interactive mini-game tasks for Robo Sus (Among Us–style authentic tasks).

function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}

export function openTaskModal(overlay, taskType, title, t, onComplete, onClose) {
  const box = el('div', { className: 'rs-task-box' });
  const header = el(
    'div',
    { className: 'rs-task-header' },
    el('b', { textContent: title }),
    el('button', { type: 'button', className: 'rs-close-btn', textContent: '✕', onclick: onClose }),
  );
  const body = el('div', { className: 'rs-task-body' });
  box.append(header, body);
  overlay.replaceChildren(el('div', { className: 'rs-modal-backdrop' }, box));

  const finish = () => {
    body.replaceChildren(el('div', { className: 'rs-task-success', textContent: `✓ ${t('taskDone')}` }));
    setTimeout(() => {
      overlay.replaceChildren();
      onComplete();
    }, 520);
  };

  if (taskType === 'wires') {
    body.append(el('p', { textContent: t('connectWires') }));
    const colors = ['#ff4b5c', '#3d8bff', '#f5c73d', '#34d17a'];
    const rightOrder = [...colors].sort(() => Math.random() - 0.5);
    const grid = el('div', { className: 'rs-wires-grid' });
    const leftCol = el('div', { className: 'rs-wire-col' });
    const rightCol = el('div', { className: 'rs-wire-col' });
    let selected = null;
    const matched = new Set();

    colors.forEach((c) => {
      const btn = el('button', {
        type: 'button',
        className: 'rs-wire-node',
        style: `background:${c}`,
        onclick: () => {
          if (matched.has(c)) return;
          selected = c;
          leftCol.querySelectorAll('.rs-wire-node').forEach((n) => n.classList.remove('selected'));
          btn.classList.add('selected');
        },
      });
      leftCol.append(btn);
    });
    rightOrder.forEach((c) => {
      const btn = el('button', {
        type: 'button',
        className: 'rs-wire-node',
        style: `background:${c}`,
        onclick: () => {
          if (!selected || matched.has(c)) return;
          if (selected === c) {
            matched.add(c);
            btn.classList.add('done');
            leftCol.querySelector('.selected')?.classList.add('done');
            leftCol.querySelector('.selected')?.classList.remove('selected');
            selected = null;
            if (matched.size === colors.length) finish();
          } else {
            selected = null;
            leftCol.querySelectorAll('.rs-wire-node').forEach((n) => n.classList.remove('selected'));
          }
        },
      });
      rightCol.append(btn);
    });
    grid.append(leftCol, el('div', { className: 'rs-wire-mid', textContent: '⇄' }), rightCol);
    body.append(grid);
    return;
  }

  if (taskType === 'swipeCard') {
    const status = el('p', { textContent: t('pressSwipe') });
    let startTime = 0;
    const slider = el('input', {
      type: 'range',
      min: 0,
      max: 100,
      value: 0,
      className: 'rs-swipe-slider',
      onpointerdown: () => { startTime = performance.now(); },
      oninput: () => {
        if (Number(slider.value) >= 98) {
          const dt = performance.now() - startTime;
          if (dt < 260) {
            status.textContent = t('swipeFast');
            slider.value = 0;
          } else if (dt > 1400) {
            status.textContent = t('swipeSlow');
            slider.value = 0;
          } else {
            status.textContent = t('swipeGood');
            slider.disabled = true;
            finish();
          }
        }
      },
      onpointerup: () => {
        if (Number(slider.value) < 98) slider.value = 0;
      },
    });
    const cardVisual = el('div', { className: 'rs-keycard', textContent: 'ID •••• 7420' });
    body.append(status, cardVisual, slider);
    return;
  }

  if (taskType === 'shields') {
    body.append(el('p', { textContent: t('clickShields') }));
    const states = [false, true, false, false, true, false, true];
    const grid = el('div', { className: 'rs-hex-grid' });
    states.forEach((isRed, idx) => {
      const btn = el('button', {
        type: 'button',
        className: `rs-hex ${isRed ? 'red' : 'ok'}`,
        textContent: isRed ? '!' : '✓',
        onclick: () => {
          states[idx] = false;
          btn.className = 'rs-hex ok';
          btn.textContent = '✓';
          if (states.every((s) => !s)) finish();
        },
      });
      grid.append(btn);
    });
    body.append(grid);
    return;
  }

  if (taskType === 'asteroids') {
    let remaining = 6;
    const status = el('p', { textContent: `${t('clickAsteroids')}: ${remaining}` });
    const field = el('div', { className: 'rs-asteroid-field' });
    const spawn = () => {
      if (remaining <= 0) return;
      const rock = el('button', {
        type: 'button',
        className: 'rs-rock',
        textContent: '●',
        style: `left:${10 + Math.random() * 72}%;top:${12 + Math.random() * 68}%`,
        onclick: () => {
          rock.remove();
          remaining--;
          status.textContent = `${t('clickAsteroids')}: ${remaining}`;
          if (remaining <= 0) finish();
          else spawn();
        },
      });
      field.append(rock);
    };
    spawn(); spawn();
    body.append(status, field);
    return;
  }

  if (taskType === 'o2Filter') {
    let remaining = 6;
    const status = el('p', { textContent: `${t('cleanLeaves')}: ${remaining}` });
    const field = el('div', { className: 'rs-asteroid-field rs-o2-field' });
    for (let i = 0; i < 6; i++) {
      const leaf = el('button', {
        type: 'button',
        className: 'rs-leaf',
        textContent: '🍃',
        style: `left:${10 + (i % 3) * 29 + Math.random() * 8}%;top:${18 + Math.floor(i / 3) * 38}%`,
        onclick: () => {
          leaf.remove();
          remaining--;
          status.textContent = `${t('cleanLeaves')}: ${remaining}`;
          if (remaining <= 0) finish();
        },
      });
      field.append(leaf);
    }
    body.append(status, field);
    return;
  }

  if (taskType === 'fuel') {
    body.append(el('p', { textContent: t('holdFuel') }));
    let pct = 0;
    let holding = false;
    const bar = el('div', { className: 'rs-prog-fill', style: 'width:0%' });
    const holdBtn = el('button', {
      type: 'button',
      className: 'rs-action-big',
      textContent: '⛽ HOLD',
      onpointerdown: () => { holding = true; },
      onpointerup: () => { holding = false; },
      onpointerleave: () => { holding = false; },
    });
    const timer = setInterval(() => {
      if (!overlay.contains(box)) { clearInterval(timer); return; }
      if (holding) {
        pct = Math.min(100, pct + 5);
        bar.style.width = `${pct}%`;
        if (pct >= 100) { clearInterval(timer); finish(); }
      }
    }, 60);
    body.append(el('div', { className: 'rs-prog-track' }, bar), holdBtn);
    return;
  }

  if (taskType === 'reactor') {
    const status = el('p', { textContent: t('watchSeq') });
    const seq = [0, 4, 8].map(() => Math.floor(Math.random() * 9));
    let round = 1;
    let inputIdx = 0;
    let locked = true;
    const pad = el('div', { className: 'rs-reactor-pad' });
    const cells = [];

    const playSeq = () => {
      locked = true;
      inputIdx = 0;
      status.textContent = t('watchSeq');
      for (let i = 0; i < round; i++) {
        setTimeout(() => {
          cells[seq[i]].classList.add('lit');
          setTimeout(() => cells[seq[i]].classList.remove('lit'), 320);
        }, 480 * i + 260);
      }
      setTimeout(() => {
        locked = false;
        status.textContent = `${t('repeatSeq')} (${round}/3)`;
      }, 480 * round + 320);
    };

    for (let i = 0; i < 9; i++) {
      const c = el('button', {
        type: 'button',
        className: 'rs-reactor-cell',
        onclick: () => {
          if (locked) return;
          c.classList.add('lit');
          setTimeout(() => c.classList.remove('lit'), 180);
          if (i === seq[inputIdx]) {
            inputIdx++;
            if (inputIdx === round) {
              if (round >= 3) finish();
              else { round++; setTimeout(playSeq, 420); }
            }
          } else {
            playSeq();
          }
        },
      });
      cells.push(c);
      pad.append(c);
    }
    body.append(status, pad);
    playSeq();
    return;
  }

  if (taskType === 'scan') {
    const status = el('p', { textContent: t('scanWait') });
    const bar = el('div', { className: 'rs-prog-fill', style: 'width:0%' });
    body.append(status, el('div', { className: 'rs-scan-ring' }), el('div', { className: 'rs-prog-track' }, bar));
    let pct = 0;
    const timer = setInterval(() => {
      if (!overlay.contains(box)) { clearInterval(timer); return; }
      pct = Math.min(100, pct + 4);
      bar.style.width = `${pct}%`;
      if (pct >= 100) { clearInterval(timer); finish(); }
    }, 90);
    return;
  }

  // Default: download data
  const bar = el('div', { className: 'rs-prog-fill', style: 'width:0%' });
  const startBtn = el('button', {
    type: 'button',
    className: 'rs-action-big',
    textContent: t('downloadStart'),
    onclick: () => {
      startBtn.disabled = true;
      let pct = 0;
      const timer = setInterval(() => {
        if (!overlay.contains(box)) { clearInterval(timer); return; }
        pct = Math.min(100, pct + 5);
        bar.style.width = `${pct}%`;
        if (pct >= 100) { clearInterval(timer); finish(); }
      }, 85);
    },
  });
  body.append(el('div', { className: 'rs-prog-track' }, bar), startBtn);
}
