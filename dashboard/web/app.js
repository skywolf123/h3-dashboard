const API_STATE = '/api/state';
const API_CMD = '/api/cmd';
const API_UPLOAD = '/api/upload';

const CMD_WHITELIST = [
    'settings.set',
    'prompt.set',
    'template.load',
    'preset.apply',
    'input.attach',
    'input.clear',
    'job.start',
    'job.cancel',
    'job.clear_done',
    'gallery.delete',
    'service.rescan'
];

// 输入槽位的中文名
const SLOT_LABELS = {
    first: '首帧',
    last: '尾帧',
    ref_image: '参考图',
    ref_video: '参考视频',
    ref_audio: '参考音频',
    refine_video: '待增强视频'
};

let state = null;
let pollTimer = null;
let pendingTextareaValues = new Map();

const els = {
    serviceStatus: document.getElementById('service-status'),
    mockBadge: document.getElementById('mock-badge'),
    btnRescan: document.getElementById('btn-rescan'),
    gpuCards: document.getElementById('gpu-cards'),
    modeTabs: document.querySelectorAll('.mode-tab'),
    inputSlots: document.getElementById('input-slots'),
    promptDescription: document.getElementById('prompt-description'),
    promptSoundscape: document.getElementById('prompt-soundscape'),
    promptMusic: document.getElementById('prompt-music'),
    templateSelect: document.getElementById('template-select'),
    btnTemplateLoad: document.getElementById('btn-template-load'),
    canvasW: document.getElementById('canvas-w'),
    canvasH: document.getElementById('canvas-h'),
    canvasPresets: document.querySelectorAll('.canvas-presets .btn-preset'),
    paramFrames: document.getElementById('param-frames'),
    framePresets: document.querySelectorAll('#frame-presets .btn-preset'),
    paramSteps: document.getElementById('param-steps'),
    paramSeed: document.getElementById('param-seed'),
    paramRough: document.getElementById('param-rough'),
    btnRoughHelp: document.getElementById('btn-rough-help'),
    paramVram: document.getElementById('param-vram'),
    vramNumber: document.getElementById('vram-number'),
    vramValue: document.getElementById('vram-value'),
    vramMaxLabel: document.getElementById('vram-max-label'),
    paramRam: document.getElementById('param-ram'),
    ramNumber: document.getElementById('ram-number'),
    ramValue: document.getElementById('ram-value'),
    ramMaxLabel: document.getElementById('ram-max-label'),
    loraFile: document.getElementById('lora-file'),
    loraStrength: document.getElementById('lora-strength'),
    loraPreset: document.getElementById('lora-preset'),
    loraFilesDatalist: document.getElementById('lora-files'),
    paramRefineStrength: document.getElementById('param-refine-strength'),
    paramOutName: document.getElementById('param-out-name'),
    presetSelect: document.getElementById('preset-select'),
    btnPresetApply: document.getElementById('btn-preset-apply'),
    validationErrors: document.getElementById('validation-errors'),
    btnGenerate: document.getElementById('btn-generate'),
    btnClearDone: document.getElementById('btn-clear-done'),
    queueCards: document.getElementById('queue-cards'),
    galleryGrid: document.getElementById('gallery-grid')
};

function sendCmd(cmd, arg) {
    if (!CMD_WHITELIST.includes(cmd)) {
        console.error('Command not in whitelist:', cmd);
        return Promise.reject(new Error('unknown_cmd'));
    }
    return fetch(API_CMD, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cmd, arg })
    }).then(r => {
        if (!r.ok) return r.json().then(e => Promise.reject(e));
        return r.json();
    });
}

function fetchState() {
    return fetch(API_STATE).then(r => r.json());
}

let lastSections = {};

function sectionJson(v) {
    return JSON.stringify(v ?? null);
}

