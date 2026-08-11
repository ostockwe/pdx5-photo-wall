// ==UserScript==
// @name         PPA Small Sort Percentage
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Displays Extra Small package percentage on FCLM PPA Inspect Node page
// @author       You
// @match        https://fclm-portal.amazon.com/ppa/inspect/node*
// @grant        GM_addStyle
// ==/UserScript==

(function () {
    'use strict';

    GM_addStyle(`
        #small-sort-banner {
            position: fixed;
            top: 10px;
            right: 10px;
            z-index: 99999;
            background: #232f3e;
            color: #fff;
            padding: 12px 15px;
            border-radius: 6px;
            font-family: Arial, sans-serif;
            box-shadow: 0 3px 9px rgba(0,0,0,0.3);
            min-width: 150px;
            text-align: center;
            cursor: grab;
            user-select: none;
        }
        #small-sort-banner.dragging {
            cursor: grabbing;
            opacity: 0.9;
        }
        #small-sort-banner .title {
            font-size: 9px;
            color: #aaa;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 3px;
        }
        #small-sort-banner .percentage {
            font-size: 24px;
            font-weight: bold;
            color: #ff9900;
        }
        #small-sort-banner .details {
            font-size: 9px;
            color: #ccc;
            margin-top: 3px;
        }
    `);

    function createBanner() {
        let banner = document.getElementById('small-sort-banner');
        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'small-sort-banner';
            document.body.appendChild(banner);
        }
        banner.innerHTML = `
            <div class="title">Small Sort %</div>
            <div class="percentage" id="ss-percent">--</div>
            <div class="details" id="ss-details">Waiting for data...</div>
        `;

        // Make draggable
        let isDragging = false;
        let offsetX = 0;
        let offsetY = 0;

        banner.addEventListener('mousedown', (e) => {
            isDragging = true;
            offsetX = e.clientX - banner.getBoundingClientRect().left;
            offsetY = e.clientY - banner.getBoundingClientRect().top;
            banner.classList.add('dragging');
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            banner.style.left = (e.clientX - offsetX) + 'px';
            banner.style.top = (e.clientY - offsetY) + 'px';
            banner.style.right = 'auto';
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                banner.classList.remove('dragging');
            }
        });

        return banner;
    }

    function getUnitsFromRow(row) {
        // Target the cell with class containing "_units_"
        const unitsCell = row.querySelector('td[class*="_units_"]');
        if (unitsCell) {
            const val = parseFloat(unitsCell.textContent.trim().replace(/,/g, ''));
            if (!isNaN(val)) return val;
        }
        // Fallback: look for _eachCount_ which is the Qty column (same value as units usually)
        const eachCell = row.querySelector('td[class*="_eachCount_"]');
        if (eachCell) {
            const val = parseFloat(eachCell.textContent.trim().replace(/,/g, ''));
            if (!isNaN(val)) return val;
        }
        return 0;
    }

    function calculateSmallSortPercentage() {
        let extraSmallUnits = 0;
        let totalUnits = 0;

        const allRows = Array.from(document.querySelectorAll('tr'));

        // Step 1: Find the row that contains "Container Building" text in a cell
        let containerBuildingRowIndex = -1;
        for (let i = 0; i < allRows.length; i++) {
            const cells = allRows[i].querySelectorAll('td, th');
            for (let c = 0; c < cells.length; c++) {
                if (cells[c].textContent.trim().match(/^Container\s*Building$/i)) {
                    containerBuildingRowIndex = i;
                    break;
                }
            }
            if (containerBuildingRowIndex >= 0) break;
        }

        if (containerBuildingRowIndex < 0) return null;

        // Step 2: From Container Building row, scan forward to find Extra Small and Total
        for (let i = containerBuildingRowIndex; i < allRows.length; i++) {
            const row = allRows[i];

            // Check for Extra Small
            const buttons = row.querySelectorAll('button[class*="_attributeChip_"]');
            let hasPackage = false;
            let hasExtraSmall = false;

            buttons.forEach(btn => {
                const text = btn.textContent.trim();
                if (text === 'Package') hasPackage = true;
                if (text === 'Extra Small') hasExtraSmall = true;
            });

            if (hasPackage && hasExtraSmall) {
                extraSmallUnits = getUnitsFromRow(row);
            }

            // Check for Total row (this ends the Container Building section)
            if (row.className && row.className.match(/_lineItemTotal_/)) {
                totalUnits = getUnitsFromRow(row);
                break; // Stop at the first Total after Container Building
            }
        }

        if (extraSmallUnits > 0 && totalUnits > 0) {
            const pct = ((extraSmallUnits / totalUnits) * 100).toFixed(1);
            return {
                percentage: pct,
                extraSmall: extraSmallUnits,
                total: totalUnits
            };
        }

        return null;
    }

    function updateDisplay() {
        const result = calculateSmallSortPercentage();
        const pctEl = document.getElementById('ss-percent');
        const detailsEl = document.getElementById('ss-details');

        if (!pctEl || !detailsEl) return;

        if (result) {
            pctEl.textContent = `${result.percentage}%`;
            detailsEl.textContent = `${result.extraSmall.toLocaleString()} XS / ${result.total.toLocaleString()} Total`;
        } else {
            pctEl.textContent = '--';
            detailsEl.textContent = 'Waiting for data...';
        }
    }

    function init() {
        createBanner();

        // Run once on page load
        updateDisplay();

        // Watch for clicks on the "Generate Report" button and recalculate after
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (btn && btn.textContent.trim().match(/Generate\s*Report/i)) {
                // Wait a few seconds for data to load after clicking
                setTimeout(updateDisplay, 3000);
                setTimeout(updateDisplay, 6000);
            }
        });
    }

    if (document.readyState === 'complete') {
        init();
    } else {
        window.addEventListener('load', init);
    }

})();
