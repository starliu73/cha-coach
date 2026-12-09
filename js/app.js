/* =========================================================
   CHA·Coach 交互式论文解读 — 交互脚本
   纯原生 JS，无外部依赖
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = (v, d = 1) => Number(v).toFixed(d);

  /* =======================================================
     1. 滚动淡入 + 数字滚动
     ======================================================= */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('show');
        revealObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  $$('.reveal').forEach((el) => revealObserver.observe(el));

  function animateNumber(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = (String(target).split('.')[1] || '').length;
    const dur = 1400, t0 = performance.now();
    function step(now) {
      const p = clamp((now - t0) / dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      const current = target * ease;
      el.textContent = current.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  const numObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { animateNumber(e.target); numObserver.unobserve(e.target); }
    });
  }, { threshold: 0.5 });
  $$('[data-count]').forEach((el) => numObserver.observe(el));

  /* =======================================================
     2. CHA 健康年龄计算器
     ======================================================= */
  // 依据论文原理的简化演示参数：log(HR) 映射
  const W = { sleep: 0.8790, rhr: 0.7066, azm: 0.6950, steps: 0.4773 };
  const G = 0.1;

  function logHR_rhr(v)   { return clamp((v - 60) / 60, -0.35, 0.7); }        // ≤60 参考
  function logHR_steps(v) { return clamp(-(v - 9000) / 12000, -0.55, 0.6); }  // 越多越低
  function logHR_sleep(v) { return 0.09 * Math.pow(v - 7.5, 2); }             // U 型
  function logHR_azm(v)   { return clamp(-(v - 150) / 200, -0.5, 0.75); }     // 越多越低

  const calcInputs = ['age', 'rhr', 'steps', 'sleep', 'azm'];
  const sliderEls = {};
  calcInputs.forEach((k) => { sliderEls[k] = $('#s-' + k); });

  function updateSliderFill(el) {
    const pct = ((el.value - el.min) / (el.max - el.min)) * 100;
    el.style.setProperty('--fill', pct + '%');
  }

  function computeCHA() {
    const v = {};
    calcInputs.forEach((k) => { v[k] = parseFloat(sliderEls[k].value); });

    const lr = {
      rhr: logHR_rhr(v.rhr),
      steps: logHR_steps(v.steps),
      sleep: logHR_sleep(v.sleep),
      azm: logHR_azm(v.azm)
    };
    const contrib = {
      rhr: W.rhr * lr.rhr,
      steps: W.steps * lr.steps,
      sleep: W.sleep * lr.sleep,
      azm: W.azm * lr.azm
    };
    const delta = (1 / G) * (contrib.rhr + contrib.steps + contrib.sleep + contrib.azm);
    const healthAge = v.age + delta;

    // 数值展示
    $('#v-age').innerHTML = v.age + ' <small>岁</small>';
    $('#v-rhr').innerHTML = v.rhr + ' <small>bpm</small>';
    $('#v-steps').innerHTML = v.steps.toLocaleString('en-US') + ' <small>步</small>';
    $('#v-sleep').innerHTML = fmt(v.sleep) + ' <small>小时</small>';
    $('#v-azm').innerHTML = v.azm + ' <small>分钟</small>';
    $('#out-age').textContent = fmt(healthAge);
    const dEl = $('#out-delta');
    dEl.textContent = (delta >= 0 ? '+' : '') + fmt(delta) + ' 岁';
    dEl.style.color = delta >= 0 ? 'var(--red)' : 'var(--green)';
    const sEl = $('#out-status');
    if (Math.abs(delta) < 0.5) { sEl.textContent = '接近实际'; sEl.className = ''; }
    else if (delta > 0) { sEl.textContent = '偏老 ' + fmt(delta) + ' 岁'; sEl.className = 'status-older'; }
    else { sEl.textContent = '偏年轻 ' + fmt(-delta) + ' 岁'; sEl.className = 'status-younger'; }

    // 仪表盘：delta 范围 [-8, +12] → 弧长比例
    const gauge = $('#gauge-fill');
    const len = gauge.getTotalLength();
    const ratio = clamp((delta + 8) / 20, 0.02, 1);
    gauge.style.strokeDasharray = (len * ratio) + ' ' + len;

    // 贡献条
    const items = [
      { n: '静息心率', v: contrib.rhr },
      { n: '睡眠', v: contrib.sleep },
      { n: 'AZM', v: contrib.azm },
      { n: '步数', v: contrib.steps }
    ];
    const maxAbs = Math.max(0.01, ...items.map((i) => Math.abs(i.v)));
    $('#contrib-bars').innerHTML = items.map((i) => {
      const w = (Math.abs(i.v) / maxAbs) * 100;
      const color = i.v >= 0 ? 'var(--red)' : 'var(--green)';
      const sign = i.v >= 0 ? '+' : '';
      return `<div class="cbar-row"><span class="cn">${i.n}</span>` +
        `<span class="cbar-track"><span class="cbar-fill" style="width:${w}%;background:${color}"></span></span>` +
        `<span class="cv" style="color:${color}">${sign}${fmt(i.v, 2)}</span></div>`;
    }).join('');
  }

  calcInputs.forEach((k) => {
    const el = sliderEls[k];
    updateSliderFill(el);
    el.addEventListener('input', () => { updateSliderFill(el); computeCHA(); });
  });
  $('#reset-calc').addEventListener('click', () => {
    const defaults = { age: 29, rhr: 72, steps: 6500, sleep: 6.5, azm: 35 };
    calcInputs.forEach((k) => { sliderEls[k].value = defaults[k]; updateSliderFill(sliderEls[k]); });
    computeCHA();
  });
  computeCHA();

  /* =======================================================
     3. 静态条形图
     ======================================================= */
  function barRow(label, value, max, color, showInside) {
    const pct = clamp((value / max) * 100, 0, 100);
    return `<div class="bar-row"><span class="bl">${label}</span>` +
      `<span class="bar-track"><span class="bar-fill" data-w="${pct}" style="background:${color}">${showInside ? value : ''}</span></span>` +
      `<span class="bv">${value}</span></div>`;
  }

  // R² 对比
  $('#r2-chart').innerHTML = [
    ['SensorWM', 0.664, 'linear-gradient(90deg,#00D4FF,#38bdf8)'],
    ['TimesFM', 0.513, 'rgba(167,139,250,.75)'],
    ['LOCF', 0.503, 'rgba(255,255,255,.28)'],
    ['4周均值', 0.413, 'rgba(255,255,255,.22)'],
    ['2周均值', 0.077, 'rgba(255,255,255,.16)']
  ].map(([n, v, c]) => barRow(n, v, 0.7, c, false)).join('');

  // AUROC（两组：生成轨迹 vs 无轨迹）
  $('#auroc-chart').innerHTML = [
    ['糖尿病', 0.724, 0.643],
    ['高脂血症', 0.692, 0.614],
    ['高血压', 0.793, 0.753],
    ['HOMA-IR', 0.760, 0.640]
  ].map(([n, a, b]) => `
    <div class="bar-row" style="grid-template-columns:78px 1fr 42px;margin-bottom:14px">
      <span class="bl">${n}</span>
      <span style="display:flex;flex-direction:column;gap:3px">
        <span class="bar-track" style="height:11px"><span class="bar-fill" data-w="${a/0.85*100}" style="background:linear-gradient(90deg,#00D4FF,#38bdf8);font-size:8px">生成</span></span>
        <span class="bar-track" style="height:11px"><span class="bar-fill" data-w="${b/0.85*100}" style="background:rgba(167,139,250,.55);font-size:8px">无轨迹</span></span>
      </span>
      <span class="bv">${a}</span>
    </div>`).join('');

  // 教练 / 临床分组条
  function groupedChart(container, rows) {
    container.innerHTML = rows.map(([name, cf, gen, note]) => `
      <div class="gbar-row">
        <div class="gbl"><span>${name}</span>${note ? `<em>${note}</em>` : ''}</div>
        <div class="gbar-pair">
          <div class="gbar cf" data-w="${cf}"><span class="gbar-tag">反事实</span>${cf}%</div>
          <div class="gbar gen" data-w="${gen}"><span class="gbar-tag">通用</span>${gen}%</div>
        </div>
      </div>`).join('');
  }
  groupedChart($('#coach-chart'), [
    ['对比"改变 vs 维持现状"', 73.5, 5.7, 'Δ +67.8'],
    ['给出不靠恐吓或羞辱的理由', 75.5, 28.6, '+46.9'],
    ['传达对未来轨迹的掌控感', 97.1, 59.4, '+37.7'],
    ['行为改变策略（顶格）', 50.2, 20.4, ''],
    ['可持续习惯（顶格）', 52.2, 28.6, ''],
    ['切合实际、不压迫', 98.8, 82.9, ''],
    ['支持性语气', 98.4, 83.3, ''],
    ['易懂性', 84.9, 89.8, '通用略高'],
    ['多信号综合', 49.0, 48.6, '']
  ]);
  groupedChart($('#clinic-chart'), [
    ['对比干预收益 vs 维持现状', 92.2, 7.8, 'Δ +84.5'],
    ['基线生理个性化', 72.2, 52.2, 'P=5.6e-6'],
    ['12 周生物学合理性', 86.1, 81.6, 'P=0.043'],
    ['运动强度安全', 99.2, 97.6, ''],
    ['生理学陈述正确', 97.1, 97.6, '通用略高']
  ]);

  // 五种画像胜率
  $('#pw-bars').innerHTML = [
    ['多重风险挑战者', 80.0], ['活动瓶颈', 74.0], ['最优基线', 72.0],
    ['平衡维持者', 71.1], ['恢复瓶颈', 60.0]
  ].map(([n, v]) => `<div class="pw-item"><div class="pwv">${v}%</div><div class="pwl">${n}</div><div class="pw-track"><div class="pw-fill" data-w="${v}"></div></div></div>`).join('');

  // 条形动画（进入视口触发）
  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        $$('.bar-fill, .pw-fill', e.target).forEach((b) => { b.style.width = b.dataset.w + '%'; });
        barObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.25 });
  $$('.chart-card, .profile-win').forEach((el) => barObserver.observe(el));

  /* =======================================================
     4. 反事实模拟（核心交互）
     ======================================================= */
  const PROFILES = {
    high: {
      baseline: 34.0, sq: 35.2,
      hint: '依从性高：行为稳定，适度改变即可获得可观收益，努力成本低',
      plans: [
        { id: 'sleep', name: '偏睡眠路径', icon: '🌙', desc: '重点延长并稳定睡眠至 7.5h 左右', gain: 1.8, effort: 0.9 },
        { id: 'exercise', name: '偏运动路径', icon: '🏃', desc: '重点提升日均步数与心肺运动分钟', gain: 2.1, effort: 1.2 },
        { id: 'combo', name: '结合路径（推荐）', icon: '✨', desc: '睡眠 + 活动协同，收益与可行性平衡最优', gain: 2.3, effort: 1.4, rec: true }
      ],
      maxPotential: 2.9
    },
    low: {
      baseline: 38.0, sq: 39.6,
      hint: '依从性低：行为波动大，激进方案努力成本极高，优化器选保守路径',
      plans: [
        { id: 'sleep', name: '偏睡眠路径', icon: '🌙', desc: '温和调整作息，目标接近 7h', gain: 2.4, effort: 3.2 },
        { id: 'exercise', name: '偏运动路径（理论最大）', icon: '🏃', desc: '大幅加步数：理论收益高但难坚持', gain: 6.7, effort: 12.0 },
        { id: 'combo', name: '结合路径（推荐）', icon: '✨', desc: '小幅多信号调整，得分最高、最可达', gain: 1.3, effort: 0.8, rec: true }
      ],
      maxPotential: 6.7
    }
  };

  let currentProfile = 'high';
  let currentPlanId = null;

  function renderPlanOptions() {
    const p = PROFILES[currentProfile];
    $('#sim-options').innerHTML = p.plans.map((pl) => {
      const score = pl.gain / (1 + pl.effort);
      return `<div class="opt-card ${pl.rec ? 'rec' : ''}" data-plan="${pl.id}">
        <div class="opt-head">
          <div class="opt-name"><span class="ico">${pl.icon}</span>${pl.name}</div>
          <div class="opt-score">score ${fmt(score, 2)}</div>
        </div>
        <div class="opt-desc">${pl.desc}</div>
        <div class="opt-nums">
          <div class="opt-num gain"><span>ΔCHA 收益</span><b>−${fmt(pl.gain)}</b></div>
          <div class="opt-num"><span>努力 E</span><b>${fmt(pl.effort)}</b></div>
          <div class="opt-num"><span>得分</span><b>${fmt(score, 2)}</b></div>
        </div>
      </div>`;
    }).join('');
    $$('.opt-card', $('#sim-options')).forEach((card) => {
      card.addEventListener('click', () => selectPlan(card.dataset.plan));
    });
  }

  function selectPlan(id) {
    currentPlanId = id;
    $$('.opt-card', $('#sim-options')).forEach((c) => c.classList.toggle('active', c.dataset.plan === id));
    renderTrajectory();
  }

  // 12 周轨迹 SVG
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function renderTrajectory() {
    const p = PROFILES[currentProfile];
    const plan = p.plans.find((x) => x.id === currentPlanId) || p.plans.find((x) => x.rec);
    const W = 600, H = 260, pad = { l: 48, r: 58, t: 18, b: 32 };
    const N = 12;
    const xAt = (i) => pad.l + (W - pad.l - pad.r) * (i / N);

    const baseData = [], planData = [];
    const endPlan = p.sq - plan.gain;
    for (let i = 0; i <= N; i++) {
      baseData.push(p.baseline + (p.sq - p.baseline) * (i / N));
      planData.push(p.baseline + (endPlan - p.baseline) * easeInOut(i / N));
    }
    const all = baseData.concat(planData);
    let min = Math.min(...all), max = Math.max(...all);
    const span = Math.max(0.6, max - min);
    min -= span * 0.18; max += span * 0.18;
    const yAt = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / (max - min));

    const svgNS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, text) => {
      const e = document.createElementNS(svgNS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      return e;
    };
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.width = '100%'; svg.style.height = '100%';

    // 网格 + y 轴刻度
    for (let g = 0; g <= 4; g++) {
      const val = min + (max - min) * (g / 4);
      const y = yAt(val);
      svg.appendChild(mk('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: 'rgba(255,255,255,.06)', 'stroke-width': 1 }));
      svg.appendChild(mk('text', { x: pad.l - 8, y: y + 3.5, fill: '#6b7a92', 'font-size': 10, 'text-anchor': 'end', 'font-family': 'monospace' }, fmt(val)));
    }
    // x 轴刻度
    [0, 4, 8, 12].forEach((i) => {
      svg.appendChild(mk('text', { x: xAt(i), y: H - 10, fill: '#6b7a92', 'font-size': 10, 'text-anchor': 'middle', 'font-family': 'monospace' }, i + 'w'));
    });

    const pathOf = (data) => data.map((v, i) => `${i === 0 ? 'M' : 'L'}${fmt(xAt(i), 1)},${fmt(yAt(v), 1)}`).join(' ');

    // 基线（虚线）
    const basePath = mk('path', { d: pathOf(baseData), fill: 'none', stroke: '#6b7a92', 'stroke-width': 2, 'stroke-dasharray': '6 5', 'stroke-linecap': 'round' });
    svg.appendChild(basePath);
    // 方案（实线 + 发光）
    const glow = mk('path', { d: pathOf(planData), fill: 'none', stroke: '#00D4FF', 'stroke-width': 8, opacity: .12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const planPath = mk('path', { d: pathOf(planData), fill: 'none', stroke: '#00D4FF', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    svg.appendChild(glow); svg.appendChild(planPath);

    // 终点标记
    svg.appendChild(mk('circle', { cx: xAt(N), cy: yAt(p.sq), r: 4, fill: '#6b7a92' }));
    svg.appendChild(mk('circle', { cx: xAt(N), cy: yAt(endPlan), r: 5, fill: '#00D4FF' }));
    svg.appendChild(mk('text', { x: xAt(N) + 8, y: yAt(p.sq) + 3, fill: '#9aa8bd', 'font-size': 10, 'font-family': 'monospace' }, fmt(p.sq)));
    svg.appendChild(mk('text', { x: xAt(N) + 8, y: yAt(endPlan) + 3, fill: '#00D4FF', 'font-size': 11, 'font-weight': 'bold', 'font-family': 'monospace' }, fmt(endPlan)));

    // 绘制动画
    [basePath, planPath].forEach((path, idx) => {
      const len = path.getTotalLength();
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len;
      path.style.transition = `stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1) ${idx * 0.12}s`;
      requestAnimationFrame(() => requestAnimationFrame(() => { path.style.strokeDashoffset = 0; }));
    });

    const container = $('#traj-chart');
    container.innerHTML = '';
    container.appendChild(svg);

    // 指标
    const score = plan.gain / (1 + plan.effort);
    $('#sim-subtitle').textContent = `${plan.name} · 起点 CHA ${fmt(p.baseline)} · 12 周`;
    $('#sim-metrics').innerHTML = `
      <div><span>状态不变终点 CHA_sq</span><b style="color:var(--txt-dim)">${fmt(p.sq)}</b></div>
      <div><span>方案终点 CHA</span><b>${fmt(endPlan)}</b></div>
      <div><span>相对基线理论最大降幅</span><b style="color:var(--yellow)">${fmt(p.maxPotential)} 岁</b></div>`;
  }

  // 画像切换
  $$('#profile-seg .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('#profile-seg .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      currentProfile = btn.dataset.profile;
      $('#profile-hint').textContent = PROFILES[currentProfile].hint;
      renderPlanOptions();
      selectPlan('combo');
    });
  });

  renderPlanOptions();
  selectPlan('combo');

})();
