/**
 * Palampampamx — Front Door & Link Hub Config
 */
const LIVE_TRACKER_CONFIG = {
    channelHandle: '@palampampamx',
    channelId: 'UCxkUdaWSjlfXAzycTmIYqmw',
    defaultChannelUrl: 'https://www.youtube.com/@palampampamx',
    // URL ของ Cloudflare Worker สำหรับเช็ก YouTube Live + ส่ง Q&A เข้า Notion
    workerUrl: 'https://palamx-hub.palamx.workers.dev',
};

const QNA_CONFIG = {
    endpointUrl: '',
};

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const bkkFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

function getBangkokTimeParts() {
    const parts = bkkFormatter.formatToParts(new Date());
    let weekday = 'Mon';
    let hour = 0;
    let minute = 0;
    for (const p of parts) {
        if (p.type === 'weekday') weekday = p.value;
        else if (p.type === 'hour') hour = Number(p.value) % 24;
        else if (p.type === 'minute') minute = Number(p.value);
    }
    return {
        day: WEEKDAY_MAP[weekday] ?? 1,
        timeNum: hour * 60 + minute,
    };
}

function getQnaEndpointUrl() {
    if (QNA_CONFIG.endpointUrl) return QNA_CONFIG.endpointUrl;
    if (LIVE_TRACKER_CONFIG.workerUrl) {
        const base = LIVE_TRACKER_CONFIG.workerUrl.replace(/\/+$/, '').replace(/\/live$/, '');
        return `${base}/qna`;
    }
    return '';
}