function applyState(newState, instant = false) {
    // 只重绘有变化的区块：整页重绘会打断画廊里的视频播放和用户输入。
    const sections = {
        header: JSON.stringify({ ok: newState.ok, mock: newState.mock }),
        gpus: sectionJson(newState.gpus),
        settings: sectionJson(newState.settings),
        inputs: sectionJson(newState.inputs),
        validation: sectionJson(newState.validation),
        templates: sectionJson(newState.templates),
        presets: sectionJson(newState.presets),
        queue: sectionJson(newState.queue),
        gallery: sectionJson(newState.gallery),
    };
    const first = !Object.keys(lastSections).length;
    const prev = lastSections;
    state = newState;
    lastSections = sections;
    if (first || instant) {
        renderAll();
        return;
    }
    if (prev.header !== sections.header) renderHeader();
    if (prev.gpus !== sections.gpus || prev.settings !== sections.settings) renderGPU();
    const formChanged = prev.settings !== sections.settings ||
        prev.inputs !== sections.inputs ||
        prev.templates !== sections.templates ||
        prev.presets !== sections.presets;
    if (formChanged) {
        renderModes();
        renderPrompt();
        renderParams();
    }
    if (formChanged || prev.validation !== sections.validation) renderLaunch();
    if (prev.queue !== sections.queue) renderQueue();
    if (prev.gallery !== sections.gallery) renderGallery();
}

function showToast(text) {
    let t = document.getElementById('toast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'toast';
        t.className = 'toast';
        document.body.appendChild(t);
    }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(t.__timer);
    t.__timer = setTimeout(() => t.classList.remove('show'), 4000);
}

async function resyncFields() {
    try {
        const s = await fetchState();
        applyState(s, true);
    } catch (err) {
        console.error('Resync failed:', err);
    }
}

async function doCmd(cmd, arg) {
    try {
        const res = await sendCmd(cmd, arg);
        if (res.ok && res.state) {
            applyState(res.state, true);
        } else {
            if (res && res.error) showToast(res.error);
            if (res && res.state) applyState(res.state, true);
            else await resyncFields();
        }
    } catch (err) {
        console.error('Command failed:', cmd, err);
        if (err && err.error) showToast(err.error);
        await resyncFields();
    }
}

async function refreshState() {
    try {
        const s = await fetchState();
        applyState(s);
    } catch (err) {
        console.error('State fetch failed:', err);
        updateServiceStatus('error', '连接断开');
    }
}

function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(refreshState, 1000);
}

function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
}

function updateServiceStatus(status, text) {
    els.serviceStatus.textContent = text;
    els.serviceStatus.className = 'status-badge ' + status;
}

function renderAll() {
    if (!state) return;
    renderHeader();
    renderGPU();
    renderModes();
    renderPrompt();
    renderParams();
    renderLaunch();
    renderQueue();
    renderGallery();
}

function renderHeader() {
    updateServiceStatus(state.ok ? 'ok' : 'error', state.ok ? '已连接' : '错误');
    els.mockBadge.classList.toggle('hidden', !state.mock);
}

function renderGPU() {
    const gpus = state.gpus || [];
    const selectedGpu = state.settings?.gpu ?? 0;
    els.gpuCards.innerHTML = gpus.map((gpu, idx) => {
        const free = gpu.free_mb ?? (gpu.total_mb - gpu.used_mb);
        const total = gpu.total_mb;
        const usedPct = total ? (gpu.used_mb / total) * 100 : 0;
        const isSelected = gpu.index === selectedGpu;
        let memClass = '';
        if (usedPct > 90) memClass = 'danger';
        else if (usedPct > 75) memClass = 'warning';
        const temp = gpu.temp_c;
        let tempHtml = '\u2014';
        if (typeof temp === 'number') {
            let tempClass = 'temp-ok';
            if (temp >= 85) tempClass = 'temp-hot';
            else if (temp >= 70) tempClass = 'temp-warm';
            tempHtml = `<span class="gpu-temp ${tempClass}" title="GPU 温度">${temp}\u00b0C</span>`;
        }
        return `
            <div class="gpu-card${isSelected ? ' selected' : ''}" data-gpu-index="${gpu.index}">
                <div class="gpu-card-header">
                    <span class="gpu-card-name">${escapeHtml(gpu.name)}</span>
                    <span class="gpu-card-index">GPU ${gpu.index} ${tempHtml}</span>
                </div>
                <div class="gpu-card-mem">
                    <div class="gpu-mem-bar">
                        <div class="gpu-mem-fill ${memClass}" style="width: ${usedPct}%"></div>
                    </div>
                    <span class="gpu-mem-text">可用 ${free} / ${total} MB</span>
                </div>
                <div class="gpu-card-procs">
                    <strong>占用进程：</strong> ${(gpu.busy_procs || []).join(', ') || '\u2014'}
                </div>
            </div>
        `;
    }).join('');

    els.gpuCards.querySelectorAll('.gpu-card').forEach(card => {
        card.addEventListener('click', () => {
            const idx = parseInt(card.dataset.gpuIndex, 10);
            doCmd('settings.set', { key: 'gpu', value: idx });
        });
    });
}

