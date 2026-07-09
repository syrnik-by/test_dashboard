(function () {
    "use strict";

    const SVG_NS = "http://www.w3.org/2000/svg";

    let snapshotGeneratedAt = null;

    const TYPE_COLORS = [
        "#3fb950", "#2f81f7", "#d29922", "#a371f7",
        "#db61a2", "#7ee787", "#ff7b72", "#79c0ff",
    ];

    const FIXED_COLORS = {
        "Тип": {
            "Функциональный": "#db61a2",
            "Регрессионный": "#3fb950",
            "Smoke": "#d29922",
            "Интеграционный": "#a371f7",
            "Исключен из тестовой модели": "#ff3b30",
            "Не указан": "#8b949e",
        },
    };

    const RU_TO_EN = {
        "й":"q","ц":"w","у":"e","к":"r","е":"t","н":"y","г":"u","ш":"i","щ":"o","з":"p","х":"[","ъ":"]",
        "ф":"a","ы":"s","в":"d","а":"f","п":"g","р":"h","о":"j","л":"k","д":"l","ж":";","э":"'",
        "я":"z","ч":"x","с":"c","м":"v","и":"b","т":"n","ь":"m","б":",","ю":".","ё":"`",
    };
    const EN_TO_RU = Object.fromEntries(Object.entries(RU_TO_EN).map(([k, v]) => [v, k]));

    function swapLayout(s) {
        let out = "";
        for (const ch of s) {
            out += RU_TO_EN[ch] || EN_TO_RU[ch] || ch;
        }
        return out;
    }

    // ---------- helpers ----------

    function formatNumber(n) {
        const num = Number(n);
        if (!Number.isFinite(num)) return String(n);
        return num.toLocaleString("ru-RU");
    }

    function el(tag, attrs, children) {
        const node = document.createElement(tag);
        if (attrs) {
            for (const k in attrs) {
                if (k === "class") node.className = attrs[k];
                else node.setAttribute(k, attrs[k]);
            }
        }
        if (children) appendAll(node, children);
        return node;
    }

    function svg(tag, attrs, children) {
        const node = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            for (const k in attrs) node.setAttribute(k, attrs[k]);
        }
        if (children) appendAll(node, children);
        return node;
    }

    function appendAll(parent, children) {
        const list = Array.isArray(children) ? children : [children];
        for (const c of list) {
            if (c == null) continue;
            if (typeof c === "string" || typeof c === "number") {
                parent.appendChild(document.createTextNode(String(c)));
            } else {
                parent.appendChild(c);
            }
        }
    }

    function clear(node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    }

    function classifyPercent(p) {
        if (p >= 70) return "good";
        if (p >= 40) return "warn";
        return "bad";
    }

    // ---------- charts ----------

    function percentDonut(percent, size) {
        size = size || 200;
        const stroke = 18;
        const r = (size - stroke) / 2;
        const cx = size / 2;
        const cy = size / 2;
        const c = 2 * Math.PI * r;
        const clamped = Math.max(0, Math.min(100, percent));
        const offset = c * (1 - clamped / 100);

        const root = svg("svg", {
            class: "chart",
            viewBox: `0 0 ${size} ${size}`,
            width: size,
            height: size,
        });

        root.appendChild(svg("circle", {
            class: "donut-track",
            cx, cy, r,
            "stroke-width": stroke,
        }));

        const fill = svg("circle", {
            class: "donut-fill",
            cx, cy, r,
            "stroke-width": stroke,
            "stroke-linecap": "round",
            transform: `rotate(-90 ${cx} ${cy})`,
            "stroke-dasharray": c.toFixed(2),
            "stroke-dashoffset": offset.toFixed(2),
        });
        fill.style.stroke = `var(--${classifyPercent(percent)})`;
        root.appendChild(fill);

        const label = svg("text", { class: "donut-text donut-text-percent", x: cx, y: cy });
        const display = (Math.floor(percent * 100) / 100).toFixed(2);
        label.textContent = `${display}%`;
        root.appendChild(label);

        return root;
    }

    function segmentedDonut(segments, size, options) {
        size = size || 200;
        const opts = options || {};
        const stroke = opts.stroke || 16;
        const r = (size - stroke) / 2;
        const cx = size / 2;
        const cy = size / 2;
        const total = segments.reduce((s, x) => s + x.value, 0);

        const root = svg("svg", {
            class: "chart",
            viewBox: `0 0 ${size} ${size}`,
            width: size,
            height: size,
        });

        function drawRing(segs, ringR, ringStroke) {
            const c = 2 * Math.PI * ringR;
            const segTotal = segs.reduce((s, x) => s + x.value, 0);
            root.appendChild(svg("circle", {
                class: "donut-track",
                cx, cy, r: ringR,
                "stroke-width": ringStroke,
            }));
            let offset = 0;
            segs.forEach((seg) => {
                if (segTotal === 0 || seg.value === 0) return;
                const dashLen = c * (seg.value / segTotal);
                const arc = svg("circle", {
                    cx, cy, r: ringR,
                    fill: "none",
                    stroke: seg.color,
                    "stroke-width": ringStroke,
                    "stroke-dasharray": `${dashLen.toFixed(2)} ${(c - dashLen).toFixed(2)}`,
                    "stroke-dashoffset": (-offset).toFixed(2),
                    transform: `rotate(-90 ${cx} ${cy})`,
                });
                root.appendChild(arc);
                offset += dashLen;
            });
        }

        drawRing(segments, r, stroke);

        if (Array.isArray(opts.innerSegments) && opts.innerSegments.length > 0) {
            const innerStroke = opts.innerStroke || 16;
            const gap = opts.innerGap != null ? opts.innerGap : 10;
            const innerR = r - stroke / 2 - gap - innerStroke / 2;
            if (innerR > 0) drawRing(opts.innerSegments, innerR, innerStroke);
        }

        const centerText = opts.centerText != null ? String(opts.centerText) : formatNumber(total);
        const centerClass = opts.centerClass || "donut-total";
        const label = svg("text", { class: `donut-text ${centerClass}`, x: cx, y: cy });
        label.textContent = centerText;
        root.appendChild(label);

        return root;
    }

    // ---------- rendering ----------

    function attrValueOf(wi, attrKey) {
        const v = wi.attributes && wi.attributes[attrKey];
        if (v === undefined || v === null || v === "") return "Не указан";
        if (Array.isArray(v)) return v.length === 0 ? "Не указан" : v.join(", ");
        return String(v);
    }

    function buildBreakdownColorMap(workItems, attrKey) {
        const values = new Set();
        for (const wi of workItems) values.add(attrValueOf(wi, attrKey));
        const fixed = FIXED_COLORS[attrKey] || {};
        const usedColors = new Set(Object.values(fixed));
        const palette = TYPE_COLORS.filter((c) => !usedColors.has(c));
        const map = new Map();
        let i = 0;
        Array.from(values).sort().forEach((val) => {
            if (fixed[val]) {
                map.set(val, fixed[val]);
            } else {
                map.set(val, palette[i % palette.length] || TYPE_COLORS[0]);
                i++;
            }
        });
        return map;
    }

    function buildBreakdown(workItems, colorMap, attrKey) {
        const counts = new Map();
        for (const wi of workItems) {
            const key = attrValueOf(wi, attrKey);
            counts.set(key, (counts.get(key) || 0) + 1);
        }
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, value]) => ({
                name,
                value,
                color: colorMap.get(name) || TYPE_COLORS[0],
            }));
    }

    function detectAllAttributes(workItems) {
        const set = new Set();
        for (const wi of workItems) {
            const attrs = wi.attributes || {};
            for (const k in attrs) set.add(k);
        }
        return Array.from(set).sort();
    }

    function buildLegend(segments) {
        const legend = el("ul", { class: "legend" });
        segments.forEach((s) => {
            legend.appendChild(el("li", null, [
                el("span", { class: "legend-swatch", style: `background: ${s.color}` }),
                el("span", { class: "legend-name" }, s.name),
                el("span", { class: "legend-value" }, formatNumber(s.value)),
            ]));
        });
        return legend;
    }

    function buildPercentLegend(segments, total) {
        const denom = total != null ? total : segments.reduce((s, x) => s + x.value, 0);
        const legend = el("ul", { class: "legend" });
        segments.forEach((s) => {
            const pct = denom > 0 ? (s.value / denom * 100) : 0;
            const text = `${(Math.floor(pct * 100) / 100).toFixed(2)}%`;
            legend.appendChild(el("li", null, [
                el("span", { class: "legend-swatch", style: `background: ${s.color}` }),
                el("span", { class: "legend-name" }, s.name),
                el("span", { class: "legend-value" }, text),
            ]));
        });
        return legend;
    }

    function hasType(wi, type) {
        return (wi.attributes || {})["Тип"] === type;
    }

    function breakdownByType(items) {
        const counts = new Map();
        for (const wi of items) {
            const t = attrValueOf(wi, "Тип");
            counts.set(t, (counts.get(t) || 0) + 1);
        }
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    }

    function exportTotalsCsv(scopeProjects, currentDepartment) {
        const allTypes = new Set();
        const aggrByRow = new Map();
        const labelOf = (p) => p.name || `Проект ${p.id}`;

        for (const p of scopeProjects) {
            const rowKey = currentDepartment ? labelOf(p) : (p.department || NO_DEPARTMENT);
            let bucket = aggrByRow.get(rowKey);
            if (!bucket) {
                bucket = new Map();
                aggrByRow.set(rowKey, bucket);
            }
            for (const wi of (p.workItems || [])) {
                const t = attrValueOf(wi, "Тип");
                allTypes.add(t);
                bucket.set(t, (bucket.get(t) || 0) + 1);
            }
        }

        const totalsByType = new Map();
        aggrByRow.forEach((bucket) => {
            bucket.forEach((count, type) => {
                totalsByType.set(type, (totalsByType.get(type) || 0) + count);
            });
        });
        const typeOrder = Array.from(allTypes).sort((a, b) =>
            (totalsByType.get(b) || 0) - (totalsByType.get(a) || 0));

        const rowHeader = currentDepartment ? "Проект" : "Департамент";
        const header = [rowHeader, ...typeOrder, "Всего"];
        const rows = [header];

        const sortedRowKeys = Array.from(aggrByRow.keys()).sort((a, b) => {
            const ta = Array.from(aggrByRow.get(a).values()).reduce((s, x) => s + x, 0);
            const tb = Array.from(aggrByRow.get(b).values()).reduce((s, x) => s + x, 0);
            return tb - ta;
        });
        sortedRowKeys.forEach((key) => {
            const bucket = aggrByRow.get(key);
            const counts = typeOrder.map((t) => bucket.get(t) || 0);
            const total = counts.reduce((s, x) => s + x, 0);
            rows.push([key, ...counts, total]);
        });
        const totalRow = ["Итого", ...typeOrder.map((t) => totalsByType.get(t) || 0)];
        totalRow.push(totalRow.slice(1).reduce((s, x) => s + x, 0));
        rows.push(totalRow);

        const scopeName = currentDepartment ? currentDepartment : "all-departments";
        const safeScope = String(scopeName).replace(/[\\/:*?"<>|]/g, "_");
        downloadCsv(`totals-${safeScope}.csv`, rows);
    }

    function exportAutomatedCsv(project, automated, currentDepartment, projectsById) {
        const rows = [];

        const pushTypeCounts = (items) => {
            breakdownByType(items).forEach(([type, count]) => {
                rows.push([type, count]);
            });
        };

        if (project.id !== "all") {
            rows.push([project.name || String(project.id)]);
            pushTypeCounts(automated);

            const nonReg = automated.filter((wi) => !hasType(wi, "Регрессионный"));
            if (nonReg.length > 0) {
                rows.push([]);
                rows.push(["Нерегрессионные автоматизированные тесты"]);
                const byType = new Map();
                nonReg.forEach((wi) => {
                    const t = attrValueOf(wi, "Тип");
                    if (!byType.has(t)) byType.set(t, []);
                    byType.get(t).push(wi);
                });
                const sortedTypes = Array.from(byType.keys())
                    .sort((a, b) => byType.get(b).length - byType.get(a).length);
                sortedTypes.forEach((type) => {
                    rows.push([]);
                    rows.push([type]);
                    rows.push(["Имя", "Ссылка"]);
                    byType.get(type).forEach((wi) => {
                        const url = `https://tsit-app1/projects/${project.id}/tests/${wi.globalId}`;
                        rows.push([wi.name || String(wi.globalId), url]);
                    });
                });
            }
        } else if (currentDepartment) {
            rows.push([currentDepartment]);
            rows.push([]);
            const byProject = new Map();
            for (const wi of automated) {
                const pid = String(wi._projectId);
                if (!byProject.has(pid)) byProject.set(pid, []);
                byProject.get(pid).push(wi);
            }
            const sortedProjectIds = Array.from(byProject.keys()).sort((a, b) => {
                const na = ((projectsById.get(a) && projectsById.get(a).name) || a).toLowerCase();
                const nb = ((projectsById.get(b) && projectsById.get(b).name) || b).toLowerCase();
                return na.localeCompare(nb, "ru");
            });
            sortedProjectIds.forEach((pid) => {
                const items = byProject.get(pid);
                const pname = (projectsById.get(pid) && projectsById.get(pid).name) || pid;
                rows.push([pname]);
                pushTypeCounts(items);
                rows.push([]);
            });
        } else {
            const byDept = new Map();
            for (const wi of automated) {
                const parent = projectsById.get(String(wi._projectId));
                const dept = parent ? departmentOf(parent) : NO_DEPARTMENT;
                if (!byDept.has(dept)) byDept.set(dept, []);
                byDept.get(dept).push(wi);
            }
            const sortedDepts = Array.from(byDept.keys()).sort((a, b) => {
                if (a === NO_DEPARTMENT) return 1;
                if (b === NO_DEPARTMENT) return -1;
                return a.localeCompare(b, "ru");
            });
            sortedDepts.forEach((dept) => {
                rows.push([dept]);
                pushTypeCounts(byDept.get(dept));
                rows.push([]);
            });
        }

        const safeName = (project.name || project.id || "automated")
            .replace(/[\\/:*?"<>|]/g, "_");
        downloadCsv(`automated-${safeName}.csv`, rows);
    }

    function isAutomated(wi) {
        const attrs = wi.attributes || {};
        for (const k in attrs) {
            if (containsValue(attrs[k], "Автоматизирован")) return true;
        }
        return false;
    }

    function detectAutomationAttributes(workItems) {
        const set = new Set();
        for (const wi of workItems) {
            const attrs = wi.attributes || {};
            for (const key in attrs) {
                if (containsValue(attrs[key], "Автоматизирован")) set.add(key);
            }
        }
        return Array.from(set).sort();
    }

    function containsValue(value, target) {
        if (value === target) return true;
        if (Array.isArray(value)) return value.includes(target);
        return false;
    }

    function formatShortDate(value) {
        if (!value) return "";
        const d = new Date(value);
        if (isNaN(d.getTime())) return "";
        const pad = (n) => String(n).padStart(2, "0");
        return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
    }

    function staleResultColumn(wi) {
        if (wi.lastResult) return formatShortDate(wi.lastResult);
        const transition = regressionTransitionDateRaw(wi);
        if (transition) return `Изменен ${formatShortDate(transition)}`;
        if (wi.createdDate) return `Создан ${formatShortDate(wi.createdDate)}`;
        return "";
    }

    function regressionTransitionDateRaw(wi) {
        if (!Array.isArray(wi.history)) return null;
        let latest = null;
        for (const change of wi.history) {
            const t = change.createdDate ? new Date(change.createdDate).getTime() : NaN;
            if (isNaN(t)) continue;
            const attrs = (change.workItemChangedFields && change.workItemChangedFields.attributes) || {};
            for (const key in attrs) {
                const attr = attrs[key];
                const wasMatch = containsValue(attr.oldValue, "Регрессионный");
                const isMatch = containsValue(attr.newValue, "Регрессионный");
                if (!wasMatch && isMatch) {
                    if (latest === null || t > latest) latest = t;
                }
            }
        }
        return latest;
    }

    function valueChanges(workItems, days, target, refTime) {
        const base = typeof refTime === "number" ? refTime : Date.now();
        const threshold = base - days * 24 * 60 * 60 * 1000;
        let gained = 0;
        let lost = 0;
        let hasHistory = false;
        for (const wi of workItems) {
            if (!Array.isArray(wi.history)) continue;
            hasHistory = true;
            // Учитываем только последний по времени переход в пределах периода:
            // если тест несколько раз менял статус, считается лишь итоговый переход.
            let lastTime = -Infinity;
            let lastDelta = 0;
            for (const change of wi.history) {
                const t = change.createdDate ? new Date(change.createdDate).getTime() : NaN;
                if (!t || t < threshold) continue;
                const attrs = (change.workItemChangedFields && change.workItemChangedFields.attributes) || {};
                let delta = 0;
                for (const key in attrs) {
                    const attr = attrs[key];
                    const wasMatch = containsValue(attr.oldValue, target);
                    const isMatch = containsValue(attr.newValue, target);
                    if (!wasMatch && isMatch) delta = 1;
                    else if (wasMatch && !isMatch) delta = -1;
                }
                if (delta !== 0 && t >= lastTime) {
                    lastTime = t;
                    lastDelta = delta;
                }
            }
            if (lastDelta === 1) gained++;
            else if (lastDelta === -1) lost++;
        }
        return { gained, lost, hasHistory };
    }

    function buildChangesBlock(title, changes, periodLabel, tooltip) {
        const { gained, lost } = changes;
        const net = gained - lost;
        const sign = net > 0 ? "+" : "";
        const total = gained + lost;
        const gainedPct = total > 0 ? (gained / total * 100) : 0;
        const lostPct = total > 0 ? (lost / total * 100) : 0;
        const netClass = net > 0 ? "good" : (net < 0 ? "bad" : "");

        const bar = el("div", { class: "changes-bar" }, [
            el("div", {
                class: "seg-gained",
                style: `width: ${gainedPct.toFixed(2)}%`,
            }, gainedPct > 0 ? `+${formatNumber(gained)}` : ""),
            el("div", {
                class: "seg-lost",
                style: `width: ${lostPct.toFixed(2)}%`,
            }, lostPct > 0 ? `-${formatNumber(lost)}` : ""),
        ]);

        const titleContent = tooltip
            ? el("span", { class: "title-with-tip" }, [
                title,
                el("span", {
                    class: "info-icon",
                    tabindex: "0",
                    "data-tooltip": tooltip,
                }, "?"),
            ])
            : title;

        return el("div", { class: "changes-block" }, [
            el("div", { class: "changes-block-title" }, titleContent),
            el("div", { class: "changes-row" }, [
                el("div", { class: "changes-summary" }, [
                    el("div", { class: `changes-net ${netClass}` }, `${sign}${formatNumber(net)}`),
                    el("div", { class: "changes-period" }, `за ${periodLabel}`),
                ]),
                el("div", { class: "changes-bar-wrap" }, [bar]),
            ]),
        ]);
    }

    function renderPeriodSection(project) {
        const snapshotDate = snapshotGeneratedAt ? new Date(snapshotGeneratedAt) : null;
        const hasSnapshot = snapshotDate && !isNaN(snapshotDate.getTime());
        // Привязываем период к дате сбора данных, а не к текущей дате: иначе на
        // границе кварталов (данные за 30.06, открыли 01.07) начало квартала
        // оказывается позже снапшота.
        const now = hasSnapshot ? snapshotDate : new Date();
        const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
        const quarterDays = Math.floor((now.getTime() - quarterStart.getTime()) / 86400000);
        const refTime = now.getTime();

        const periods = {
            week: { days: 7, label: "неделю" },
            month: { days: 30, label: "месяц" },
            threeMonths: { days: 90, label: "3 месяца" },
            quarter: { days: quarterDays, label: "текущий квартал" },
        };

        const select = el("select", { class: "period-select" });
        [["week", "Неделя"], ["month", "Месяц"], ["threeMonths", "3 месяца"], ["quarter", "Текущий квартал"]].forEach(([v, l]) => {
            select.appendChild(el("option", { value: v }, l));
        });

        const pad = (n) => String(n).padStart(2, "0");
        const fmtDate = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
        const quarterStartLabel = fmtDate(quarterStart);
        const snapshotLabel = hasSnapshot ? fmtDate(snapshotDate) : null;
        const quarterTooltip = snapshotLabel
            ? `Отображаются изменения с ${quarterStartLabel} по ${snapshotLabel}`
            : `Отображаются изменения с ${quarterStartLabel}`;
        const quarterTip = el("span", {
            class: "info-icon period-info",
            tabindex: "0",
            "data-tooltip": quarterTooltip,
        }, "?");
        const selectRow = el("div", { class: "period-select-row" }, [select, quarterTip]);

        const picker = el("label", { class: "period-picker" }, [
            el("span", null, "Период"),
            selectRow,
        ]);

        const display = el("div", { class: "period-display" });
        const workItems = project.workItems || [];

        function refresh() {
            clear(display);
            const period = periods[select.value];
            quarterTip.classList.toggle("visible", select.value === "quarter");
            const automation = valueChanges(workItems, period.days, "Автоматизирован", refTime);
            const regression = valueChanges(workItems, period.days, "Регрессионный", refTime);

            if (!automation.hasHistory) {
                display.appendChild(el("div", { class: "empty-state" }, "Нет данных истории"));
                return;
            }

            display.appendChild(buildChangesBlock(
                "Статус автоматизации",
                automation,
                period.label,
                "Зеленым цветом отображаются изменение аттрибута теста \"Статус автоматизации\" на \"Автоматизирован\", красным - изменение с \"Автоматизирован\" на любой другой вариант",
            ));
            display.appendChild(buildChangesBlock(
                "Тип «Регрессионный»",
                regression,
                period.label,
                "Зеленым цветом отображаются изменение аттрибута теста \"Тип\" на \"Регрессионный\", красным - изменение с \"Регрессионный\" на любой другой вариант",
            ));
        }

        select.addEventListener("change", refresh);
        refresh();

        return el("div", { class: "donut-card period-card" }, [
            el("h3", null, "Изменения за период"),
            picker,
            display,
        ]);
    }

    function renderProject(project, viewCtx) {
        const view = document.getElementById("project-view");
        clear(view);

        const ctx = viewCtx || {};
        const allProjects = Array.isArray(ctx.projects) ? ctx.projects : [];
        const currentDepartment = ctx.department || null;
        const projectsById = new Map();
        for (const p of allProjects) projectsById.set(String(p.id), p);

        const workItems = project.workItems || [];
        const regression = workItems.filter((wi) => hasType(wi, "Регрессионный"));
        const isAggregate = project.id === "all";
        const automationAttrs = detectAutomationAttributes(workItems);
        const showDropdown = !isAggregate && automationAttrs.length >= 2;

        let selectedAttr = isAggregate || automationAttrs.length === 0
            ? null
            : automationAttrs[0];

        function isAutomatedByAttr(wi) {
            if (selectedAttr === null) return isAutomated(wi);
            return containsValue((wi.attributes || {})[selectedAttr], "Автоматизирован");
        }

        const breakdownAttrs = detectAllAttributes(workItems);
        let selectedBreakdownAttr = breakdownAttrs.includes("Тип")
            ? "Тип"
            : (breakdownAttrs[0] || "Тип");

        const colorPoolItems = (() => {
            if (allProjects.length === 0) return workItems;
            const acc = [];
            for (const p of allProjects) {
                if (p && Array.isArray(p.workItems)) acc.push(...p.workItems);
            }
            return acc.length > 0 ? acc : workItems;
        })();

        function buildTotalH3() {
            const totalH3 = el("h3", null, "Всего тестов");
            if (!isAggregate && project.id) {
                const link = el("a", {
                    class: "donut-title-link",
                    href: `https://tsit-app1/projects/${encodeURIComponent(project.id)}/tests`,
                    target: "_blank",
                    rel: "noopener noreferrer",
                    title: "Открыть проект в TestIT",
                    "aria-label": "Открыть проект в TestIT",
                });
                const icon = svg("svg", {
                    viewBox: "0 0 16 16",
                    width: 14,
                    height: 14,
                    fill: "currentColor",
                    "aria-hidden": "true",
                });
                icon.appendChild(svg("path", {
                    d: "M14 8.5V14H2V2h5.5v1.5H3.5v9h9V8.5H14zM10 2h4v4h-1.5V4.56L8.06 9 7 7.94 11.44 3.5H10V2z",
                }));
                link.appendChild(icon);
                totalH3.appendChild(link);
            }
            if (isAggregate && Array.isArray(ctx.filtered) && ctx.filtered.length > 0
                && typeof ctx.selectProjectById === "function") {
                totalH3.classList.add("clickable-h3");
                totalH3.setAttribute("title", "Топ проектов");
                const topIcon = svg("svg", {
                    class: "top-icon",
                    viewBox: "0 0 16 16",
                    width: 14,
                    height: 14,
                    fill: "currentColor",
                    "aria-hidden": "true",
                });
                topIcon.appendChild(svg("path", {
                    d: "M2 14h3v-6H2v6zm4.5 0h3V4h-3v10zM11 14h3V9h-3v5z",
                }));
                totalH3.insertBefore(topIcon, totalH3.firstChild.nextSibling || null);
                totalH3.addEventListener("click", () => {
                    openTopProjectsModal(ctx.filtered, (p) => ctx.selectProjectById(p.id));
                });
            }
            return totalH3;
        }

        const totalCard = el("div", { class: "donut-card" });
        const automatedCard = el("div", { class: "donut-card" });
        const regressionCard = el("div", { class: "donut-card" });
        const staleCard = el("div", { class: "donut-card" });

        function placeholderPicker() {
            return el("div", {
                class: "card-picker card-picker-placeholder",
                "aria-hidden": "true",
            }, [
                el("span", null, "Разбивка по"),
                el("select", { class: "period-select" }),
            ]);
        }

        function refresh() {
            const colorMap = buildBreakdownColorMap(colorPoolItems, selectedBreakdownAttr);
            const segmentsAll = buildBreakdown(workItems, colorMap, selectedBreakdownAttr);
            clear(totalCard);
            totalCard.appendChild(buildTotalH3());
            if (breakdownAttrs.length > 0) {
                const breakdownSelect = el("select", { class: "period-select" });
                breakdownAttrs.forEach((attr) => {
                    breakdownSelect.appendChild(el("option", { value: attr }, attr));
                });
                breakdownSelect.value = selectedBreakdownAttr;
                breakdownSelect.addEventListener("change", () => {
                    selectedBreakdownAttr = breakdownSelect.value;
                    refresh();
                });
                totalCard.appendChild(el("label", { class: "card-picker" }, [
                    el("span", null, "Разбивка по"),
                    breakdownSelect,
                ]));
            } else {
                totalCard.appendChild(placeholderPicker());
            }
            totalCard.appendChild(el("div", { class: "donut-host" }, segmentedDonut(segmentsAll, 240)));
            totalCard.appendChild(buildLegend(segmentsAll));

            if (isAggregate && Array.isArray(ctx.filtered) && ctx.filtered.length > 0) {
                const totalCsvBtn = el("button", { type: "button", class: "stale-download" }, "Скачать CSV");
                totalCsvBtn.addEventListener("click", () => exportTotalsCsv(ctx.filtered, ctx.department));
                totalCard.appendChild(totalCsvBtn);
            }

            const automated = workItems.filter(isAutomatedByAttr);
            const segmentsAutomated = buildBreakdown(automated, colorMap, selectedBreakdownAttr);
            clear(automatedCard);
            automatedCard.appendChild(el("h3", null, [
                el("span", { class: "title-with-tip" }, [
                    "Автоматизированы",
                    el("span", {
                        class: "info-icon",
                        tabindex: "0",
                        "data-tooltip": "Тесты со статусом автоматизации = Автоматизирован",
                    }, "?"),
                ]),
            ]));
            automatedCard.appendChild(placeholderPicker());
            automatedCard.appendChild(el("div", { class: "donut-host" }, segmentedDonut(segmentsAutomated, 240)));
            automatedCard.appendChild(buildLegend(segmentsAutomated));

            const automatedDownloadBtn = el("button", {
                type: "button",
                class: "stale-download",
            }, "Скачать CSV");
            if (automated.length === 0) {
                automatedDownloadBtn.disabled = true;
            } else {
                automatedDownloadBtn.addEventListener("click", () => {
                    exportAutomatedCsv(project, automated, currentDepartment, projectsById);
                });
            }
            automatedCard.appendChild(automatedDownloadBtn);

            const PLATFORM_EXCLUSION = {
                "Статус автоматизации (Android)": "iOS",
                "Статус автоматизации (iOS)": "Android",
            };
            const excludedPlatform = selectedAttr ? PLATFORM_EXCLUSION[selectedAttr] || null : null;
            const passesPlatform = excludedPlatform
                ? (wi) => typeof wi.name !== "string"
                    || !wi.name.toLowerCase().includes(excludedPlatform.toLowerCase())
                : () => true;
            const platformNote = excludedPlatform
                ? ` Дополнительно исключены тесты, в названии которых содержится «${excludedPlatform}».`
                : "";

            const automatedCoverage = workItems.filter((wi) =>
                passesPlatform(wi) && isAutomatedByAttr(wi));
            const regressionEligible = regression.filter(passesPlatform);
            const coverageNum = automatedCoverage.length;
            const coverageDenomCount = regressionEligible.length;
            const coveragePercent = coverageDenomCount > 0
                ? (coverageNum / coverageDenomCount * 100)
                : 0;
            const segmentsCoverage = buildBreakdown(automatedCoverage, colorMap, selectedBreakdownAttr);
            const coverageTooltip =
                "(Количество автоматизированных тестов / Общее количество регрессионных тестов) × 100%. " +
                "Автоматизированными считаются тесты, у которых Статус автоматизации = «Автоматизирован»." + platformNote;
            clear(regressionCard);
            regressionCard.appendChild(el("h3", null, "Покрытие автотестами"));
            regressionCard.appendChild(placeholderPicker());
            const centerPercent = (Math.floor(coveragePercent * 100) / 100).toFixed(2) + "%";
            const automatedRegressionCount = regressionEligible.filter(isAutomatedByAttr).length;
            const notAutomatedRegressionCount = coverageDenomCount - automatedRegressionCount;
            const regressionAutoPercent = coverageDenomCount > 0
                ? (automatedRegressionCount / coverageDenomCount * 100)
                : 0;
            const centerRegressionPercent = (Math.floor(regressionAutoPercent * 100) / 100).toFixed(2) + "%";
            const innerSegments = [
                { name: "Автоматизированы", value: automatedRegressionCount, color: "#3fb950" },
                { name: "Не автоматизированы", value: notAutomatedRegressionCount, color: "#8b949e" },
            ];
            regressionCard.appendChild(el("div", { class: "donut-host" },
                segmentedDonut(segmentsCoverage, 240, {
                    centerText: centerRegressionPercent,
                    centerClass: "donut-text-percent",
                    innerSegments: innerSegments,
                })));
            regressionCard.appendChild(el("div", { class: "legend-section" }, [
                el("div", { class: "legend-section-title" }, [
                    el("span", { class: "title-with-tip" }, [
                        "Внутреннее кольцо — по регрессионному набору",
                        el("span", {
                            class: "info-icon",
                            tabindex: "0",
                            "data-tooltip": "Доли автоматизированных и неавтоматизированных регрессионных тестов",
                        }, "?"),
                    ]),
                ]),
                buildPercentLegend(innerSegments, coverageDenomCount),
            ]));
            const coverageNoteClass = coveragePercent > 100
                ? "coverage-bad"
                : coveragePercent >= 70
                    ? "coverage-good"
                    : coveragePercent >= 40 ? "coverage-warn" : "coverage-bad";
            regressionCard.appendChild(el("div", { class: "legend-section" }, [
                el("div", { class: "legend-section-title" }, [
                    el("span", { class: "title-with-tip" }, [
                        "Внешнее кольцо — по типам автоматизированных сценариев",
                        el("span", {
                            class: "info-icon",
                            tabindex: "0",
                            "data-tooltip": coverageTooltip,
                        }, "?"),
                    ]),
                ]),
                buildPercentLegend(segmentsCoverage, coverageDenomCount),
                el("div", { class: "coverage-summary" }, [
                    el("div", { class: "coverage-summary-head" }, [
                        el("span", { class: "coverage-summary-label" }, "Общее покрытие по всем типам автотестов"),
                        el("span", { class: `coverage-summary-value ${coverageNoteClass}` }, centerPercent),
                    ]),
                    el("span", { class: "coverage-summary-formula" },
                        `${formatNumber(coverageNum)} автотестов / ${formatNumber(coverageDenomCount)} тестов в регрессе`),
                ]),
            ]));

            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
            const staleCutoffMs = sixMonthsAgo.getTime();
            const staleItems = regression.filter((wi) => {
                if (!wi.lastResult) return true;
                const t = new Date(wi.lastResult).getTime();
                return isNaN(t) || t < staleCutoffMs;
            });
            clear(staleCard);
            staleCard.appendChild(el("h3", null, [
                el("span", { class: "title-with-tip" }, [
                    "Регресс без результата 6+ месяцев",
                    el("span", {
                        class: "info-icon",
                        tabindex: "0",
                        "data-tooltip": "Регрессионные сценарии, по которым не был проставлен результат прохождения за последние 6 месяцев.",
                    }, "?"),
                ]),
            ]));
            staleCard.appendChild(placeholderPicker());
            staleCard.appendChild(el("div", { class: "donut-host stale-host" }, [
                el("div", { class: "stale-number" }, formatNumber(staleItems.length)),
            ]));
            staleCard.appendChild(el("div", { class: "donut-note" },
                `из ${formatNumber(regression.length)} регрессионных`));

            const staleAutomated = staleItems.filter(isAutomatedByAttr);
            const staleManual = staleItems.filter((wi) => !isAutomatedByAttr(wi));
            const fmtPct = (p) => `${(Math.floor(p * 100) / 100).toFixed(2)}%`;
            const safeProjectName = (project.name || project.id || "stale")
                .replace(/[\\/:*?"<>|]/g, "_");

            const buildStaleRow = (label, items, kind) => {
                const pct = staleItems.length > 0
                    ? (items.length / staleItems.length * 100)
                    : 0;
                const btn = el("button", { type: "button", class: "stale-download" }, "Скачать CSV");
                if (items.length === 0) {
                    btn.disabled = true;
                } else {
                    btn.addEventListener("click", () => {
                        const rows = [["Ссылка", "Название", "Последний результат"]];
                        items.forEach((wi) => {
                            const pid = wi._projectId || project.id;
                            const url = `https://tsit-app1/projects/${pid}/tests/${wi.globalId}`;
                            rows.push([url, wi.name || "", staleResultColumn(wi)]);
                        });
                        downloadCsv(`stale-${safeProjectName}-${kind}.csv`, rows);
                    });
                }
                return el("div", { class: "stale-row" }, [
                    el("div", { class: "stale-row-info" }, [
                        el("span", { class: "stale-row-name" }, label),
                        el("span", { class: "stale-row-count" },
                            ` — ${formatNumber(items.length)} (${fmtPct(pct)})`),
                    ]),
                    btn,
                ]);
            };

            const staleBreakdown = el("div", { class: "stale-breakdown" }, [
                buildStaleRow("Автоматизированные", staleAutomated, "automated"),
                buildStaleRow("Неавтоматизированные", staleManual, "manual"),
            ]);
            staleCard.appendChild(staleBreakdown);
        }

        if (showDropdown) {
            const select = el("select", { class: "period-select" });
            automationAttrs.forEach((attr) => {
                select.appendChild(el("option", { value: attr }, attr));
            });
            select.value = selectedAttr;
            select.addEventListener("change", () => {
                selectedAttr = select.value;
                refresh();
            });
            view.appendChild(el("div", { class: "picker-row" }, [
                el("div", { class: "picker-wrapper picker-wrapper-right" }, [
                    el("label", { class: "attr-picker" }, [
                        el("span", null, "Атрибут автоматизации"),
                        select,
                    ]),
                ]),
            ]));
        }
        refresh();
        view.appendChild(el("div", { class: "donuts" }, [totalCard, automatedCard, regressionCard, staleCard]));
        view.appendChild(renderPeriodSection(project));
    }

    function renderError(message) {
        const view = document.getElementById("project-view");
        clear(view);
        view.appendChild(el("div", { class: "error" }, message));
    }

    function aggregateProject(projects, name) {
        const workItems = [];
        for (const p of projects) {
            if (!Array.isArray(p.workItems)) continue;
            for (const wi of p.workItems) {
                workItems.push({ ...wi, _projectId: p.id });
            }
        }
        return { id: "all", name: name || "Все проекты", workItems };
    }

    function csvEscape(value) {
        const s = value == null ? "" : String(value);
        return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }

    function downloadCsv(filename, rows) {
        const csv = rows.map((r) => r.map(csvEscape).join(";")).join("\r\n");
        const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showCsvSnackbar();
    }

    let csvSnackbarTimer = null;
    let csvSnackbarEl = null;
    function showCsvSnackbar() {
        if (csvSnackbarTimer) return;
        if (!csvSnackbarEl) {
            csvSnackbarEl = el("div", { class: "snackbar", role: "status" },
                'При открытии файла в Р7-Офис используйте в качестве разделителя ";" (точку с запятой) для корректного отображения данных');
            document.body.appendChild(csvSnackbarEl);
        }
        csvSnackbarEl.classList.add("visible");
        csvSnackbarTimer = setTimeout(() => {
            if (csvSnackbarEl) csvSnackbarEl.classList.remove("visible");
            csvSnackbarTimer = null;
        }, 10000);
    }

    let topProjectsModalEl = null;
    function openTopProjectsModal(scopeProjects, onPick) {
        const rows = scopeProjects.map((p) => {
            const items = p.workItems || [];
            const total = items.length;
            const auto = items.filter(isAutomated).length;
            const regression = items.filter((wi) => hasType(wi, "Регрессионный")).length;
            const coverage = regression > 0 ? (auto / regression * 100) : 0;
            return { project: p, total, auto, coverage };
        });

        closeTopProjectsModal();

        const close = () => closeTopProjectsModal();
        const backdrop = el("div", { class: "modal-backdrop" });
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) close();
        });

        const dialog = el("div", { class: "modal-dialog" });
        const header = el("div", { class: "modal-header" }, [
            el("h3", null, "Топ проектов"),
            el("button", { type: "button", class: "modal-close", "aria-label": "Закрыть" }, "×"),
        ]);
        header.querySelector(".modal-close").addEventListener("click", close);

        const columns = [
            { key: "name",     label: "Проект",           numeric: false, sortable: false },
            { key: "total",    label: "Всего",            numeric: true,  sortable: true, get: (r) => r.total },
            { key: "auto",     label: "Автоматизированы", numeric: true,  sortable: true, get: (r) => r.auto },
            { key: "coverage", label: "Покрытие",         numeric: true,  sortable: true, get: (r) => r.coverage },
        ];

        let sortKey = "total";
        let sortDir = "desc";

        const table = el("table", { class: "modal-table" });
        const tbody = el("tbody");

        function renderHead() {
            const headRow = el("tr");
            columns.forEach((col) => {
                const isActive = col.sortable && col.key === sortKey;
                const arrowChar = isActive ? (sortDir === "asc" ? "▲" : "▼") : "";
                const classes = [];
                if (col.numeric) classes.push("num");
                if (col.sortable) classes.push("sortable");
                if (isActive) classes.push("active");
                const innerChildren = [el("span", null, col.label)];
                if (col.sortable) {
                    innerChildren.push(el("span", { class: "sort-arrow" }, arrowChar));
                }
                const th = el("th", { class: classes.join(" ") }, [
                    el("span", { class: "th-content" }, innerChildren),
                ]);
                if (col.sortable) {
                    th.addEventListener("click", () => {
                        if (sortKey === col.key) {
                            sortDir = sortDir === "asc" ? "desc" : "asc";
                        } else {
                            sortKey = col.key;
                            sortDir = "desc";
                        }
                        renderTable();
                    });
                }
                headRow.appendChild(th);
            });
            return el("thead", null, [headRow]);
        }

        function renderBody() {
            const col = columns.find((c) => c.key === sortKey) || columns[1];
            const sorted = rows.slice().sort((a, b) => {
                const va = col.get(a);
                const vb = col.get(b);
                let cmp;
                if (typeof va === "number" && typeof vb === "number") cmp = va - vb;
                else cmp = String(va).localeCompare(String(vb), "ru");
                return sortDir === "asc" ? cmp : -cmp;
            });
            clear(tbody);
            sorted.forEach((r) => {
                const nameCell = el("td", { class: "modal-project-name" },
                    r.project.name || `Проект ${r.project.id}`);
                nameCell.addEventListener("click", () => {
                    close();
                    onPick(r.project);
                });
                const coverageText = (Math.floor(r.coverage * 100) / 100).toFixed(2) + "%";
                const coverageClass = r.coverage > 100
                    ? "coverage-bad"
                    : r.coverage >= 70
                        ? "coverage-good"
                        : r.coverage >= 40 ? "coverage-warn" : "coverage-bad";
                tbody.appendChild(el("tr", null, [
                    nameCell,
                    el("td", { class: "num" }, formatNumber(r.total)),
                    el("td", { class: "num" }, formatNumber(r.auto)),
                    el("td", { class: `num ${coverageClass}` }, coverageText),
                ]));
            });
        }

        function renderTable() {
            clear(table);
            table.appendChild(renderHead());
            table.appendChild(tbody);
            renderBody();
        }

        renderTable();

        const body = el("div", { class: "modal-body" }, [table]);
        dialog.appendChild(header);
        dialog.appendChild(body);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);
        topProjectsModalEl = backdrop;

        const onKey = (e) => {
            if (e.key === "Escape") close();
        };
        document.addEventListener("keydown", onKey);
        backdrop._onKey = onKey;
    }

    function closeTopProjectsModal() {
        if (!topProjectsModalEl) return;
        if (topProjectsModalEl._onKey) document.removeEventListener("keydown", topProjectsModalEl._onKey);
        topProjectsModalEl.remove();
        topProjectsModalEl = null;
    }

    const NO_DEPARTMENT = "Без автоматизации";

    function departmentOf(project) {
        const d = project && project.department;
        return d && String(d).trim() !== "" ? d : NO_DEPARTMENT;
    }

    function detectDepartments(projects) {
        const set = new Set();
        for (const p of projects) set.add(departmentOf(p));
        const list = Array.from(set);
        list.sort((a, b) => {
            if (a === NO_DEPARTMENT) return 1;
            if (b === NO_DEPARTMENT) return -1;
            return a.localeCompare(b, "ru");
        });
        return list;
    }

    function buildProjectPicker(items, onSelect) {
        const root = el("div", { class: "combobox" });
        const input = el("input", {
            type: "text",
            class: "combobox-input",
            placeholder: "Поиск проекта…",
            autocomplete: "off",
            spellcheck: "false",
        });
        const list = el("div", { class: "combobox-list" });

        let currentLabel = "";
        let suppressBlurRestore = false;
        let visibleOptions = [];
        let optionNodes = [];
        let highlightedIndex = -1;

        list.addEventListener("mousedown", (e) => {
            e.preventDefault();
        });

        function updateHighlight() {
            optionNodes.forEach((node, idx) => {
                node.classList.toggle("active", idx === highlightedIndex);
            });
            const active = optionNodes[highlightedIndex];
            if (active) active.scrollIntoView({ block: "nearest" });
        }

        function render(filter) {
            clear(list);
            optionNodes = [];
            const f = (filter || "").trim().toLowerCase();
            const fAlt = f ? swapLayout(f) : "";
            visibleOptions = items.filter((it) => {
                if (!f) return true;
                const lab = it.label.toLowerCase();
                return lab.includes(f) || (fAlt !== f && lab.includes(fAlt));
            });
            if (visibleOptions.length === 0) {
                list.appendChild(el("div", { class: "combobox-empty" }, "Ничего не найдено"));
                highlightedIndex = -1;
                return;
            }
            visibleOptions.forEach((it, idx) => {
                const opt = el("div", { class: "combobox-option" }, it.label);
                opt.addEventListener("click", () => selectAt(idx));
                opt.addEventListener("mouseenter", () => {
                    highlightedIndex = idx;
                    updateHighlight();
                });
                list.appendChild(opt);
                optionNodes.push(opt);
            });
            updateHighlight();
        }

        function selectAt(idx) {
            const it = visibleOptions[idx];
            if (!it) return;
            suppressBlurRestore = true;
            input.value = it.label;
            currentLabel = it.label;
            root.classList.remove("open");
            input.blur();
            suppressBlurRestore = false;
            onSelect(it.value);
        }

        function moveHighlight(delta) {
            if (visibleOptions.length === 0) return;
            const len = visibleOptions.length;
            if (highlightedIndex === -1) {
                highlightedIndex = delta > 0 ? 0 : len - 1;
            } else {
                highlightedIndex = (highlightedIndex + delta + len) % len;
            }
            updateHighlight();
        }

        input.addEventListener("focus", () => {
            input.value = "";
            highlightedIndex = -1;
            render("");
            root.classList.add("open");
        });

        input.addEventListener("blur", () => {
            if (suppressBlurRestore) return;
            input.value = currentLabel;
            root.classList.remove("open");
        });

        input.addEventListener("input", () => {
            highlightedIndex = -1;
            render(input.value);
            if (visibleOptions.length > 0) {
                highlightedIndex = 0;
                updateHighlight();
            }
            root.classList.add("open");
        });

        input.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                input.blur();
            } else if (e.key === "ArrowDown") {
                e.preventDefault();
                moveHighlight(1);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                moveHighlight(-1);
            } else if (e.key === "Enter" && highlightedIndex >= 0) {
                e.preventDefault();
                selectAt(highlightedIndex);
            }
        });

        root.appendChild(input);
        root.appendChild(list);

        function setValue(value) {
            const item = items.find((i) => i.value === value);
            if (item) {
                input.value = item.label;
                currentLabel = item.label;
            }
        }

        function selectValue(value) {
            const item = items.find((i) => i.value === value);
            if (!item) return;
            input.value = item.label;
            currentLabel = item.label;
            onSelect(item.value);
        }

        return { root, setValue, selectValue };
    }

    function initView(projects) {
        const projectMount = document.getElementById("project-select");
        const deptMount = document.getElementById("department-select");
        clear(projectMount);
        clear(deptMount);

        const departments = detectDepartments(projects);
        const deptSelect = el("select", { class: "department-select" });
        deptSelect.appendChild(el("option", { value: "all" }, "Все департаменты"));
        departments.forEach((d) => {
            deptSelect.appendChild(el("option", { value: d }, d));
        });
        deptMount.appendChild(deptSelect);

        function rebuildProjectPicker(deptValue) {
            const filtered = deptValue === "all"
                ? projects
                : projects.filter((p) => departmentOf(p) === deptValue);
            const aggregateName = deptValue === "all"
                ? "Все проекты"
                : `Все проекты (${deptValue})`;
            const aggregate = aggregateProject(filtered, aggregateName);
            const items = [
                { value: "all", label: aggregateName },
                ...filtered.map((p, i) => ({
                    value: String(i),
                    label: p.name || `Проект ${p.id || i}`,
                })),
            ];
            clear(projectMount);
            let pickerRef = null;
            const viewCtx = {
                projects: projects,
                department: deptValue === "all" ? null : deptValue,
                filtered,
                selectProjectById: (projectId) => {
                    const idx = filtered.findIndex((p) => String(p.id) === String(projectId));
                    if (idx < 0 || !pickerRef) return;
                    pickerRef.selectValue(String(idx));
                },
            };
            const picker = buildProjectPicker(items, (value) => {
                renderProject(value === "all" ? aggregate : filtered[Number(value)], viewCtx);
            });
            pickerRef = picker;
            projectMount.appendChild(picker.root);
            picker.setValue("all");
            renderProject(aggregate, viewCtx);
        }

        deptSelect.addEventListener("change", () => rebuildProjectPicker(deptSelect.value));
        rebuildProjectPicker("all");
    }

    // ---------- entry ----------

    async function fetchSnapshot() {
        if (typeof DecompressionStream === "function") {
            try {
                const resp = await fetch("data/projects.json.gz", { cache: "no-cache" });
                if (resp.ok) {
                    const stream = resp.body.pipeThrough(new DecompressionStream("gzip"));
                    const text = await new Response(stream).text();
                    return JSON.parse(text);
                }
                if (resp.status !== 404) {
                    throw new Error(`HTTP ${resp.status}`);
                }
            } catch (gzErr) {
                console.warn("gzip load failed, trying raw JSON:", gzErr);
            }
        }
        const resp = await fetch("data/projects.json", { cache: "no-cache" });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json();
    }

    function renderGeneratedAt(value) {
        const host = document.getElementById("generated-at");
        if (!host) return;
        clear(host);
        if (!value) return;

        let label;
        const date = new Date(value);
        if (isNaN(date.getTime())) {
            label = value;
        } else {
            const pad = (n) => String(n).padStart(2, "0");
            label = `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ` +
                `${pad(date.getHours())}:${pad(date.getMinutes())}`;
        }
        host.appendChild(document.createTextNode(`Данные собраны: ${label}`));
    }

    function load() {
        fetchSnapshot()
            .then((snapshot) => {
                const projects = Array.isArray(snapshot)
                    ? snapshot
                    : (snapshot && snapshot.projects);
                if (!Array.isArray(projects)) {
                    throw new Error("Incorrect JSON format");
                }
                snapshotGeneratedAt = (snapshot && snapshot.generatedAt) || null;
                renderGeneratedAt(snapshotGeneratedAt);
                initView(projects);
            })
            .catch((err) => renderError(`Не удалось загрузить данные: ${err.message}`));
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", load);
    } else {
        load();
    }
})();