document.addEventListener('DOMContentLoaded', () => {
    // Enable instant CSS :active states in iOS / In-App WebViews (IG, TikTok, LINE)
    document.addEventListener('touchstart', () => {}, { passive: true });

    // Tactile press-down feedback across pointer, touch, and keyboard activation
    const PRESSABLE_SELECTOR =
        '.btn, .strip-btn, .social-tile, .support-big-btn, .copy-email-pill, .modal-close';

    document.addEventListener('pointerdown', (e) => {
        const btn = e.target.closest?.(PRESSABLE_SELECTOR);
        if (!btn || btn.disabled) return;
        clearTimeout(btn._pressTimer);
        btn._pressedAt = performance.now();
        btn.classList.add('is-pressed');
    });

    const releasePressedButtons = () => {
        document.querySelectorAll('.is-pressed').forEach((btn) => {
            const elapsed = performance.now() - (btn._pressedAt || 0);
            const remaining = Math.max(0, 110 - elapsed);
            clearTimeout(btn._pressTimer);
            btn._pressTimer = setTimeout(() => {
                btn.classList.remove('is-pressed');
            }, remaining);
        });
    };

    document.addEventListener('pointerup', releasePressedButtons);
    document.addEventListener('pointercancel', releasePressedButtons);
    window.addEventListener('blur', releasePressedButtons);

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const btn = e.target.closest?.(PRESSABLE_SELECTOR);
        if (!btn || btn.disabled) return;
        clearTimeout(btn._pressTimer);
        btn.classList.add('is-pressed');
    });

    document.addEventListener('keyup', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        releasePressedButtons();
    });

    const statusPill = document.getElementById('live-status-pill');
    const statusText = document.getElementById('status-text');
    const heroYtBtn = document.getElementById('hero-yt-btn');
    const heroYtLabel = document.getElementById('hero-yt-label');
    const avatarTrigger = document.getElementById('avatar-trigger');
    const avatarImg = document.getElementById('avatar-img');
    const avatarFallback = document.getElementById('avatar-fallback');
    const toastEl = document.getElementById('toast');

    if (avatarImg && avatarFallback) {
        avatarImg.addEventListener('error', () => {
            const pic = avatarImg.closest('picture') || avatarImg;
            pic.style.display = 'none';
            avatarFallback.hidden = false;
        });
    }

    let manualLivePreview = false;
    let initialLiveCheckDone = !LIVE_TRACKER_CONFIG.workerUrl;
    let lastLiveCheckAt = 0;
    let detectedLive = { isLive: false, streamUrl: null, title: null, game: null };

    function showToast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => {
            toastEl.classList.remove('show');
        }, 2600);
    }

    function applyLiveButtonState(isLive, streamUrl) {
        if (!heroYtBtn || !heroYtLabel) return;
        if (isLive) {
            heroYtBtn.href = streamUrl || `${LIVE_TRACKER_CONFIG.defaultChannelUrl}/live`;
            heroYtLabel.textContent = '🔴 กำลัง LIVE! แวะมาคุยกัน';
        } else {
            heroYtBtn.href = LIVE_TRACKER_CONFIG.defaultChannelUrl;
            heroYtLabel.textContent = 'แวะไปบ้านหลัก (YouTube)';
        }
    }

    function highlightTodaySchedule(day) {
        const rows = Array.from(document.querySelectorAll('.routine-row'));
        const streamDays = new Set();
        let hasStreamToday = false;

        rows.forEach((row) => {
            if (row.dataset.event === '1') return;
            const days = (row.dataset.days || '').split(',').filter(Boolean).map(Number);
            days.forEach((d) => streamDays.add(d));
            if (days.includes(day)) hasStreamToday = true;
        });

        let nextStreamDay = null;
        if (!hasStreamToday) {
            for (let offset = 1; offset <= 7; offset += 1) {
                const candidate = (day + offset) % 7;
                if (streamDays.has(candidate)) {
                    nextStreamDay = candidate;
                    break;
                }
            }
        }

        document.querySelectorAll('#week-strip .week-day').forEach((chip) => {
            const chipDay = Number(chip.dataset.day);
            chip.classList.toggle('is-today', chipDay === day);
            chip.classList.toggle('is-next', !hasStreamToday && chipDay === nextStreamDay);
        });

        rows.forEach((row) => {
            const days = (row.dataset.days || '').split(',').filter(Boolean).map(Number);
            const isEventRow = row.dataset.event === '1';
            const badge = row.querySelector('.day-badge');
            row.querySelectorAll('.today-marker, .next-marker').forEach((el) => el.remove());

            const isTodayRow = days.includes(day);
            const isNextRow = !isEventRow && !hasStreamToday && nextStreamDay !== null && days.includes(nextStreamDay);

            row.classList.toggle('is-today', isTodayRow);
            row.classList.toggle('is-next', isNextRow);

            if (badge && (isTodayRow || isNextRow)) {
                const marker = document.createElement('span');
                marker.className = isTodayRow ? 'today-marker' : 'next-marker';
                marker.textContent = isTodayRow ? 'วันนี้' : 'ไลฟ์ถัดไป';
                badge.appendChild(marker);
            }
        });
    }

    function updateDailyStatus() {
        const { day } = getBangkokTimeParts();
        highlightTodaySchedule(day);

        if (!statusPill || !statusText) return;

        // RED "LIVE" state is shown ONLY when the Worker confirms YouTube is live right now
        if (detectedLive.isLive || manualLivePreview) {
            statusPill.classList.add('is-live');
            statusText.textContent = '🔴 LIVE อยู่บน YouTube ตอนนี้!';
            applyLiveButtonState(true, detectedLive.isLive ? detectedLive.streamUrl : null);
            return;
        }

        // Avoid flashing offline schedule message during the first brief Worker check
        if (!initialLiveCheckDone) return;

        statusPill.classList.remove('is-live');
        applyLiveButtonState(false, null);

        statusText.textContent = '🔔 กดติดตามกันไว้ไม่พลาดไลฟ์หน้าแน่นอน';
    }

    async function checkYouTubeLive() {
        if (!LIVE_TRACKER_CONFIG.workerUrl) {
            initialLiveCheckDone = true;
            updateDailyStatus();
            return;
        }
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        try {
            const base = LIVE_TRACKER_CONFIG.workerUrl.replace(/\/+$/, '');
            const url = base.endsWith('/live') ? base : `${base}/live`;
            const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
            if (res.ok) {
                const data = await res.json();
                detectedLive = {
                    isLive: Boolean(data.isLive),
                    streamUrl: data.streamUrl || null,
                    title: data.title || null,
                    game: data.game || null,
                };
            }
        } catch {
            // Silent fallback to schedule-based status
        } finally {
            clearTimeout(timeoutId);
            lastLiveCheckAt = Date.now();
            initialLiveCheckDone = true;
            updateDailyStatus();
        }
    }

    function formatDayGroupLabel(days, status) {
        if (days.length === 1) return days[0].full;
        if (days.length === 2) {
            return status === 'weekend'
                ? `${days[0].full} / ${days[1].full}`
                : `${days[0].full} & ${days[1].full}`;
        }
        return days.map((d) => d.full).join(', ');
    }

    function appendSafeRoutineText(container, text) {
        const marker = 'สตอรี่ IG';
        const idx = text.indexOf(marker);
        if (idx === -1) {
            container.appendChild(document.createTextNode(text));
            return;
        }
        if (idx > 0) {
            container.appendChild(document.createTextNode(text.slice(0, idx)));
        }
        const a = document.createElement('a');
        a.href = 'https://www.instagram.com/palampampamx/';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = marker;
        container.appendChild(a);
        const rest = text.slice(idx + marker.length);
        if (rest) {
            container.appendChild(document.createTextNode(rest));
        }
    }

    function renderNotionSchedule(schedule) {
        if (!Array.isArray(schedule) || schedule.length === 0) return;

        const weekStrip = document.getElementById('week-strip');
        const routineList = document.getElementById('routine-list');

        if (weekStrip) {
            const frag = document.createDocumentFragment();
            schedule.forEach((item) => {
                const span = document.createElement('span');
                const statusClass =
                    item.status === 'live'
                        ? 'is-stream-live'
                        : item.status === 'weekend'
                          ? 'is-stream-weekend'
                          : item.status === 'event'
                            ? 'is-stream-event'
                            : 'is-rest';
                span.className = `week-day ${statusClass}`;
                span.dataset.day = String(item.day);
                span.textContent = item.short;
                frag.appendChild(span);
            });
            weekStrip.replaceChildren(frag);
        }

        if (routineList) {
            const activeDays = schedule.filter(
                (item) => item.status === 'live' || item.status === 'weekend' || item.status === 'event'
            );
            const groups = [];
            const groupMap = new Map();

            activeDays.forEach((item) => {
                const key = `${item.status}||${item.time || ''}||${item.title || ''}`;
                if (!groupMap.has(key)) {
                    const group = {
                        status: item.status,
                        time: item.time || '',
                        title: item.title || '',
                        days: [],
                    };
                    groupMap.set(key, group);
                    groups.push(group);
                }
                groupMap.get(key).days.push(item);
            });

            const frag = document.createDocumentFragment();

            if (groups.length === 0) {
                const li = document.createElement('li');
                li.className = 'routine-row';
                li.dataset.days = '';
                const p = document.createElement('p');
                p.className = 'routine-desc';
                appendSafeRoutineText(p, '😴 สัปดาห์นี้พักไลฟ์ชั่วคราว แวะติดตามอัปเดตในสตอรี่ IG น้า');
                li.appendChild(p);
                frag.appendChild(li);
            } else {
                groups.forEach((group) => {
                    const li = document.createElement('li');
                    li.className = 'routine-row';
                    li.dataset.days = group.days.map((d) => d.day).join(',');
                    if (group.status === 'event') li.dataset.event = '1';

                    const top = document.createElement('div');
                    top.className = 'routine-top';

                    const badge = document.createElement('span');
                    const badgeClass =
                        group.status === 'weekend'
                            ? 'badge-weekend'
                            : group.status === 'event'
                              ? 'badge-event'
                              : 'badge-live';
                    badge.className = `day-badge ${badgeClass}`;
                    badge.textContent = formatDayGroupLabel(group.days, group.status);
                    top.appendChild(badge);

                    if (group.time) {
                        const timeEl = document.createElement('span');
                        timeEl.className = 'time-text';
                        timeEl.textContent = group.time;
                        top.appendChild(timeEl);
                    }

                    li.appendChild(top);

                    const desc = document.createElement('p');
                    desc.className = 'routine-desc';
                    const rawTitle =
                        group.title ||
                        (group.status === 'weekend'
                            ? 'Weekend Live บางอาทิตย์ ประกาศในสตอรี่ IG จ้า!'
                            : group.status === 'event'
                              ? 'ออกอีเวนต์ / งานนอก ติดตามอัปเดตในสตอรี่ IG จ้า!'
                              : 'YouTube Live นั่งเล่นเกมคุยเล่นกัน');
                    const hasLeadingEmoji = /^[\p{Extended_Pictographic}]/u.test(rawTitle);
                    const prefix = hasLeadingEmoji
                        ? ''
                        : group.status === 'weekend'
                          ? '🎉 '
                          : group.status === 'event'
                            ? '🎪 '
                            : '🔴 ';
                    appendSafeRoutineText(desc, `${prefix}${rawTitle}`);
                    li.appendChild(desc);

                    frag.appendChild(li);
                });
            }

            routineList.replaceChildren(frag);
        }

        const { day } = getBangkokTimeParts();
        highlightTodaySchedule(day);
    }

    function renderNotionStats(stats) {
        if (!Array.isArray(stats) || stats.length === 0) return;
        const statsStrip = document.getElementById('stats-strip');
        if (!statsStrip) return;

        const frag = document.createDocumentFragment();
        stats.forEach((item) => {
            if (!item?.platform || !item?.count) return;
            const pill = document.createElement('div');
            pill.className = 'stat-pill';
            const label = document.createElement('span');
            label.textContent = item.platform;
            const value = document.createElement('strong');
            value.textContent = item.count;
            pill.appendChild(label);
            pill.appendChild(value);
            frag.appendChild(pill);
        });
        if (frag.childNodes.length > 0) {
            statsStrip.replaceChildren(frag);
        }
    }

    async function loadHubConfig() {
        if (!LIVE_TRACKER_CONFIG.workerUrl) return;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        try {
            const base = LIVE_TRACKER_CONFIG.workerUrl.replace(/\/+$/, '').replace(/\/live$/, '');
            const res = await fetch(`${base}/config`, { signal: controller.signal });
            if (!res.ok) return;
            const data = await res.json();
            if (data?.ok) {
                renderNotionSchedule(data.schedule);
                renderNotionStats(data.stats);
            }
        } catch {
            // Keep static HTML fallback seamlessly
        } finally {
            clearTimeout(timeoutId);
        }
    }

    updateDailyStatus();
    checkYouTubeLive();
    loadHubConfig();

    setInterval(() => {
        if (!document.hidden) updateDailyStatus();
    }, 60000);

    if (LIVE_TRACKER_CONFIG.workerUrl) {
        setInterval(() => {
            if (!document.hidden) checkYouTubeLive();
        }, 60000);

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && Date.now() - lastLiveCheckAt > 45000) {
                checkYouTubeLive();
            }
        });
    }

    if (avatarTrigger && new URLSearchParams(window.location.search).get('preview') === '1') {
        avatarTrigger.classList.add('is-previewable');
        avatarTrigger.title = 'คลิกเพื่อลองสลับดูตัวอย่างสถานะ LIVE';
        avatarTrigger.addEventListener('click', () => {
            manualLivePreview = !manualLivePreview;
            updateDailyStatus();
            showToast(manualLivePreview ? 'เปิดตัวอย่างตอนกำลัง LIVE 🔴' : 'สลับกลับสถานะปกติแล้ว ✨');
        });
    }

    // --- Copy Email Helper (works inside IG / TikTok In-App Browsers) ---
    document.querySelectorAll('[data-copy-email]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const email = btn.getAttribute('data-copy-email') || '';
            if (!email) return;
            try {
                await navigator.clipboard.writeText(email);
                showToast(`คัดลอกอีเมล ${email} แล้ว 📋`);
            } catch {
                const tmp = document.createElement('input');
                tmp.value = email;
                document.body.appendChild(tmp);
                tmp.select();
                document.execCommand('copy');
                tmp.remove();
                showToast(`คัดลอกอีเมล ${email} แล้ว 📋`);
            }
        });
    });

    // --- Q&A Secret Letterbox ---
    const qnaForm = document.getElementById('qna-form');
    const qnaInput = document.getElementById('qna-input');
    const qnaName = document.getElementById('qna-name');
    const qnaWebsite = document.getElementById('qna-website');
    const qnaSendBtn = document.getElementById('qna-send-btn');
    const qnaSendLabel = document.getElementById('qna-send-label');
    const qnaReceipt = document.getElementById('qna-receipt');

    function showQnaSuccessReceipt() {
        if (!qnaReceipt) return;
        qnaReceipt.innerHTML =
            '📮 ส่งถึงแปมแล้ว! เดี๋ยวแอบไปตอบในไลฟ์ <a href="https://www.youtube.com/@palampampamx" target="_blank" rel="noopener noreferrer">YouTube</a> / <a href="https://www.instagram.com/palampampamx/" target="_blank" rel="noopener noreferrer">สตอรี่ IG</a> น้า กดฟอลรอฟังได้เลย 💌';
        qnaReceipt.classList.remove('hidden');
    }

    if (qnaForm) {
        qnaForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const message = (qnaInput?.value || '').trim();
            if (!message) {
                showToast('พิมพ์ข้อความก่อนหย่อนจดหมายน้า ✍️');
                qnaInput?.focus();
                return;
            }

            const typedName = (qnaName?.value || '').trim();
            const sender = typedName || 'Anonymous';
            const payload = {
                topic: 'ทั่วไป',
                sender,
                message,
                website: qnaWebsite?.value || '',
            };

            const qnaEndpoint = getQnaEndpointUrl();
            if (qnaEndpoint) {
                if (qnaSendBtn) qnaSendBtn.disabled = true;
                if (qnaSendLabel) qnaSendLabel.textContent = 'กำลังหย่อนจดหมาย...';
                try {
                    const isGas = qnaEndpoint.includes('script.google.com');
                    const res = await fetch(qnaEndpoint, {
                        method: 'POST',
                        headers: isGas
                            ? { 'Content-Type': 'text/plain;charset=utf-8' }
                            : { 'Content-Type': 'application/json', Accept: 'application/json' },
                        body: JSON.stringify(payload),
                    });
                    if (!res.ok) {
                        let errMsg = 'ส่งไม่สำเร็จชั่วคราว ลองกดอีกทีนะค้าบ';
                        try {
                            const errJson = await res.json();
                            if (res.status === 429 && errJson?.error) errMsg = errJson.error;
                        } catch {
                            // ignore parse error
                        }
                        throw new Error(errMsg);
                    }
                    showQnaSuccessReceipt();
                    showToast('หย่อนจดหมายลงตู้เรียบร้อย 💌');
                    qnaInput.value = '';
                } catch (err) {
                    showToast(err?.message || 'ส่งไม่สำเร็จชั่วคราว ลองกดอีกทีนะค้าบ');
                } finally {
                    if (qnaSendBtn) qnaSendBtn.disabled = false;
                    if (qnaSendLabel) qnaSendLabel.textContent = 'หย่อนจดหมาย 💌';
                }
                return;
            }

            try {
                const existing = JSON.parse(localStorage.getItem('palamx_qna_drafts') || '[]');
                existing.unshift({ ...payload, createdAt: new Date().toISOString() });
                localStorage.setItem('palamx_qna_drafts', JSON.stringify(existing.slice(0, 50)));
            } catch {
                // ignore storage errors
            }

            showQnaSuccessReceipt();
            showToast('หย่อนลงตู้ตัวอย่างแล้ว 💌');
            qnaInput.value = '';
        });
    }

    // --- Work Inquiry & Stats Modal (with accessible focus trap & restoration) ---
    const workModal = document.getElementById('work-modal');
    const openBtns = [
        document.getElementById('open-work-modal'),
        document.getElementById('open-work-modal-card'),
    ].filter(Boolean);
    const closeBtn = document.getElementById('close-work-modal');
    let lastFocusedElement = null;

    function openModal() {
        if (!workModal) return;
        lastFocusedElement = document.activeElement;
        workModal.classList.add('is-open');
        workModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        closeBtn?.focus();
    }

    function closeModal() {
        if (!workModal) return;
        workModal.classList.remove('is-open');
        workModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
            lastFocusedElement = null;
        }
    }

    openBtns.forEach((btn) => btn.addEventListener('click', openModal));
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    if (workModal) {
        workModal.addEventListener('click', (e) => {
            if (e.target === workModal) closeModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (!workModal?.classList.contains('is-open')) return;
        if (e.key === 'Escape') {
            closeModal();
            return;
        }
        if (e.key === 'Tab') {
            const focusables = Array.from(
                workModal.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')
            );
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
});
