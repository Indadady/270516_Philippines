        let mapInited = false;
        let currentMap = null;
        let mapLayers = [];
        let mapDrawSeq = 0;
        let activeBus = null;
        const osrmCache = {};
        const spots = {
            icn: { coords:[37.4602, 126.4407], title:'인천공항', color:'#64748b', icon:'✈️' },
            crk: { coords:[15.1859, 120.5600], title:'클락국제공항', color:'#0ea5e9', icon:'🛬' },
            jic: { coords:[16.37985, 120.57279], title:'JIC 캠퍼스', color:'#004098', icon:'🏫' },
            school: { coords:[16.4116, 120.5936], title:'현지학교(예정)', color:'#059669', icon:'🎒' },
            sanjuan: { coords:[16.6705, 120.3378], title:'산후안 해변', color:'#f59e0b', icon:'🏄' },
            mines: { coords:[16.4256, 120.6278], title:'마인즈뷰', color:'#8b5cf6', icon:'🌄' },
            burnham: { coords:[16.4110, 120.5930], title:'번햄파크', color:'#10b981', icon:'🌳' }
        };
        const LEG_INFO = {
            'icn>crk': { label: '인천→클락 직항', time: '심야 출발 · 새벽 도착\n편명·시각 미정' },
            'crk>icn': { label: '클락→인천 직항', time: '새벽 출발 · 아침 도착\n편명·시각 미정' }
        };
        const HOME_KEYS = ['icn'];
        const mapHints = {
            all: '전체 여정 — 인천 ↔ 클락 직항(점선) + 바기오·산후안 전용 차량 실제 도로 동선',
            day1: '1일차 — 인천공항 ✈️ 클락 방면 심야 출국',
            day2: '2일차 — 클락공항 → JIC Green Valley 캠퍼스 전용 벤 이동',
            day3: '3일차 — 캠퍼스 휴식 · 오리엔테이션',
            day4: '4일차 — 캠퍼스 정규 수업',
            day5: '5일차 — 캠퍼스 → 현지학교 방문(예정) → 캠퍼스',
            day6: '6일차 — 캠퍼스 정규 수업',
            day7: '7일차 — 캠퍼스 → 산후안 해변(또는 온천, 미정) → 캠퍼스',
            day8: '8일차 — 캠퍼스 → 마인즈뷰 · 번햄파크 등 바기오 시티투어 → 캠퍼스',
            day9: '9일차 — 캠퍼스 정규 수업',
            day10: '10일차 — 캠퍼스 → 현지학교 방문(예정) → 캠퍼스',
            day11: '11일차 — 캠퍼스 정규 수업',
            day12: '12일차 — 캠퍼스 정규 수업 · 학습 마무리',
            day13: '13일차 — 캠퍼스 졸업식 · 저녁 클락 이동',
            day14: '14일차 — 클락공항 ✈️ 인천공항 귀국'
        };
        function campusStay(maxZoom) {
            return { points: ['jic'], maxZoom: maxZoom || 13, lines: [] };
        }
        const routes = {
            all: {
                points: ['icn','crk','jic','school','sanjuan','mines','burnham'],
                maxZoom: 9,
                lines: [
                    { pts: ['icn','crk'], color: '#004098', mode: 'air' },
                    { pts: ['crk','jic'], color: '#0ea5e9' },
                    { pts: ['jic','school','jic'], color: '#059669' },
                    { pts: ['jic','sanjuan','jic'], color: '#f59e0b' },
                    { pts: ['jic','mines','burnham','jic'], color: '#8b5cf6' },
                    { pts: ['jic','school','jic'], color: '#059669' },
                    { pts: ['jic','crk'], color: '#0ea5e9' },
                    { pts: ['crk','icn'], color: '#004098', mode: 'air' }
                ]
            },
            day1: { points: ['icn','crk'], maxZoom: 5, lines: [{ pts: ['icn','crk'], color: '#004098', mode: 'air' }] },
            day2: { points: ['crk','jic'], maxZoom: 11, lines: [{ pts: ['crk','jic'], color: '#0ea5e9' }] },
            day3: campusStay(13),
            day4: campusStay(13),
            day5: { points: ['jic','school'], maxZoom: 12, lines: [{ pts: ['jic','school','jic'], color: '#059669' }] },
            day6: campusStay(13),
            day7: { points: ['jic','sanjuan'], maxZoom: 10, lines: [{ pts: ['jic','sanjuan','jic'], color: '#f59e0b' }] },
            day8: { points: ['jic','mines','burnham'], maxZoom: 12, lines: [{ pts: ['jic','mines','burnham','jic'], color: '#8b5cf6' }] },
            day9: campusStay(13),
            day10: { points: ['jic','school'], maxZoom: 12, lines: [{ pts: ['jic','school','jic'], color: '#059669' }] },
            day11: campusStay(13),
            day12: campusStay(13),
            day13: { points: ['jic','crk'], maxZoom: 11, lines: [{ pts: ['jic','crk'], color: '#0ea5e9' }] },
            day14: { points: ['crk','icn'], maxZoom: 5, lines: [{ pts: ['crk','icn'], color: '#004098', mode: 'air' }] }
        };

        function isMobileView(){ return window.matchMedia('(max-width:768px)').matches; }
        function pathMeters(path) {
            let total = 0;
            for (let i = 1; i < path.length; i++) total += L.latLng(path[i - 1]).distanceTo(L.latLng(path[i]));
            return total;
        }
        function formatApproxKm(meters) {
            if (!meters || meters <= 0) return '';
            if (meters < 800) return '약 ' + Math.max(100, Math.round(meters / 100) * 100) + 'm';
            const km = meters / 1000;
            if (km < 10) return '약 ' + (Math.round(km * 2) / 2) + 'km';
            if (km < 50) return '약 ' + Math.round(km) + 'km';
            if (km < 400) return '약 ' + Math.round(km / 5) * 5 + 'km';
            return '약 ' + (Math.round(km / 50) * 50).toLocaleString() + 'km';
        }
        function estimateSeconds(meters, mode) {
            if (!meters || meters <= 0) return 0;
            if (mode === 'air') return meters / (800 / 3.6);
            return meters / (28 / 3.6);
        }
        function groupTravelSeconds(seconds, mode) {
            if (!seconds || seconds <= 0) return 0;
            if (mode === 'air') return seconds;
            return Math.max(10 * 60, seconds * 1.3 + 8 * 60);
        }
        function formatApproxTime(seconds) {
            if (!seconds || seconds <= 0) return '';
            const min = Math.max(1, Math.ceil(seconds / 60));
            if (min < 55) return '약 ' + Math.max(10, Math.ceil(min / 5) * 5) + '분';
            const rounded = Math.ceil(min / 10) * 10;
            const h = Math.floor(rounded / 60);
            const m = rounded % 60;
            if (!h) return '약 ' + m + '분';
            if (!m) return '약 ' + h + '시간';
            return '약 ' + h + '시간 ' + m + '분';
        }
        function setMapDistance(fromKey, toKey, meters, seconds, mode) {
            const box = document.getElementById('map-distance');
            const legEl = document.getElementById('map-distance-leg');
            const timeEl = document.getElementById('map-distance-time');
            const kmEl = document.getElementById('map-distance-km');
            if (!box || !legEl || !timeEl || !kmEl) return;
            const info = LEG_INFO[fromKey + '>' + toKey] || {};
            const kmLabel = formatApproxKm(meters);
            const timeLabel = info.time || formatApproxTime(groupTravelSeconds(seconds, mode));
            if (!fromKey || (!kmLabel && !timeLabel)) {
                box.classList.add('hidden');
                return;
            }
            box.classList.remove('hidden');
            legEl.textContent = spots[fromKey].title + ' → ' + spots[toKey].title + (info.label ? ' (' + info.label + ')' : '');
            timeEl.textContent = timeLabel;
            kmEl.textContent = kmLabel && mode === 'air' ? '항공 직선 ' + kmLabel : kmLabel;
        }
        function pinIcon(spot) {
            return L.divIcon({
                className: 'custom-icon',
                html: `<div class="map-pin-wrap"><div class="map-pin-dot" style="background:${spot.color};">${spot.icon}</div><span class="map-pin-label">${spot.title}</span></div>`,
                iconSize: [96, 52],
                iconAnchor: [48, 16]
            });
        }
        const PLANE_REST_DEG = 45;
        const BUS_REST_DEG = 90;
        function bearingDeg(from, to) {
            const lat1 = from[0] * Math.PI / 180;
            const lat2 = to[0] * Math.PI / 180;
            const dLng = (to[1] - from[1]) * Math.PI / 180;
            const y = Math.sin(dLng) * Math.cos(lat2);
            const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
            return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        }
        function headingPair(latlngs, i) {
            const a = latlngs[Math.max(0, Math.min(i, latlngs.length - 1))];
            let j = Math.min(Math.max(i + 1, 1), latlngs.length - 1);
            while (j < latlngs.length - 1 && L.latLng(a).distanceTo(L.latLng(latlngs[j])) < 40) j++;
            return [a, latlngs[j]];
        }
        function vehicleCssTransform(mode, from, to) {
            if (!from || !to) return 'rotate(0deg)';
            if (L.latLng(from).distanceTo(L.latLng(to)) < 8) return null;
            const heading = bearingDeg(from, to);
            const rest = mode === 'air' ? PLANE_REST_DEG : BUS_REST_DEG;
            let rot = heading - rest;
            while (rot > 180) rot -= 360;
            while (rot < -180) rot += 360;
            if (mode !== 'air' && Math.abs(rot) > 90) {
                const flipRot = rot > 0 ? rot - 180 : rot + 180;
                return `scaleX(-1) rotate(${flipRot}deg)`;
            }
            return `rotate(${rot}deg)`;
        }
        function vehicleIcon(mode, from, to) {
            const emoji = mode === 'air' ? '✈️' : '🚌';
            const transform = vehicleCssTransform(mode, from, to) || 'rotate(0deg)';
            return L.divIcon({
                className: 'custom-icon',
                html: `<div class="map-bus" data-mode="${mode}" style="transform:${transform}">${emoji}</div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });
        }
        function applyVehicleHeading(marker, from, to, mode) {
            if (!marker || !from || !to) return;
            const transform = vehicleCssTransform(mode, from, to);
            if (!transform) return;
            const el = marker.getElement()?.querySelector('.map-bus');
            if (el) el.style.transform = transform;
        }
        function clearMapLayers() {
            if (activeBus) activeBus._aborted = true;
            activeBus = null;
            mapLayers.forEach(layer => {
                if (layer._aborted !== undefined) layer._aborted = true;
                currentMap.removeLayer(layer);
            });
            mapLayers = [];
        }
        async function roadPath(pts) {
            const key = pts.map(p => p.join(',')).join('|');
            if (osrmCache[key]) return osrmCache[key];
            try {
                const coords = pts.map(p => `${p[1]},${p[0]}`).join(';');
                const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
                const data = await res.json();
                if (data.code === 'Ok' && data.routes && data.routes[0]) {
                    const path = data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
                    const packed = { path, meters: data.routes[0].distance, seconds: data.routes[0].duration };
                    osrmCache[key] = packed;
                    return packed;
                }
            } catch (e) { /* straight fallback */ }
            const meters = pathMeters(pts);
            return { path: pts, meters, seconds: estimateSeconds(meters, 'drive') };
        }
        function lineDuration(pixelLength, routeKey) {
            const mobile = isMobileView();
            const allView = routeKey === 'all';
            const min = mobile ? (allView ? 2200 : 2800) : (allView ? 1200 : 1400);
            const max = mobile ? (allView ? 4200 : 5600) : (allView ? 2200 : 2800);
            const pxPerMs = mobile ? (allView ? 0.14 : 0.08) : 0.16;
            return Math.max(min, Math.min(max, pixelLength / pxPerMs));
        }
        function fitLeg(bounds, maxZoom) {
            return new Promise(resolve => {
                if (!currentMap) { resolve(); return; }
                const target = currentMap._getBoundsCenterZoom(bounds, { padding: [48, 48], maxZoom });
                const same = Math.abs(currentMap.getZoom() - target.zoom) < 0.05
                    && currentMap.getCenter().distanceTo(target.center) < 12;
                if (same) { resolve(); return; }
                let done = false;
                const finish = () => {
                    if (done) return;
                    done = true;
                    currentMap.off('moveend', finish);
                    resolve();
                };
                currentMap.once('moveend', finish);
                currentMap.fitBounds(bounds, { padding: [48, 48], maxZoom, duration: 0.45 });
                setTimeout(finish, 900);
            });
        }
        function moveMarkerAlong(marker, polyline, latlngs, duration, mode) {
            return new Promise(resolve => {
                if (!marker || !latlngs || latlngs.length < 2) { resolve(); return; }
                const dists = [0];
                let total = 0;
                for (let i = 1; i < latlngs.length; i++) {
                    total += L.latLng(latlngs[i - 1]).distanceTo(L.latLng(latlngs[i]));
                    dists.push(total);
                }
                if (total === 0) { resolve(); return; }
                const [h0a, h0b] = headingPair(latlngs, 0);
                applyVehicleHeading(marker, h0a, h0b, mode);
                if (polyline) polyline.setLatLngs([latlngs[0]]);
                const start = performance.now();
                const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                function frame(now) {
                    if (marker._aborted) { resolve(); return; }
                    const t = Math.min(1, (now - start) / duration);
                    const target = total * ease(t);
                    let i = 1;
                    while (i < dists.length && dists[i] < target) i++;
                    const a = latlngs[i - 1];
                    const b = latlngs[Math.min(i, latlngs.length - 1)];
                    const span = (dists[i] - dists[i - 1]) || 1;
                    const f = Math.max(0, Math.min(1, (target - dists[i - 1]) / span));
                    const pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
                    marker.setLatLng(pos);
                    if (polyline) {
                        const drawn = latlngs.slice(0, Math.max(i, 1));
                        drawn.push(pos);
                        polyline.setLatLngs(drawn);
                    }
                    const [ha, hb] = headingPair(latlngs, i - 1);
                    applyVehicleHeading(marker, ha, hb, mode || marker._mode || 'drive');
                    if (t < 1) requestAnimationFrame(frame);
                    else resolve();
                }
                requestAnimationFrame(frame);
            });
        }
        async function drawMap(routeKey) {
            if (!currentMap) return;
            const seq = ++mapDrawSeq;
            clearMapLayers();
            const routeData = routes[routeKey] || routes.all;
            const hintEl = document.getElementById('map-hint');
            if (hintEl) hintEl.textContent = mapHints[routeKey] || mapHints.all;
            setMapDistance('', '', 0, 0);
            const bounds = L.latLngBounds(routeData.points.map(key => spots[key].coords));
            currentMap.fitBounds(bounds, { padding: [50, 50], maxZoom: routeData.maxZoom || 11 });
            setTimeout(() => currentMap.invalidateSize(), 120);
            const legs = [];
            routeData.lines.forEach(lineDef => {
                for (let i = 0; i < lineDef.pts.length - 1; i++) {
                    legs.push({ from: lineDef.pts[i], to: lineDef.pts[i + 1], color: lineDef.color, mode: lineDef.mode || 'drive' });
                }
            });
            if (!legs.length) {
                const placedStay = new Set();
                routeData.points.forEach(key => {
                    if (!key || placedStay.has(key) || !spots[key]) return;
                    placedStay.add(key);
                    const marker = L.marker(spots[key].coords, { icon: pinIcon(spots[key]), zIndexOffset: 200, keyboard: false }).addTo(currentMap);
                    mapLayers.push(marker);
                });
                return;
            }
            const packed = await Promise.all(legs.map(async leg => {
                if (leg.mode === 'air') {
                    const path = [spots[leg.from].coords, spots[leg.to].coords];
                    const meters = pathMeters(path);
                    return { path, meters, seconds: estimateSeconds(meters, 'air') };
                }
                return roadPath([spots[leg.from].coords, spots[leg.to].coords]);
            }));
            if (seq !== mapDrawSeq) return;
            packed.forEach(item => item.path.forEach(pt => bounds.extend(pt)));
            currentMap.fitBounds(bounds, { padding: [50, 50], maxZoom: routeData.maxZoom || 11 });
            await new Promise(r => setTimeout(r, 280));
            if (seq !== mapDrawSeq) return;
            packed.forEach((item, i) => {
                const ghost = L.polyline(item.path, {
                    color: '#94a3b8', weight: 3, opacity: 0.22,
                    dashArray: legs[i].mode === 'air' ? '10,10' : null,
                    lineJoin: 'round', lineCap: 'round'
                }).addTo(currentMap);
                mapLayers.push(ghost);
            });
            const placed = new Set();
            const addPin = (key) => {
                if (!key || placed.has(key)) return;
                placed.add(key);
                const spot = spots[key];
                const marker = L.marker(spot.coords, { icon: pinIcon(spot), zIndexOffset: 200, keyboard: false })
                    .addTo(currentMap);
                mapLayers.push(marker);
            };
            const legMaxZoom = (leg) => {
                if (leg.mode === 'air') return 5;
                if (routeKey === 'all') return 11;
                return Math.max(routeData.maxZoom || 12, 12);
            };
            addPin(legs[0].from);
            const firstLeg = legs[0];
            const bus = L.marker(spots[firstLeg.from].coords, {
                icon: vehicleIcon(firstLeg.mode, spots[firstLeg.from].coords, spots[firstLeg.to].coords),
                zIndexOffset: 900, keyboard: false, interactive: false
            }).addTo(currentMap);
            bus._aborted = false;
            bus._mode = firstLeg.mode;
            activeBus = bus;
            mapLayers.push(bus);
            for (let i = 0; i < legs.length; i++) {
                if (seq !== mapDrawSeq) return;
                const leg = legs[i];
                const path = packed[i].path;
                const meters = packed[i].meters || pathMeters(path);
                const seconds = packed[i].seconds || estimateSeconds(meters, leg.mode);
                bus._mode = leg.mode;
                bus.setIcon(vehicleIcon(leg.mode, spots[leg.from].coords, spots[leg.to].coords));
                bus.setLatLng(path[0]);
                setMapDistance(leg.from, leg.to, meters, seconds, leg.mode);
                await fitLeg(L.latLngBounds(path), legMaxZoom(leg));
                if (seq !== mapDrawSeq) return;
                const poly = L.polyline([path[0], path[0]], {
                    color: leg.color, weight: leg.mode === 'air' ? 3 : 5, opacity: 0.95,
                    dashArray: leg.mode === 'air' ? '10 8' : null,
                    lineJoin: 'round', lineCap: 'round'
                }).addTo(currentMap);
                mapLayers.push(poly);
                let px = 0;
                for (let p = 1; p < path.length; p++) {
                    const a = currentMap.latLngToContainerPoint(path[p - 1]);
                    const b = currentMap.latLngToContainerPoint(path[p]);
                    px += Math.hypot(b.x - a.x, b.y - a.y);
                }
                const ms = lineDuration(px || 400, routeKey);
                await moveMarkerAlong(bus, poly, path, ms, leg.mode);
                if (seq !== mapDrawSeq) return;
                poly.setLatLngs(path);
                addPin(leg.to);
                await new Promise(r => setTimeout(r, isMobileView() ? 420 : 260));
            }
            if (seq !== mapDrawSeq) return;
            if (bus && currentMap.hasLayer(bus)) currentMap.removeLayer(bus);
            mapLayers = mapLayers.filter(layer => layer !== bus);
            if (activeBus === bus) activeBus = null;
            const finalKeys = routeData.points.filter(k => !HOME_KEYS.includes(k));
            const overviewKeys = finalKeys.length ? finalKeys : routeData.points;
            currentMap.fitBounds(L.latLngBounds(overviewKeys.map(k => spots[k].coords)), {
                padding: [40, 40],
                maxZoom: routeKey === 'all' ? 10 : Math.min(routeData.maxZoom || 12, 12),
                animate: true
            });
            setTimeout(() => currentMap.invalidateSize(), 160);
        }
        function mapZoom(delta) {
            if (!currentMap) return;
            if (delta > 0) currentMap.zoomIn();
            else currentMap.zoomOut();
        }
        window.mapZoom = mapZoom;
        function showDayScheduleTab(dayId) {
            const schedDay = (dayId && dayId !== 'all') ? dayId : 'day1';
            document.querySelectorAll('.schedule-content').forEach(el => {
                el.classList.add('hidden');
                el.classList.remove('animate-fade-in-up');
            });
            const panel = document.getElementById(schedDay);
            if (panel) {
                panel.classList.remove('hidden');
                panel.classList.add('animate-fade-in-up');
            }
            document.querySelectorAll('.sched-tab').forEach(btn => {
                const on = btn.getAttribute('data-day') === schedDay;
                btn.classList.toggle('text-tm', on);
                btn.classList.toggle('border-b-2', on);
                btn.classList.toggle('border-tm', on);
                btn.classList.toggle('text-slate-500', !on);
            });
        }
        function setMapBtnActive(dayId) {
            document.querySelectorAll('.map-tab-btn').forEach(btn => {
                btn.classList.remove('active', 'bg-tm', 'text-white', 'border-tm', 'shadow-sm');
                btn.classList.add('bg-white', 'text-slate-600', 'border-slate-300');
            });
            const targetBtn = document.getElementById('btn-map-' + dayId);
            if (targetBtn) {
                targetBtn.classList.add('active', 'bg-tm', 'text-white', 'border-tm', 'shadow-sm');
                targetBtn.classList.remove('bg-white', 'text-slate-600', 'border-slate-300');
            }
        }
        function initMap(initialKey) {
            if (mapInited || typeof L === 'undefined') return;
            mapInited = true;
            currentMap = L.map('map', { scrollWheelZoom: false, zoomControl: false });
            if (typeof L.maplibreGL === 'function') {
                L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/positron' }).addTo(currentMap);
            } else {
                L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
                    maxZoom: 19, attribution: 'Tiles © Esri'
                }).addTo(currentMap);
            }
            const startKey = initialKey || getTodayDayKey() || (isMobileView() ? 'day1' : 'all');
            setMapBtnActive(startKey);
            if (startKey !== 'all') showDayScheduleTab(startKey);
            drawMap(startKey);
        }
        async function changeMapAndTab(dayId) {
            showDayScheduleTab(dayId);
            setMapBtnActive(dayId);
            if (!currentMap) { initMap(dayId); return; }
            drawMap(dayId);
        }
        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => { if (currentMap) currentMap.invalidateSize(); }, 200);
        });

        window.addEventListener('load', () => {
            initMap();
            if (typeof initEventDayUI === 'function') initEventDayUI();
        });
