/**
 * Palampampamx — Front Door & Link Hub Config
 */
const LIVE_TRACKER_CONFIG = {
    channelHandle: '@palampampamx',
    channelId: 'UCxkUdaWSjlfXAzycTmIYqmw',
    defaultChannelUrl: 'https://www.youtube.com/@palampampamx',
    // ใส่ URL ของ Cloudflare Worker (จาก youtube-live-worker.js) เพื่อเช็ก YouTube Live อัตโนมัติแบบ Real-time
    // เช่น 'https://palamx-hub.yourname.workers.dev' (ถ้าระบุไว้ Q&A จะส่งเข้า /qna ของ Worker นี้ให้อัตโนมัติด้วย)
    workerUrl: 'https://palamx-hub.palamx.workers.dev',
};

const POLAROID_GAME_TAG = {
    // ป้ายเกมมุมรูปโพลารอยด์ตอนยังไม่ไลฟ์ (ถ้าไลฟ์ YouTube อยู่จะจับชื่อเกมจาก YouTube หรือหัวข้อไลฟ์ให้อัตโนมัติ)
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
    // ใส่ URL รับข้อมูลแบบเงียบหลังบ้านแยกต่างหากได้ (หรือปล่อยว่างไว้ ถ้าใส่ LIVE_TRACKER_CONFIG.workerUrl แล้วจะยิงเข้า Worker /qna ให้อัตโนมัติ)
    endpointUrl: '',
};

function getQnaEndpointUrl() {
    if (QNA_CONFIG.endpointUrl) return QNA_CONFIG.endpointUrl;
    if (LIVE_TRACKER_CONFIG.workerUrl) {
        const base = LIVE_TRACKER_CONFIG.workerUrl.replace(/\/+$/, '').replace(/\/live$/, '');
        return `${base}/qna`;
    }
    return '';
}

