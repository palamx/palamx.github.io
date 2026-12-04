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

const POLAROID_GAME_TAG = {
    defaultTag: 'Zelda 🎮',
    keywords: [
        { match: /zelda|เซลด้า/i, label: 'Zelda 🎮' },
        { match: /pok[eé]mon.*(tcg|pocket|card|การ์ด)|ptcg|\btcg\b|การ์ด/i, label: 'Pokémon TCG 🃏' },
        { match: /pok[eé]mon|โปเกมอน/i, label: 'Pokémon 🐾' },
        { match: /monster\s*hunter|mhw|mhr|mh\s*wilds|มอนฮัน/i, label: 'Monster Hunter ⚔️' },
        { match: /mario\s*kart|มาริโอ้/i, label: 'Mario Kart 🏎️' },
        { match: /valorant/i, label: 'Valorant 🎯' },
        { match: /minecraft/i, label: 'Minecraft 🧱' },
        { match: /genshin|honkai|star\s*rail|zenless/i, label: 'HoYoverse ✨' },
        { match: /chat|เม้าท์|คุย/i, label: 'Just Chatting 💬' },
    ],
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
        '.btn, .strip-btn, .social-tile, .now-compact-item, .support-big-btn, .copy-email-pill, .modal-close';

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
    const polaroidGameTag = document.getElementById('polaroid-game-tag');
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

    function updatePolaroidGameTag(liveTitle, liveGame, isLive = false) {
        if (!polaroidGameTag) return;
        if (isLive) {
            const haystack = `${liveGame || ''} ${liveTitle || ''}`.trim();
            if (haystack) {
                const matched = POLAROID_GAME_TAG.keywords.find((k) => k.match.test(haystack));
                if (matched) {
                    polaroidGameTag.textContent = matched.label;
                    return;
                }
            }
            if (liveGame) {
                polaroidGameTag.textContent = `${liveGame} 🎮`;
                return;
            }
            polaroidGameTag.textContent = 'LIVE 🔴';
            return;
        }
        polaroidGameTag.textContent = POLAROID_GAME_TAG.defaultTag;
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
        document.querySelectorAll('.routine-row').forEach((row) => {
            const days = (row.dataset.days || '').split(',').map(Number);
            const badge = row.querySelector('.day-badge');
            const oldMarker = row.querySelector('.today-marker');
            if (oldMarker) oldMarker.remove();

            if (days.includes(day)) {
                row.classList.add('is-today');
                if (badge) {
                    const marker = document.createElement('span');
                    marker.className = 'today-marker';
                    marker.textContent = 'วันนี้';
                    badge.appendChild(marker);
                }
            } else {
                row.classList.remove('is-today');
            }
        });
    }

    function updateDailyStatus() {
        const { day, timeNum } = getBangkokTimeParts();
        highlightTodaySchedule(day);

        if (!statusPill || !statusText) return;

        if (detectedLive.isLive || manualLivePreview) {
            statusPill.classList.add('is-live');
            if (detectedLive.isLive) {
                const titleHint = detectedLive.title ? ` — ${detectedLive.title}` : '';
                statusText.textContent = `🔴 LIVE NOW บน YouTube! แวะมาคุยกันเร็ว${titleHint}`;
                applyLiveButtonState(true, detectedLive.streamUrl);
                updatePolaroidGameTag(detectedLive.title, detectedLive.game, true);
            } else {
                statusText.textContent = '🔴 LIVE NOW บน YouTube! (ตัวอย่างตอนกำลังไลฟ์)';
                applyLiveButtonState(true, null);
                updatePolaroidGameTag(null, null, true);
            }
            return;
        }

        // Avoid flashing offline schedule message during the first brief Worker check
        if (!initialLiveCheckDone) return;

        statusPill.classList.remove('is-live');
        applyLiveButtonState(false, null);
        updatePolaroidGameTag(null, null, false);

        if (day === 1 || day === 3) {
            if (timeNum >= 600 && timeNum <= 750) {
                statusPill.classList.add('is-live');
                statusText.textContent = '🔴 น่าจะกำลังไลฟ์เช้าอยู่น้า แวะดูใน YouTube ได้เลย!';
            } else if (timeNum < 600) {
                statusText.textContent = '☀️ เช้านี้มีไลฟ์ 10:00 น. น้า อย่าลืมแวะมาคุยกัน!';
            } else if (timeNum >= 1140) {
                statusText.textContent = '🃏 ค่ำนี้น่าจะแวะไปตียิมการ์ดแถวร้านการ์ด!';
            } else {
                statusText.textContent = '✨ ไลฟ์เช้าจบแล้วว เจอกันใหม่รอบหน้านะ!';
            }
            return;
        }

        if (day === 2 || day === 4 || day === 5) {
            statusText.textContent = '💤 วันนี้ไม่ได้เปิดไลฟ์น้า เจอกัน จ./พ. 10:00 น. บน YouTube!';
            return;
        }

        if (timeNum >= 810 && timeNum <= 930) {
            statusText.textContent = '🎉 เสาร์-อาทิตย์แวะส่องใน YouTube หรือสตอรี่ IG ดูน้าว่าเปิดไลฟ์มั้ย!';
        } else {
            statusText.textContent = '🎮 วันหยุดนี้บางอาทิตย์ก็หนีไปวิ่งเล่น มีไรเดี๋ยวบอกในสตอรี่ IG นะ!';
        }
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

    updateDailyStatus();
    checkYouTubeLive();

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
                    if (qnaReceipt) {
                        qnaReceipt.textContent = `📮 หย่อนจดหมายถึงแปมเรียบร้อยแล้ว! (${payload.sender}) 💌`;
                        qnaReceipt.classList.remove('hidden');
                    }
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

            if (qnaReceipt) {
                qnaReceipt.textContent = `📮 หย่อนจดหมายลงตู้ตัวอย่างแล้ว! (${payload.sender}) 💌`;
                qnaReceipt.classList.remove('hidden');
            }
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