function renderModes() {
    const mode = state.settings?.mode || 't2va';
    els.modeTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.mode === mode);
    });

    const inputs = state.inputs || {};
    const slots = getSlotsForMode(mode);
    els.inputSlots.innerHTML = slots.map(slot => {
        const filename = inputs[slot] || null;
        const display = filename ? escapeHtml(filename) : '';
        const label = SLOT_LABELS[slot] || slot;
        return `
            <div class="input-slot" data-slot="${slot}">
                <label>${escapeHtml(label)}</label>
                <div class="input-slot-row">
                    <input type="text" value="${display}" readonly placeholder="未选择文件">
                    <input type="file" class="file-input" accept="video/*,image/*" style="display:none">
                    <button class="btn btn-secondary btn-sm" data-action="browse">浏览</button>
                    <button class="btn btn-secondary btn-sm" data-action="clear">清除</button>
                </div>
            </div>
        `;
    }).join('');

    els.inputSlots.querySelectorAll('[data-action="browse"]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const slot = e.target.closest('.input-slot').dataset.slot;
            const fileInput = e.target.closest('.input-slot-row').querySelector('.file-input');
            fileInput.click();
        });
    });

    els.inputSlots.querySelectorAll('.file-input').forEach(input => {
        input.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const slot = e.target.closest('.input-slot').dataset.slot;
            try {
                const formData = new FormData();
                formData.append('file', file);
                const res = await fetch(API_UPLOAD, { method: 'POST', body: formData });
                const data = await res.json();
                if (data.ok && data.filename) {
                    doCmd('input.attach', { slot, filename: data.filename });
                } else {
                    alert('上传失败：' + (data.error || '未知错误'));
                }
            } catch (err) {
                console.error('Upload failed:', err);
                alert('上传失败');
            }
            e.target.value = '';
        });
    });

    els.inputSlots.querySelectorAll('[data-action="clear"]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const slot = e.target.closest('.input-slot').dataset.slot;
            doCmd('input.clear', { slot });
        });
    });
}

function getSlotsForMode(mode) {
    switch (mode) {
        case 'fl2va': return ['first', 'last'];
        case 'ref2va': return ['ref_image', 'ref_video', 'ref_audio'];
        case 'refine': return ['refine_video'];
        default: return [];
    }
}