document.addEventListener('DOMContentLoaded', () => {
    const statusPill = document.getElementById('live-status-pill');
    const statusText = document.getElementById('status-text');
    const heroYtBtn = document.getElementById('hero-yt-btn');
    const heroYtLabel = document.getElementById('hero-yt-label');
    const polaroidGameTag = document.getElementById('polaroid-game-tag');
    const avatarTrigger = document.getElementById('avatar-trigger');
    const toastEl = document.getElementById('toast');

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

    function getBangkokNow() {
        const now = new Date();
        const bkkStr = now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' });
        return new Date(bkkStr);
    }

    function applyLiveButtonState(isLive, streamUrl) {
        if (!heroYtBtn || !heroYtLabel) return;
        if (isLive) {
            heroYtBtn.href = streamUrl || `${LIVE_TRACKER_CONFIG.defaultChannelUrl}/live`;
            heroYtLabel.textContent = '🔴 กำลัง LIVE อยู่! แวะมาคุยกันเลย';
        } else {
            heroYtBtn.href = LIVE_TRACKER_CONFIG.defaultChannelUrl;
            heroYtLabel.textContent = 'แวะไปบ้านหลัก (YouTube)';
        }
    }

    function updateDailyStatus() {
        const bkk = getBangkokNow();
        const day = bkk.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
        const timeNum = bkk.getHours() * 60 + bkk.getMinutes();

        // Highlight today's row in Live Schedule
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
        if (!LIVE_TRACKER_CONFIG.workerUrl) return;
        try {
            const base = LIVE_TRACKER_CONFIG.workerUrl.replace(/\/+$/, '');
            const liveEndpoint = base.includes('?') ? base : `${base}/live`;
            const sep = liveEndpoint.includes('?') ? '&' : '?';
            const url = `${liveEndpoint}${sep}channel=${encodeURIComponent(LIVE_TRACKER_CONFIG.channelId)}`;
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            detectedLive = {
                isLive: Boolean(data.isLive),
                streamUrl: data.streamUrl || null,
                title: data.title || null,
                game: data.game || null,
            };
            updateDailyStatus();
        } catch {
            // Silent fallback
        }
    }

    updateDailyStatus();
    checkYouTubeLive();
    setInterval(updateDailyStatus, 60000);
    if (LIVE_TRACKER_CONFIG.workerUrl) {
        setInterval(checkYouTubeLive, 60000);
    }

    if (avatarTrigger && new URLSearchParams(window.location.search).get('preview') === '1') {
        avatarTrigger.title = 'คลิกเพื่อลองสลับดูตัวอย่างสถานะ LIVE';
        avatarTrigger.addEventListener('click', () => {
            manualLivePreview = !manualLivePreview;
            updateDailyStatus();
            showToast(manualLivePreview ? 'เปิดตัวอย่างตอนกำลัง LIVE 🔴' : 'สลับกลับสถานะปกติแล้ว ✨');
        });
    }

    // --- Q&A Secret Letterbox (single name field: blank = Anonymous) ---
    const qnaForm = document.getElementById('qna-form');
    const qnaInput = document.getElementById('qna-input');
    const qnaName = document.getElementById('qna-name');
    const qnaSendBtn = document.getElementById('qna-send-btn');
    const qnaReceipt = document.getElementById('qna-receipt');
    let selectedTopic = '';

    document.querySelectorAll('#qna-prompts .prompt-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            const wasActive = chip.classList.contains('is-active');
            document.querySelectorAll('#qna-prompts .prompt-chip').forEach((c) => c.classList.remove('is-active'));
            if (wasActive) {
                selectedTopic = '';
            } else {
                chip.classList.add('is-active');
                selectedTopic = chip.dataset.topic || '';
            }
        });
    });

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
                topic: selectedTopic || 'ทั่วไป',
                sender,
                message,
                createdAt: new Date().toISOString(),
            };

            const qnaEndpoint = getQnaEndpointUrl();
            if (qnaEndpoint) {
                if (qnaSendBtn) qnaSendBtn.disabled = true;
                try {
                    const isGas = qnaEndpoint.includes('script.google.com');
                    const res = await fetch(qnaEndpoint, {
                        method: 'POST',
                        headers: isGas
                            ? { 'Content-Type': 'text/plain;charset=utf-8' }
                            : { 'Content-Type': 'application/json', Accept: 'application/json' },
                        body: JSON.stringify(payload),
                    });
                    if (!res.ok) throw new Error('Submit failed');
                    if (qnaReceipt) {
                        qnaReceipt.textContent = `📮 หย่อนจดหมายลงตู้เรียบร้อยแล้ว! (${payload.topic} · ${payload.sender}) 💌`;
                        qnaReceipt.classList.remove('hidden');
                    }
                    showToast('หย่อนจดหมายลงตู้เรียบร้อย 💌');
                    qnaInput.value = '';
                } catch {
                    showToast('ส่งไม่สำเร็จชั่วคราว ลองกดอีกทีนะค้าบ');
                } finally {
                    if (qnaSendBtn) qnaSendBtn.disabled = false;
                }
                return;
            }

            try {
                const existing = JSON.parse(localStorage.getItem('palamx_qna_drafts') || '[]');
                existing.unshift(payload);
                localStorage.setItem('palamx_qna_drafts', JSON.stringify(existing.slice(0, 50)));
            } catch {
                // ignore storage errors
            }

            if (qnaReceipt) {
                qnaReceipt.textContent = `📮 หย่อนจดหมายลงตู้ตัวอย่างแล้ว! (${payload.topic} · ${payload.sender}) 💌`;
                qnaReceipt.classList.remove('hidden');
            }
            showToast('หย่อนลงตู้ตัวอย่างแล้ว 💌');
            qnaInput.value = '';
        });
    }

    // --- Work Inquiry & Stats Modal ---
    const workModal = document.getElementById('work-modal');
    const openBtns = [
        document.getElementById('open-work-modal'),
        document.getElementById('open-work-modal-card'),
    ].filter(Boolean);
    const closeBtn = document.getElementById('close-work-modal');

    function openModal() {
        if (!workModal) return;
        workModal.classList.add('is-open');
        workModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        if (!workModal) return;
        workModal.classList.remove('is-open');
        workModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    openBtns.forEach((btn) => btn.addEventListener('click', openModal));
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    if (workModal) {
        workModal.addEventListener('click', (e) => {
            if (e.target === workModal) closeModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && workModal?.classList.contains('is-open')) {
            closeModal();
        }
    });
});
