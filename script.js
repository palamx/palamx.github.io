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
        '.btn, .strip-btn, .social-tile, .support-big-btn, .copy-email-pill, .modal-close, .week-day, .schedule-toggle-btn, .next-jump-btn';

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

    const DEFAULT_SCHEDULE = [
        {
            day: 1,
            short: 'จ',
            full: 'จันทร์',
            status: 'live',
            time: '10:00–12:30 น.',
            title: 'Morning Live',
            subtitle: 'นั่งเล่นเกมคุยเล่นเป็นเพื่อนช่วงเช้า',
        },
        { day: 2, short: 'อ', full: 'อังคาร', status: 'rest', time: '', title: '' },
        {
            day: 3,
            short: 'พ',
            full: 'พุธ',
            status: 'live',
            time: '10:00–12:30 น.',
            title: 'Morning Live',
            subtitle: 'นั่งเล่นเกมคุยเล่นเป็นเพื่อนช่วงเช้า',
        },
        { day: 4, short: 'พฤ', full: 'พฤหัสบดี', status: 'rest', time: '', title: '' },
        { day: 5, short: 'ศ', full: 'ศุกร์', status: 'rest', time: '', title: '' },
        {
            day: 6,
            short: 'ส',
            full: 'เสาร์',
            status: 'weekend',
            time: '',
            title: 'Weekend Live',
            subtitle: 'มีบางอาทิตย์ ประกาศแจ้งล่วงหน้าใน สตอรี่ IG จ้า!',
        },
        {
            day: 0,
            short: 'อา',
            full: 'อาทิตย์',
            status: 'weekend',
            time: '',
            title: 'Weekend Live',
            subtitle: 'มีบางอาทิตย์ ประกาศแจ้งล่วงหน้าใน สตอรี่ IG จ้า!',
        },
    ];

    const weekStripEl = document.getElementById('week-strip');
    const scheduleDetailEl = document.getElementById('schedule-detail');
    const routineListEl = document.getElementById('routine-list');
    const scheduleToggleBtn = document.getElementById('schedule-toggle-all');

    let currentSchedule = DEFAULT_SCHEDULE.slice();
    let selectedScheduleDay = getBangkokTimeParts().day;
    let showAllSchedule = false;

    function findNextStreamItem(schedule, fromDay) {
        const byDay = new Map(schedule.map((item) => [item.day, item]));
        for (let offset = 1; offset <= 7; offset += 1) {
            const candidate = byDay.get((fromDay + offset) % 7);
            if (candidate && (candidate.status === 'live' || candidate.status === 'weekend')) {
                return candidate;
            }
        }
        for (let offset = 1; offset <= 7; offset += 1) {
            const candidate = byDay.get((fromDay + offset) % 7);
            if (candidate && candidate.status === 'event') {
                return candidate;
            }
        }
        return null;
    }

    function getStatusPrefix(status, text) {
        if (/^[\p{Extended_Pictographic}]/u.test(text || '')) return '';
        if (status === 'weekend') return '✨ ';
        if (status === 'event') return '🎪 ';
        if (status === 'live') return '🔴 ';
        return '😴 ';
    }

    function syncScheduleViewMode() {
        if (scheduleDetailEl) scheduleDetailEl.hidden = showAllSchedule;
        if (routineListEl) routineListEl.hidden = !showAllSchedule;
        if (scheduleToggleBtn) {
            scheduleToggleBtn.setAttribute('aria-pressed', String(showAllSchedule));
            scheduleToggleBtn.textContent = showAllSchedule ? 'ดูรายวัน' : 'ดูทั้งหมด';
        }
    }

    function renderWeekStrip(todayDay) {
        if (!weekStripEl) return;
        const frag = document.createDocumentFragment();
        currentSchedule.forEach((item) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'tab');

            const statusClass =
                item.status === 'live'
                    ? 'is-stream-live'
                    : item.status === 'weekend'
                      ? 'is-stream-weekend'
                      : item.status === 'event'
                        ? 'is-stream-event'
                        : 'is-rest';

            const isToday = item.day === todayDay;
            const isSelected = !showAllSchedule && item.day === selectedScheduleDay;

            btn.className = `week-day ${statusClass}`;
            if (isToday) btn.classList.add('is-today');
            if (isSelected) btn.classList.add('is-selected');
            btn.dataset.day = String(item.day);
            btn.setAttribute('aria-selected', String(isSelected));

            const statusText =
                item.status === 'live'
                    ? 'มีไลฟ์'
                    : item.status === 'weekend'
                      ? 'ไลฟ์สุดสัปดาห์'
                      : item.status === 'event'
                        ? 'งานนอก / อีเวนต์'
                        : 'วันพัก';
            btn.setAttribute('aria-label', `วัน${item.full} ${statusText}${isToday ? ' (วันนี้)' : ''}`);

            const label = document.createElement('span');
            label.className = 'week-day-label';
            label.textContent = item.short;

            const dot = document.createElement('span');
            dot.className = 'week-day-dot';
            dot.setAttribute('aria-hidden', 'true');

            btn.appendChild(label);
            btn.appendChild(dot);
            frag.appendChild(btn);
        });
        weekStripEl.replaceChildren(frag);
    }

    function renderDayDetail(todayDay) {
        if (!scheduleDetailEl) return;
        const item =
            currentSchedule.find((d) => d.day === selectedScheduleDay) ||
            currentSchedule.find((d) => d.day === todayDay) ||
            currentSchedule[0];
        if (!item) return;

        const isToday = item.day === todayDay;
        const todayItem = currentSchedule.find((d) => d.day === todayDay);
        const todayHasStream = Boolean(todayItem && (todayItem.status === 'live' || todayItem.status === 'weekend'));
        const nextStreamFromToday = todayHasStream ? null : findNextStreamItem(currentSchedule, todayDay);
        const isNextHighlight = !isToday && nextStreamFromToday && nextStreamFromToday.day === item.day;

        const card = document.createElement('div');
        card.className = `schedule-detail-card is-${item.status}`;
        if (isToday && item.status !== 'rest') {
            card.classList.add('is-today-highlight');
        }

        const top = document.createElement('div');
        top.className = 'routine-top';

        const badges = document.createElement('div');
        badges.className = 'schedule-badges';

        const dayBadge = document.createElement('span');
        const badgeClass =
            item.status === 'weekend'
                ? 'badge-weekend'
                : item.status === 'event'
                  ? 'badge-event'
                  : item.status === 'live'
                    ? 'badge-live'
                    : 'badge-rest';
        dayBadge.className = `day-badge ${badgeClass}`;
        dayBadge.textContent = `วัน${item.full}`;
        badges.appendChild(dayBadge);

        if (isToday) {
            const todayPill = document.createElement('span');
            todayPill.className = 'today-marker';
            todayPill.textContent = 'วันนี้';
            badges.appendChild(todayPill);
        } else if (isNextHighlight) {
            const nextPill = document.createElement('span');
            nextPill.className = 'next-marker';
            nextPill.textContent = 'ไลฟ์ถัดไป';
            badges.appendChild(nextPill);
        }

        if (item.status === 'event') {
            const eventPill = document.createElement('span');
            eventPill.className = 'event-marker';
            eventPill.textContent = 'งานนอก';
            badges.appendChild(eventPill);
        }

        top.appendChild(badges);

        if (item.time) {
            const timeEl = document.createElement('span');
            timeEl.className = 'time-text';
            timeEl.textContent = item.time;
            top.appendChild(timeEl);
        }

        card.appendChild(top);

        if (item.status === 'rest') {
            const titleEl = document.createElement('p');
            titleEl.className = 'schedule-detail-title';
            titleEl.textContent = isToday ? '😴 วันนี้แปมพักผ่อน' : '😴 วันพักไลฟ์';
            card.appendChild(titleEl);

            const descEl = document.createElement('p');
            descEl.className = 'routine-desc';
            appendSafeRoutineText(
                descEl,
                item.title || 'ชาร์จแบตเตรียมลุยไลฟ์หน้า แวะดูคลิปย้อนหลังหรือติดตามอัปเดตใน สตอรี่ IG รอได้เลยน้า'
            );
            card.appendChild(descEl);

            const nextUpcoming = findNextStreamItem(currentSchedule, item.day);
            if (nextUpcoming) {
                const jumpRow = document.createElement('div');
                jumpRow.className = 'next-jump-row';
                const jumpBtn = document.createElement('button');
                jumpBtn.type = 'button';
                jumpBtn.className = 'next-jump-btn';
                jumpBtn.dataset.jumpDay = String(nextUpcoming.day);
                const nextLabel = nextUpcoming.status === 'event' ? 'คิวถัดไป' : 'ไลฟ์ถัดไป';
                const timeSuffix = nextUpcoming.time ? ` · ${nextUpcoming.time}` : '';
                jumpBtn.textContent = `${nextLabel}: วัน${nextUpcoming.full}${timeSuffix} →`;
                jumpRow.appendChild(jumpBtn);
                card.appendChild(jumpRow);
            }
        } else {
            const rawTitle =
                item.title ||
                (item.status === 'weekend'
                    ? 'Weekend Live'
                    : item.status === 'event'
                      ? 'ออกอีเวนต์ / งานนอก'
                      : 'YouTube Live');

            let mainTitle = rawTitle;
            let subDesc = item.subtitle || '';
            if (!subDesc && rawTitle.includes('\n')) {
                const parts = rawTitle.split('\n').map((s) => s.trim()).filter(Boolean);
                mainTitle = parts[0] || rawTitle;
                subDesc = parts.slice(1).join(' ');
            } else if (!subDesc && rawTitle.includes(' — ')) {
                const idx = rawTitle.indexOf(' — ');
                mainTitle = rawTitle.slice(0, idx).trim();
                subDesc = rawTitle.slice(idx + 3).trim();
            }

            if (!subDesc) {
                if (item.status === 'weekend' && !rawTitle.includes('สตอรี่ IG')) {
                    subDesc = 'มีบางอาทิตย์ ประกาศแจ้งล่วงหน้าใน สตอรี่ IG จ้า!';
                } else if (item.status === 'event' && !rawTitle.includes('สตอรี่ IG')) {
                    subDesc = 'ติดตามบรรยากาศและรายละเอียดเพิ่มเติมใน สตอรี่ IG น้า';
                }
            }

            const titleEl = document.createElement('p');
            titleEl.className = 'schedule-detail-title';
            appendSafeRoutineText(titleEl, `${getStatusPrefix(item.status, mainTitle)}${mainTitle}`);
            card.appendChild(titleEl);

            if (subDesc) {
                const descEl = document.createElement('p');
                descEl.className = 'routine-desc';
                appendSafeRoutineText(descEl, subDesc);
                card.appendChild(descEl);
            }
        }

        scheduleDetailEl.replaceChildren(card);
    }

    function renderRoutineList(todayDay) {
        if (!routineListEl) return;

        const activeDays = currentSchedule.filter(
            (item) => item.status === 'live' || item.status === 'weekend' || item.status === 'event'
        );
        const groups = [];
        const groupMap = new Map();

        activeDays.forEach((item) => {
            const key = `${item.status}||${item.time || ''}||${item.title || ''}||${item.subtitle || ''}`;
            if (!groupMap.has(key)) {
                const group = {
                    status: item.status,
                    time: item.time || '',
                    title: item.title || '',
                    subtitle: item.subtitle || '',
                    days: [],
                };
                groupMap.set(key, group);
                groups.push(group);
            }
            groupMap.get(key).days.push(item);
        });

        const todayItem = currentSchedule.find((d) => d.day === todayDay);
        const hasStreamToday = Boolean(todayItem && (todayItem.status === 'live' || todayItem.status === 'weekend'));
        const nextStream = hasStreamToday ? null : findNextStreamItem(currentSchedule, todayDay);

        const frag = document.createDocumentFragment();

        if (groups.length === 0) {
            const li = document.createElement('li');
            li.className = 'routine-row';
            li.dataset.days = '';
            const p = document.createElement('p');
            p.className = 'routine-desc';
            appendSafeRoutineText(p, '😴 สัปดาห์นี้พักไลฟ์ชั่วคราว แวะติดตามอัปเดตใน สตอรี่ IG น้า');
            li.appendChild(p);
            frag.appendChild(li);
        } else {
            groups.forEach((group) => {
                const li = document.createElement('li');
                li.className = 'routine-row';
                const groupDayNums = group.days.map((d) => d.day);
                li.dataset.days = groupDayNums.join(',');
                if (group.status === 'event') li.dataset.event = '1';

                const isTodayRow = groupDayNums.includes(todayDay);
                const isNextRow =
                    group.status !== 'event' && !hasStreamToday && nextStream && groupDayNums.includes(nextStream.day);

                li.classList.toggle('is-today', isTodayRow);
                li.classList.toggle('is-next', Boolean(isNextRow));

                const top = document.createElement('div');
                top.className = 'routine-top';

                const badgeWrap = document.createElement('div');
                badgeWrap.className = 'schedule-badges';

                const badge = document.createElement('span');
                const badgeClass =
                    group.status === 'weekend'
                        ? 'badge-weekend'
                        : group.status === 'event'
                          ? 'badge-event'
                          : 'badge-live';
                badge.className = `day-badge ${badgeClass}`;
                badge.textContent = formatDayGroupLabel(group.days, group.status);
                badgeWrap.appendChild(badge);

                if (isTodayRow || isNextRow) {
                    const marker = document.createElement('span');
                    marker.className = isTodayRow ? 'today-marker' : 'next-marker';
                    marker.textContent = isTodayRow ? 'วันนี้' : 'ไลฟ์ถัดไป';
                    badgeWrap.appendChild(marker);
                }

                if (group.status === 'event') {
                    const eventPill = document.createElement('span');
                    eventPill.className = 'event-marker';
                    eventPill.textContent = 'งานนอก';
                    badgeWrap.appendChild(eventPill);
                }

                top.appendChild(badgeWrap);

                if (group.time) {
                    const timeEl = document.createElement('span');
                    timeEl.className = 'time-text';
                    timeEl.textContent = group.time;
                    top.appendChild(timeEl);
                }

                li.appendChild(top);

                const desc = document.createElement('p');
                desc.className = 'routine-desc';
                const combinedTitle = [group.title, group.subtitle].filter(Boolean).join(' ');
                const rawTitle =
                    combinedTitle ||
                    (group.status === 'weekend'
                        ? 'Weekend Live บางอาทิตย์ ประกาศใน สตอรี่ IG จ้า!'
                        : group.status === 'event'
                          ? 'ออกอีเวนต์ / งานนอก ติดตามอัปเดตใน สตอรี่ IG จ้า!'
                          : 'YouTube Live นั่งเล่นเกมคุยเล่นกัน');
                appendSafeRoutineText(desc, `${getStatusPrefix(group.status, rawTitle)}${rawTitle}`);
                li.appendChild(desc);

                frag.appendChild(li);
            });
        }

        routineListEl.replaceChildren(frag);
    }

    function renderScheduleUI(todayDay = getBangkokTimeParts().day) {
        renderWeekStrip(todayDay);
        renderDayDetail(todayDay);
        renderRoutineList(todayDay);
        syncScheduleViewMode();
    }

    if (weekStripEl) {
        weekStripEl.addEventListener('click', (e) => {
            const btn = e.target.closest?.('.week-day');
            if (!btn) return;
            const dayNum = Number(btn.dataset.day);
            if (Number.isNaN(dayNum)) return;
            selectedScheduleDay = dayNum;
            showAllSchedule = false;
            renderScheduleUI();
        });

        weekStripEl.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const buttons = Array.from(weekStripEl.querySelectorAll('.week-day'));
            const idx = buttons.indexOf(document.activeElement);
            if (idx === -1) return;
            e.preventDefault();
            const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
            const nextBtn = buttons[nextIdx];
            const dayNum = Number(nextBtn.dataset.day);
            if (!Number.isNaN(dayNum)) {
                selectedScheduleDay = dayNum;
                showAllSchedule = false;
                renderScheduleUI();
                weekStripEl.querySelector(`.week-day[data-day="${dayNum}"]`)?.focus();
            }
        });
    }

    if (scheduleDetailEl) {
        scheduleDetailEl.addEventListener('click', (e) => {
            const jumpBtn = e.target.closest?.('.next-jump-btn');
            if (!jumpBtn) return;
            const targetDay = Number(jumpBtn.dataset.jumpDay);
            if (Number.isNaN(targetDay)) return;
            selectedScheduleDay = targetDay;
            showAllSchedule = false;
            renderScheduleUI();
        });
    }

    if (scheduleToggleBtn) {
        scheduleToggleBtn.addEventListener('click', () => {
            showAllSchedule = !showAllSchedule;
            renderScheduleUI();
        });
    }

    function updateDailyStatus() {
        const { day } = getBangkokTimeParts();
        renderScheduleUI(day);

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

        currentSchedule = schedule.map((item) => ({
            day: Number(item.day),
            short: item.short || '',
            full: item.full || '',
            status: item.status || 'rest',
            time: item.time || '',
            title: item.title || '',
            subtitle: '',
        }));

        if (!currentSchedule.some((d) => d.day === selectedScheduleDay)) {
            selectedScheduleDay = getBangkokTimeParts().day;
        }

        renderScheduleUI();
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