function renderPrompt() {
    const prompt = state.settings?.prompt || { description: '', soundscape: '', music: '' };
    const templates = state.templates || [];

    els.promptDescription.value = (pendingTextareaValues.get('description') ?? prompt.description) || '';
    els.promptSoundscape.value = (pendingTextareaValues.get('soundscape') ?? prompt.soundscape) || '';
    els.promptMusic.value = (pendingTextareaValues.get('music') ?? prompt.music) || '';

    els.templateSelect.innerHTML = '<option value="">\u2014 选择模板 \u2014</option>' +
        templates.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label_zh || t.label_ru || t.id)}</option>`).join('');
}

function renderParams() {
    const s = state.settings || {};
    const gpus = state.gpus || [];
    const selectedGpu = gpus.find(g => g.index === s.gpu) || gpus[0];
    const freeMb = selectedGpu ? (selectedGpu.free_mb ?? (selectedGpu.total_mb - selectedGpu.used_mb)) : 8192;

    syncFramePresets(s.frames ?? 22);
    els.paramSteps.value = s.steps ?? 50;
    els.paramSeed.value = s.seed ?? 42;
    els.paramRough.checked = !!s.rough_mode;

    const canvas = s.canvas || [384, 256];
    els.canvasW.value = canvas[0];
    els.canvasH.value = canvas[1];
    els.canvasPresets.forEach(btn => {
        const [w, h] = btn.dataset.canvas.split(',').map(Number);
        btn.classList.toggle('active', canvas[0] === w && canvas[1] === h);
    });
    // 服务端已经接受过的值，清掉上一次的标红
    els.canvasW.classList.remove('invalid');
    els.canvasH.classList.remove('invalid');

    // 滑块范围按物理显存给，不按「当前空闲」——空闲可能被别的进程（WSL/VM）占着，
    // 跟着空闲走会让滑块失去意义；空闲量放在标签里提示。
    const capMb = selectedGpu && selectedGpu.total_mb ? selectedGpu.total_mb : freeMb;
    els.paramVram.max = capMb;
    els.paramVram.value = Math.min(s.vram_budget_mb ?? Math.min(6144, capMb), capMb);
    els.vramNumber.value = s.vram_budget_mb ? s.vram_budget_mb : '';
    els.vramValue.textContent = s.vram_budget_mb ? `${s.vram_budget_mb} MB` : '自动';
    els.vramMaxLabel.textContent = `（显存 ${capMb} MB，当前空闲 ${freeMb} MB）`;

    els.paramRam.max = 65536;
    els.paramRam.value = s.ram_budget_mb ?? 2048;
    els.ramNumber.value = s.ram_budget_mb ? s.ram_budget_mb : '';
    els.ramValue.textContent = s.ram_budget_mb ? `${s.ram_budget_mb} MB` : '自动';
    els.ramMaxLabel.textContent = '（上限 65536 MB）';

    els.loraFile.value = pendingTextareaValues.get('lora_file') ?? (s.lora?.file || '');
    els.loraStrength.value = s.lora?.strength ?? 0.8;
    els.loraPreset.value = pendingTextareaValues.get('lora_preset') ?? (s.lora?.preset || '');

    const presets = state.presets || [];
    els.loraFilesDatalist.innerHTML = presets.map(p => `<option value="${escapeHtml(p.id)}">`).join('');
    els.loraPreset.innerHTML = '<option value="">\u2014 预设 \u2014</option>' +
        (state.presets || []).map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label_zh || p.label_ru || p.id)}</option>`).join('');

    els.paramRefineStrength.value = s.refine_strength ?? 0.45;
    els.paramOutName.value = pendingTextareaValues.get('out_name') ?? (s.out_name || '');

    els.presetSelect.innerHTML = '<option value="">\u2014 选择预设 \u2014</option>' +
        (state.presets || []).map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label_zh || p.label_ru || p.id)}</option>`).join('');
}

function renderLaunch() {
    const validation = state.validation || { ok: true, errors: [] };
    // 前端校验的报错和引擎侧的报错汇总到同一处显示
    const client = Object.keys(clientErrors).map(k => clientErrors[k]).filter(Boolean);
    const errors = [...(validation.errors || []), ...client];
    if (errors.length === 0) {
        els.validationErrors.classList.add('hidden');
        els.validationErrors.innerHTML = '';
    } else {
        els.validationErrors.classList.remove('hidden');
        els.validationErrors.innerHTML = '<ul>' + errors.map(e => `<li>${escapeHtml(e)}</li>`).join('') + '</ul>';
    }
    els.btnGenerate.disabled = errors.length > 0;
}

function renderQueue() {
    const queue = state.queue || [];
    if (queue.length === 0) {
        els.queueCards.innerHTML = '<p style="color:var(--fg-muted);text-align:center;padding:20px">队列为空</p>';
        return;
    }
    els.queueCards.innerHTML = queue.map(job => renderJobCard(job)).join('');

    els.queueCards.querySelectorAll('[data-job-cancel]').forEach(btn => {
        btn.addEventListener('click', () => doCmd('job.cancel', { id: btn.dataset.jobCancel }));
    });
}

function renderJobCard(job) {
    const stageLabels = {
        loading: '加载中',
        dit: 'DiT',
        vae: 'VAE',
        finishing: '收尾',
        done: '完成',
        cancelled: '已取消',
        failed: '失败'
    };
    const stage = job.stage || 'queued';
    const progress = (job.step && job.total) ? (job.step / job.total) * 100 : 0;
    const ditText = (job.step && job.total) ? `DiT ${job.step}/${job.total}` : '';

    return `
        <div class="queue-card">
            <div class="queue-card-header">
                <span class="queue-card-id">${escapeHtml(job.id)}</span>
                <span class="queue-card-status status-${job.status}">${escapeHtml(job.status)}</span>
            </div>
            <div class="queue-card-info">
                <span><strong>模式：</strong> ${escapeHtml(job.mode)}</span>
                <span><strong>阶段：</strong> ${stageLabels[stage] || stage} ${ditText}</span>
                <span><strong>已用：</strong> ${formatTime(job.elapsed_s)}</span>
                <span><strong>剩余：</strong> ${formatTime(job.eta_s)}</span>
            </div>
            ${job.status === 'running' && job.stage === 'dit' && progress > 0 ? `
                <div class="queue-card-progress">
                    <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
                    <div class="progress-text">${progress.toFixed(1)}%</div>
                </div>
            ` : ''}
            <div class="queue-card-actions">
                ${job.status === 'running' || job.status === 'queued' ? `
                    <button class="btn btn-danger btn-sm" data-job-cancel="${escapeHtml(job.id)}">取消</button>
                ` : ''}
            </div>
            ${job.error ? `<div class="queue-card-error">${escapeHtml(job.error)}</div>` : ''}
            ${job.advice ? `<div class="queue-card-advice">建议：${escapeHtml(job.advice)}</div>` : ''}
        </div>
    `;
}

function renderGallery() {
    const gallery = state.gallery || [];
    if (gallery.length === 0) {
        els.galleryGrid.innerHTML = '<p style="color:var(--fg-muted);text-align:center;padding:20px;grid-column:1/-1">画廊为空</p>';
        return;
    }
    els.galleryGrid.innerHTML = gallery.map(item => `
        <div class="gallery-item">
            <div class="gallery-media">
                <video src="${escapeHtml(item.url)}" controls preload="metadata"></video>
            </div>
            <div class="gallery-info">
                <span class="gallery-name">${escapeHtml(item.name)}</span>
                <span class="gallery-meta">
                    <span>${formatSize(item.size)}</span>
                    <span>${escapeHtml(item.mode)}</span>
                </span>
            </div>
            <div class="gallery-actions">
                <button class="btn btn-danger btn-sm" data-gallery-delete="${escapeHtml(item.name)}">删除</button>
            </div>
        </div>
    `).join('');

    els.galleryGrid.querySelectorAll('[data-gallery-delete]').forEach(btn => {
        btn.addEventListener('click', () => doCmd('gallery.delete', { name: btn.dataset.galleryDelete }));
    });
}

// 事件绑定
els.btnRescan.addEventListener('click', () => doCmd('service.rescan', {}));

els.modeTabs.forEach(tab => {
    tab.addEventListener('click', () => doCmd('settings.set', { key: 'mode', value: tab.dataset.mode }));
});

function bindPromptTextarea(textarea, field) {
    textarea.addEventListener('input', () => {
        pendingTextareaValues.set(field, textarea.value);
    });
    textarea.addEventListener('blur', () => {
        const val = textarea.value;
        pendingTextareaValues.delete(field);
        doCmd('prompt.set', { field, text: val });
    });
}
bindPromptTextarea(els.promptDescription, 'description');
bindPromptTextarea(els.promptSoundscape, 'soundscape');
bindPromptTextarea(els.promptMusic, 'music');

els.btnTemplateLoad.addEventListener('click', () => {
    const id = els.templateSelect.value;
    if (id) {
        ['description', 'soundscape', 'music'].forEach(f => pendingTextareaValues.delete(f));
        doCmd('template.load', { id });
    }
});

els.canvasPresets.forEach(btn => {
    btn.addEventListener('click', () => {
        const [w, h] = btn.dataset.canvas.split(',').map(Number);
        doCmd('settings.set', { key: 'canvas', value: [w, h] });
    });
});

// 前端校验：错误统一汇总到「开始生成」上方的提示区，输入框本身只标红
const clientErrors = {};
function setClientError(key, msg) {
    if (msg) clientErrors[key] = msg; else delete clientErrors[key];
    renderLaunch();
}

// 画布宽高：失焦或回车即提交
function commitCanvas() {
    const w = parseInt(els.canvasW.value, 10);
    const h = parseInt(els.canvasH.value, 10);
    let msg = '', bad = '';
    if (isNaN(w) || w % 32 || w < 144 || w > 1920) {
        msg = '画布宽度须在 144–1920 之间、且是 32 的倍数'; bad = 'w';
    } else if (isNaN(h) || h % 32 || h < 144 || h > 1088) {
        msg = '画布高度须在 144–1088 之间、且是 32 的倍数'; bad = 'h';
    }
    els.canvasW.classList.toggle('invalid', bad === 'w');
    els.canvasH.classList.toggle('invalid', bad === 'h');
    setClientError('canvas', msg);
    if (msg) return;
    doCmd('settings.set', { key: 'canvas', value: [w, h] });
}

[els.canvasW, els.canvasH].forEach(input => {
    input.addEventListener('change', commitCanvas);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commitCanvas(); input.blur(); }
    });
});

// 单值输入：失焦或回车提交，超范围标红
const SCALAR_LIMITS = {
    frames: { min: 16, max: 256, label: '帧数' },
    steps: { min: 1, max: 100, label: '步数' },
    seed: { min: 0, max: 2147483647, label: '种子' },
};

function bindNumberInput(input, key) {
    const lim = SCALAR_LIMITS[key];
    const commit = () => {
        const v = parseInt(input.value, 10);
        const bad = isNaN(v) || v < lim.min || v > lim.max;
        input.classList.toggle('invalid', bad);
        setClientError(key, bad ? `${lim.label}须为 ${lim.min}–${lim.max} 之间的整数` : '');
        if (!bad) doCmd('settings.set', { key, value: v });
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); input.blur(); }
    });
}
bindNumberInput(els.paramFrames, 'frames');
bindNumberInput(els.paramSteps, 'steps');
bindNumberInput(els.paramSeed, 'seed');

// 帧数：按钮组选常用档位，也可以直接在下面的输入框里填任意值
function syncFramePresets(frames) {
    els.framePresets.forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.frames, 10) === frames);
    });
    if (els.paramFrames) els.paramFrames.value = frames;
}

els.framePresets.forEach(btn => {
    btn.addEventListener('click', () => {
        const v = parseInt(btn.dataset.frames, 10);
        if (!isNaN(v)) doCmd('settings.set', { key: 'frames', value: v });
    });
});

els.paramRough.addEventListener('change', () => doCmd('settings.set', { key: 'rough_mode', value: els.paramRough.checked ? 1 : 0 }));

els.btnRoughHelp.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('modal-rough-help').hidden = false;
});

function closeRoughHelp() {
    document.getElementById('modal-rough-help').hidden = true;
}

document.getElementById('modal-rough-x').addEventListener('click', closeRoughHelp);
document.getElementById('modal-rough-help').addEventListener('click', (e) => {
    if (e.target.id === 'modal-rough-help') closeRoughHelp();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.getElementById('modal-rough-help').hidden) closeRoughHelp();
});

// 预算：滑块与数字输入框双向同步（滑块粗调，输入框精调）
function syncBudget(kind, value, commit) {
    const isVram = kind === 'vram';
    const slider = isVram ? els.paramVram : els.paramRam;
    const number = isVram ? els.vramNumber : els.ramNumber;
    const label = isVram ? els.vramValue : els.ramValue;
    const val = Math.max(0, parseInt(value, 10) || 0);
    number.value = val ? val : '';
    const sliderMax = parseInt(slider.max, 10) || val;
    slider.value = val > 0 ? Math.min(val, sliderMax) : 0;
    label.textContent = val ? `${val} MB` : '自动';
    if (commit) {
        doCmd('settings.set', { key: isVram ? 'vram_budget_mb' : 'ram_budget_mb', value: val });
    }
}

els.paramVram.addEventListener('input', () => syncBudget('vram', els.paramVram.value, false));
els.paramVram.addEventListener('change', () => syncBudget('vram', els.paramVram.value, true));
els.vramNumber.addEventListener('change', () => syncBudget('vram', els.vramNumber.value, true));
els.vramNumber.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); syncBudget('vram', els.vramNumber.value, true); }
});

els.paramRam.addEventListener('input', () => syncBudget('ram', els.paramRam.value, false));
els.paramRam.addEventListener('change', () => syncBudget('ram', els.paramRam.value, true));
els.ramNumber.addEventListener('change', () => syncBudget('ram', els.ramNumber.value, true));
els.ramNumber.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); syncBudget('ram', els.ramNumber.value, true); }
});

els.loraFile.addEventListener('input', () => pendingTextareaValues.set('lora_file', els.loraFile.value));
els.loraFile.addEventListener('blur', () => {
    const val = els.loraFile.value;
    pendingTextareaValues.delete('lora_file');
    doCmd('settings.set', { key: 'lora', value: { ...(state.settings?.lora || {}), file: val } });
});

els.loraStrength.addEventListener('change', () => {
    const val = parseFloat(els.loraStrength.value);
    if (!isNaN(val)) doCmd('settings.set', { key: 'lora', value: { ...(state.settings?.lora || {}), strength: val } });
});

els.loraPreset.addEventListener('input', () => pendingTextareaValues.set('lora_preset', els.loraPreset.value));
els.loraPreset.addEventListener('change', () => {
    const val = els.loraPreset.value;
    pendingTextareaValues.delete('lora_preset');
    doCmd('settings.set', { key: 'lora', value: { ...(state.settings?.lora || {}), preset: val || null } });
});

els.paramRefineStrength.addEventListener('change', () => {
    const val = parseFloat(els.paramRefineStrength.value);
    if (!isNaN(val)) doCmd('settings.set', { key: 'refine_strength', value: val });
});

els.paramOutName.addEventListener('input', () => pendingTextareaValues.set('out_name', els.paramOutName.value));
els.paramOutName.addEventListener('blur', () => {
    const val = els.paramOutName.value;
    pendingTextareaValues.delete('out_name');
    doCmd('settings.set', { key: 'out_name', value: val });
});

els.btnPresetApply.addEventListener('click', () => {
    const id = els.presetSelect.value;
    if (id) {
        ['description', 'soundscape', 'music', 'lora_file', 'lora_preset', 'out_name']
            .forEach(f => pendingTextareaValues.delete(f));
        doCmd('preset.apply', { id });
    }
});

els.btnGenerate.addEventListener('click', () => doCmd('job.start', {}));

els.btnClearDone.addEventListener('click', () => doCmd('job.clear_done', {}));

// 工具函数
function escapeHtml(str) {
    if (str == null) return '';
    return String(str).replace(/[&<>"']/g, c => {
        const map = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
        return map[c];
    });
}

function formatTime(seconds) {
    if (!seconds || seconds < 0) return '\u2014';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h) return `${h}h ${m}m ${s}s`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
}

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// 初始化
async function init() {
    await refreshState();
    startPolling();
}

document.addEventListener('DOMContentLoaded', init);
