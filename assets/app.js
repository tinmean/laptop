(function () {
  "use strict";

  var STORE_KEY = "laptop-dpp-demo-overrides-v1";
  var SECTION_CONFIG = [
    { key: "identification", label: "識別資訊 / Identification" },
    { key: "device", label: "裝置資訊 / Device" },
    { key: "ownership", label: "持有與保固 / Ownership & Warranty" },
    { key: "repairStatus", label: "維修狀態 / Repair Status" },
    { key: "environmentalCompliance", label: "環境與合規 / Environmental Compliance" },
    { key: "serviceHistory", label: "維修紀錄 / Service History" },
    { key: "platformStatus", label: "平台同步狀態 / Platform Sync Status" }
  ];

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body && document.body.dataset && document.body.dataset.page;
    if (page === "home") initHome();
    if (page === "passport") initPassportPage();
    if (page === "repair") initRepairPage();
    if (page === "upload") initUploadPage();
  });

  async function initHome() {
    var searchInput = document.getElementById("product-search");
    var listEl = document.getElementById("product-list");
    var statusEl = document.getElementById("home-status");

    try {
      var records = await loadProductsIndex("./data/products.csv");

      function render(query) {
        var q = String(query || "").trim().toLowerCase();
        var filtered = records.filter(function (row) {
          if (!q) return true;
          return [
            row.uid,
            row.gtin,
            row.serialNumber,
            row.brand,
            row.modelName,
            row.ownerName,
            row.category,
            row.serviceProvider
          ].join(" ").toLowerCase().indexOf(q) !== -1;
        });

        statusEl.textContent = "共 " + filtered.length + " 筆示範案例 / " + filtered.length + " demo case" + (filtered.length === 1 ? "" : "s");
        renderHomeCards(listEl, filtered);
      }

      searchInput.addEventListener("input", function () {
        render(searchInput.value);
      });

      render("");
    } catch (error) {
      listEl.innerHTML = "";
      statusEl.textContent = "";
      renderError(listEl, "無法載入筆電資料 / Unable to load laptops: " + error.message);
    }
  }

  async function initPassportPage() {
    await initRecordPage({
      pageName: "passport",
      csvPath: "../data/products.csv",
      errorId: "passport-error",
      loadingId: "passport-loading",
      shellId: "passport-shell",
      render: renderPassportView
    });
  }

  async function initRepairPage() {
    await initRecordPage({
      pageName: "repair",
      csvPath: "../data/products.csv",
      errorId: "repair-error",
      loadingId: "repair-loading",
      shellId: "repair-shell",
      render: renderRepairView
    });
  }

  async function initUploadPage() {
    await initRecordPage({
      pageName: "upload",
      csvPath: "../data/products.csv",
      errorId: "upload-error",
      loadingId: "upload-loading",
      shellId: "upload-shell",
      render: renderUploadView
    });
  }

  async function initRecordPage(config) {
    var errorEl = document.getElementById(config.errorId);
    var loadingEl = document.getElementById(config.loadingId);
    var shellEl = document.getElementById(config.shellId);

    try {
      var uid = extractUidFromLocation(config.pageName);
      if (!uid) {
        throw new Error("缺少 UID。請使用 /" + config.pageName + "/01/.../21/... 或 /" + config.pageName + "/?uid=...");
      }

      var products = await loadProductsIndex(config.csvPath);
      var product = findProductByUid(products, uid);
      if (!product) throw new Error("找不到對應的產品 UID / Product UID not found: " + uid);

      var baseRecord = await fetchJson(resolveFromPage(product.passportJsonUrl));
      var state = mergeRecordWithOverride(baseRecord, uid);
      config.render(product, state);

      loadingEl.classList.add("hidden");
      shellEl.classList.remove("hidden");
    } catch (error) {
      loadingEl.classList.add("hidden");
      errorEl.classList.remove("hidden");
      errorEl.textContent = error.message;
    }
  }

  function renderHomeCards(container, items) {
    container.innerHTML = "";
    if (!items.length) {
      var empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "沒有符合條件的筆電示範案例。 / No matching laptop demo cases.";
      container.appendChild(empty);
      return;
    }

    items.forEach(function (row) {
      var card = document.createElement("article");
      card.className = "product-card";

      var title = document.createElement("h3");
      title.textContent = row.brand + " " + row.modelName + " / " + row.serialNumber;
      card.appendChild(title);

      var dl = document.createElement("dl");
      dl.className = "meta-grid";
      addMeta(dl, "UID", row.uid);
      addMeta(dl, "品牌 / Brand", row.brand);
      addMeta(dl, "持有人 / Owner", row.ownerName);
      addMeta(dl, "維修商 / Service Provider", row.serviceProvider);
      card.appendChild(dl);

      var flow = document.createElement("div");
      flow.className = "action-grid";
      flow.appendChild(createLinkButton("查看 DPP / View DPP", buildActionLink("p", row.uid), false));
      flow.appendChild(createLinkButton("維修紀錄示範 / Repair Demo", buildActionLink("repair", row.uid), true));
      flow.appendChild(createLinkButton("上傳示範 / Upload Demo", buildActionLink("upload", row.uid), true));
      card.appendChild(flow);

      var actions = document.createElement("div");
      actions.className = "card-actions";

      var copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary btn-sm";
      copyBtn.textContent = "複製 QR 連結 / Copy QR Link";

      var resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "btn btn-ghost btn-sm";
      resetBtn.textContent = "重設示範狀態 / Reset Demo";

      var status = document.createElement("span");
      status.className = "copy-status muted small";
      status.setAttribute("aria-live", "polite");

      copyBtn.addEventListener("click", function () {
        var urlToCopy = row.qrPayload || row.publicLandingUrl || buildAbsoluteActionUrl("p", row.uid);
        copyToClipboard(urlToCopy).then(function () {
          status.textContent = "已複製 QR 連結 / QR link copied";
        }).catch(function () {
          status.textContent = "複製失敗 / Copy failed";
        });
      });

      resetBtn.addEventListener("click", function () {
        clearOverride(row.uid);
        status.textContent = "已重設此筆示範資料 / Demo state reset";
      });

      actions.appendChild(copyBtn);
      actions.appendChild(resetBtn);
      actions.appendChild(status);
      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function renderPassportView(product, state) {
    document.getElementById("passport-title").textContent = state.identification.brand + " " + state.identification.modelName;
    document.getElementById("passport-subtitle").textContent = "UID " + state.identification.uid + " · " + state.identification.ownerName;
    document.getElementById("repair-link").href = buildActionLink("repair", state.identification.uid);
    document.getElementById("upload-link").href = buildActionLink("upload", state.identification.uid);

    var qrText = product.qrPayload || buildAbsoluteActionUrl("p", state.identification.uid);
    document.getElementById("qr-text").textContent = qrText;
    renderQr(qrText);

    setupTabs();
    renderPassportSections(document.getElementById("passport-sections"), state);
    setupSearchFilter("passport-search", "passport-sections", "search-empty");
    setupDownloadButton("download-json", state, product.serialNumber || "laptop-dpp");
  }

  function renderRepairView(product, state) {
    document.getElementById("repair-title").textContent = "百事益維修作業：" + state.identification.brand + " " + state.identification.modelName;
    document.getElementById("repair-subtitle").textContent = "模擬百事益收到客戶筆電後，更新 DPP 維修紀錄與狀態。";
    document.getElementById("repair-back-link").href = buildActionLink("p", state.identification.uid);
    document.getElementById("repair-passport-link").href = buildActionLink("p", state.identification.uid);

    document.getElementById("repair-get-endpoint").textContent = buildAbsoluteActionUrl("repair", state.identification.uid);
    document.getElementById("repair-put-endpoint").textContent = "/api/v1/repair-records/" + state.identification.uid;

    renderKeyValueList(document.getElementById("repair-summary"), [
      { label: "品牌 / Brand", value: state.identification.brand },
      { label: "型號 / Model", value: state.identification.modelName },
      { label: "序號 / Serial", value: state.identification.serialNumber },
      { label: "客戶 / Owner", value: state.identification.ownerName },
      { label: "目前 DPP 維修狀態 / Repair Status", value: state.repairStatus.currentStatus },
      { label: "預設維修商 / Default Provider", value: product.serviceProvider }
    ]);

    fillRepairForm(product, state);
    bindRepairForm(product, state);
  }

  function renderUploadView(product, state) {
    document.getElementById("upload-title").textContent = "環境部平台上傳示範：" + state.identification.brand + " " + state.identification.modelName;
    document.getElementById("upload-subtitle").textContent = "模擬將百事益新增的維修紀錄送入 dpp.moenv.gov.tw。";
    document.getElementById("upload-back-link").href = buildActionLink("repair", state.identification.uid);
    document.getElementById("upload-passport-link").href = buildActionLink("p", state.identification.uid);

    renderKeyValueList(document.getElementById("upload-status-card"), [
      { label: "最新維修狀態 / Latest Repair Status", value: state.repairStatus.currentStatus },
      { label: "上傳狀態 / Upload Status", value: state.platformStatus.lastUploadStatus || "尚未上傳 / Not uploaded yet" },
      { label: "最後同步時間 / Last Sync", value: state.platformStatus.lastSyncAt || "尚無 / None" }
    ]);

    var latestRecord = getLatestRepairRecord(state);
    var repairCard = document.getElementById("upload-repair-card");
    repairCard.innerHTML = "";
    if (!latestRecord) {
      repairCard.appendChild(createEmptyMessage("目前沒有新的維修紀錄可上傳。請先到維修頁完成一次 DPP 更新。"));
      document.getElementById("upload-payload").textContent = JSON.stringify({
        message: "No repair record available"
      }, null, 2);
    } else {
      repairCard.appendChild(renderFieldList(flattenObject({
        orderId: latestRecord.orderId,
        serviceProvider: latestRecord.serviceProvider,
        intakeDate: latestRecord.intakeDate,
        completedDate: latestRecord.completedDate,
        issue: latestRecord.issue,
        diagnosis: latestRecord.diagnosis,
        repairActions: latestRecord.repairActions,
        replacedParts: latestRecord.replacedParts,
        dppSummary: latestRecord.dppSummary
      })));
      document.getElementById("upload-payload").textContent = JSON.stringify(buildUploadPayload(product, state, latestRecord), null, 2);
    }

    bindUploadButton(product, state, latestRecord);
  }

  function fillRepairForm(product, state) {
    var latest = getLatestRepairRecord(state);
    document.getElementById("repair-order-id").value = latest && latest.orderId ? latest.orderId : "BSI-ACER-20260414-001";
    document.getElementById("repair-provider").value = latest && latest.serviceProvider ? latest.serviceProvider : product.serviceProvider;
    document.getElementById("repair-intake-date").value = latest && latest.intakeDate ? latest.intakeDate : "2026-04-14";
    document.getElementById("repair-completed-date").value = latest && latest.completedDate ? latest.completedDate : "2026-04-14";
    document.getElementById("repair-issue").value = latest && latest.issue ? latest.issue : "客戶反映無法開機，電源燈亮但螢幕無顯示。";
    document.getElementById("repair-diagnosis").value = latest && latest.diagnosis ? latest.diagnosis : "檢測主機板供電異常，並發現記憶體模組接點氧化。";
    document.getElementById("repair-actions").value = latest && latest.repairActions ? latest.repairActions : "清潔接點、重插記憶體、更新 BIOS，並更換主機板電源管理模組。";
    document.getElementById("repair-parts").value = latest && latest.replacedParts ? latest.replacedParts.join(", ") : "Power module PM-TM14, Thermal paste kit";
    document.getElementById("repair-summary-text").value = latest && latest.dppSummary ? latest.dppSummary : "已完成主機板供電修復與 BIOS 更新，DPP 維修狀態改為已完修，待同步至環境部平台。";
  }

  function bindRepairForm(product, state) {
    var form = document.getElementById("repair-form");
    var result = document.getElementById("repair-result");
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var record = {
        orderId: document.getElementById("repair-order-id").value.trim(),
        serviceProvider: document.getElementById("repair-provider").value.trim(),
        intakeDate: document.getElementById("repair-intake-date").value,
        completedDate: document.getElementById("repair-completed-date").value,
        issue: document.getElementById("repair-issue").value.trim(),
        diagnosis: document.getElementById("repair-diagnosis").value.trim(),
        repairActions: document.getElementById("repair-actions").value.trim(),
        replacedParts: splitCommaValues(document.getElementById("repair-parts").value),
        dppSummary: document.getElementById("repair-summary-text").value.trim(),
        updatedAt: new Date().toISOString()
      };

      var nextState = cloneData(state);
      nextState.repairStatus.currentStatus = "已完修，待上傳 / Repaired, pending upload";
      nextState.repairStatus.lastRepairProvider = record.serviceProvider;
      nextState.repairStatus.lastRepairCompletedDate = record.completedDate;
      nextState.repairStatus.lastRepairSummary = record.dppSummary;
      nextState.serviceHistory.records = ensureArray(nextState.serviceHistory.records);
      nextState.serviceHistory.records.unshift(record);
      nextState.platformStatus.lastUploadStatus = "待上傳 / Pending upload";
      nextState.platformStatus.lastSyncAt = "";
      nextState.platformStatus.lastPlatformMessage = "已於維修端更新 DPP，尚未送至環境部平台。";

      saveOverride(nextState.identification.uid, nextState);

      result.classList.remove("hidden");
      result.innerHTML =
        "<h2>維修紀錄已寫入本機 DPP 示範狀態</h2>" +
        "<p>百事益已完成本次維修並更新筆電 DPP。現在可前往上傳頁模擬送件到環境部平台，或回 DPP 頁確認維修紀錄已出現。</p>" +
        "<div class=\"action-grid\">" +
        "<a class=\"btn\" href=\"" + escapeHtml(buildActionLink("upload", nextState.identification.uid)) + "\">前往上傳示範 / Go to Upload Demo</a>" +
        "<a class=\"btn btn-secondary\" href=\"" + escapeHtml(buildActionLink("p", nextState.identification.uid)) + "\">查看更新後 DPP / View DPP</a>" +
        "</div>";
    });
  }

  function bindUploadButton(product, state, latestRecord) {
    var button = document.getElementById("upload-submit");
    var result = document.getElementById("upload-result");

    button.disabled = !latestRecord;
    button.addEventListener("click", function () {
      if (!latestRecord) return;

      var nextState = cloneData(state);
      var ticketNo = "MOENV-DPP-" + nowStamp();
      nextState.platformStatus.lastUploadStatus = "已上傳 / Uploaded";
      nextState.platformStatus.lastSyncAt = new Date().toISOString();
      nextState.platformStatus.lastPlatformMessage = "環境部平台已接收維修紀錄，等待正式審核。";
      nextState.platformStatus.lastSubmissionTicket = ticketNo;
      nextState.platformStatus.lastSubmittedBy = product.serviceProvider;

      saveOverride(nextState.identification.uid, nextState);

      renderKeyValueList(document.getElementById("upload-status-card"), [
        { label: "最新維修狀態 / Latest Repair Status", value: nextState.repairStatus.currentStatus },
        { label: "上傳狀態 / Upload Status", value: nextState.platformStatus.lastUploadStatus },
        { label: "最後同步時間 / Last Sync", value: nextState.platformStatus.lastSyncAt }
      ]);

      result.classList.remove("hidden");
      result.innerHTML =
        "<h2>上傳模擬成功 / Upload simulated successfully</h2>" +
        "<p>已模擬將維修紀錄送到 <span class=\"mono\">dpp.moenv.gov.tw</span>，平台回傳受理編號 <strong>" + escapeHtml(ticketNo) + "</strong>。</p>" +
        "<p class=\"muted\">這是靜態前端示範，沒有真的呼叫外部 API。</p>";
    });
  }

  function renderPassportSections(container, state) {
    container.innerHTML = "";
    SECTION_CONFIG.forEach(function (sectionDef) {
      var sectionData = state[sectionDef.key];
      if (!sectionData) return;

      var section = document.createElement("section");
      section.className = "section-card";

      var title = document.createElement("h2");
      title.textContent = sectionDef.label;
      section.appendChild(title);

      if (sectionDef.key === "serviceHistory") {
        section.appendChild(renderServiceHistory(sectionData.records || []));
      } else {
        section.appendChild(renderFieldList(flattenObject(sectionData)));
      }
      container.appendChild(section);
    });
  }

  function renderServiceHistory(records) {
    var list = document.createElement("div");
    list.className = "event-list";

    if (!records.length) {
      list.appendChild(createEmptyMessage("目前沒有維修紀錄。 / No repair records yet."));
      return list;
    }

    records.forEach(function (record) {
      var item = document.createElement("article");
      item.className = "event-item searchable";
      item.dataset.searchText = JSON.stringify(record).toLowerCase();

      var title = document.createElement("h3");
      title.textContent = (record.orderId || "維修單 / Repair Order") + " · " + (record.serviceProvider || "");
      item.appendChild(title);

      var meta = document.createElement("p");
      meta.className = "event-meta";
      meta.textContent = [
        record.intakeDate ? "收件 Intake: " + record.intakeDate : "",
        record.completedDate ? "完修 Completed: " + record.completedDate : ""
      ].filter(Boolean).join(" · ");
      item.appendChild(meta);

      if (record.dppSummary) {
        var desc = document.createElement("p");
        desc.className = "event-desc";
        desc.textContent = record.dppSummary;
        item.appendChild(desc);
      }

      item.appendChild(renderFieldList(flattenObject({
        issue: record.issue,
        diagnosis: record.diagnosis,
        repairActions: record.repairActions,
        replacedParts: record.replacedParts,
        updatedAt: record.updatedAt
      })));

      list.appendChild(item);
    });
    return list;
  }

  function renderFieldList(rows) {
    var wrap = document.createElement("div");
    wrap.className = "field-list";
    rows.forEach(function (row) {
      var item = document.createElement("div");
      item.className = "field-row searchable";
      item.dataset.searchText = (row.label + " " + stringifyValue(row.value)).toLowerCase();

      var label = document.createElement("div");
      label.className = "field-label";
      label.textContent = row.label;

      var value = document.createElement("div");
      value.className = "field-value";
      appendValueNode(value, row.value);

      item.appendChild(label);
      item.appendChild(value);
      wrap.appendChild(item);
    });
    return wrap;
  }

  function renderKeyValueList(container, rows) {
    container.innerHTML = "";
    container.appendChild(renderFieldList(rows));
  }

  function appendValueNode(container, value) {
    if (Array.isArray(value)) {
      var row = document.createElement("div");
      row.className = "chip-row";
      value.forEach(function (v) {
        var chip = document.createElement("span");
        chip.className = "chip";
        chip.textContent = stringifyValue(v);
        row.appendChild(chip);
      });
      container.appendChild(row);
      return;
    }

    if (value && typeof value === "object") {
      var pre = document.createElement("pre");
      pre.className = "json-preview";
      pre.textContent = JSON.stringify(value, null, 2);
      container.appendChild(pre);
      return;
    }

    var text = String(value == null ? "" : value);
    if (/^https?:\/\//i.test(text)) {
      var link = document.createElement("a");
      link.href = text;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = text;
      container.appendChild(link);
    } else {
      if (text.length > 22 && (text.indexOf("/") !== -1 || text.indexOf("-") !== -1)) {
        container.classList.add("mono");
      }
      container.textContent = text;
    }
  }

  function setupTabs() {
    var publicTab = document.getElementById("tab-public");
    var restrictedTab = document.getElementById("tab-restricted");
    var publicPanel = document.getElementById("panel-public");
    var restrictedPanel = document.getElementById("panel-restricted");

    publicTab.addEventListener("click", function () {
      publicTab.classList.add("is-active");
      restrictedTab.classList.remove("is-active");
      publicTab.setAttribute("aria-selected", "true");
      restrictedTab.setAttribute("aria-selected", "false");
      publicPanel.classList.remove("hidden");
      restrictedPanel.classList.add("hidden");
    });

    restrictedTab.addEventListener("click", function () {
      restrictedTab.classList.add("is-active");
      publicTab.classList.remove("is-active");
      restrictedTab.setAttribute("aria-selected", "true");
      publicTab.setAttribute("aria-selected", "false");
      restrictedPanel.classList.remove("hidden");
      publicPanel.classList.add("hidden");
    });
  }

  function setupSearchFilter(inputId, containerId, emptyId) {
    var input = document.getElementById(inputId);
    var container = document.getElementById(containerId);
    var emptyEl = document.getElementById(emptyId);

    input.addEventListener("input", applyFilter);
    applyFilter();

    function applyFilter() {
      var q = String(input.value || "").trim().toLowerCase();
      var visible = 0;
      container.querySelectorAll(".searchable").forEach(function (node) {
        var show = !q || (node.dataset.searchText || "").indexOf(q) !== -1;
        node.classList.toggle("hidden", !show);
        if (show) visible += 1;
      });
      emptyEl.classList.toggle("hidden", visible > 0 || !q);
    }
  }

  function setupDownloadButton(buttonId, state, fileNamePrefix) {
    var button = document.getElementById(buttonId);
    button.addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = sanitizeFilename(fileNamePrefix) + "-dpp.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 0);
    });
  }

  function renderQr(text) {
    if (window.BatteryQr && typeof window.BatteryQr.render === "function") {
      window.BatteryQr.render({
        target: document.getElementById("qr-target"),
        text: text,
        size: 220
      });
    }
  }

  function buildUploadPayload(product, state, latestRecord) {
    return {
      endpoint: "https://dpp.moenv.gov.tw/api/v1/passports/laptops/repair-records",
      method: "POST",
      submittedBy: product.serviceProvider,
      submittedAt: new Date().toISOString(),
      passport: {
        uid: state.identification.uid,
        gtin: state.identification.gtin,
        serialNumber: state.identification.serialNumber,
        brand: state.identification.brand,
        modelName: state.identification.modelName
      },
      repairRecord: latestRecord,
      syncNote: "Static demo payload for MOENV DPP platform"
    };
  }

  async function loadProductsIndex(path) {
    var response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status + " while loading " + path);
    return parseCsv(await response.text());
  }

  async function fetchJson(path) {
    var response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status + " while loading " + path);
    return response.json();
  }

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var i = 0;
    var inQuotes = false;

    while (i < text.length) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i += 1;
          continue;
        }
        cell += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        inQuotes = true;
        i += 1;
        continue;
      }
      if (ch === ",") {
        row.push(cell);
        cell = "";
        i += 1;
        continue;
      }
      if (ch === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i += 1;
        continue;
      }
      if (ch !== "\r") {
        cell += ch;
      }
      i += 1;
    }

    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }

    var headers = rows[0].map(function (value) { return value.trim(); });
    return rows.slice(1).filter(function (cells) {
      return cells.some(function (entry) { return String(entry).trim() !== ""; });
    }).map(function (cells) {
      var obj = {};
      headers.forEach(function (header, index) {
        obj[header] = cells[index] == null ? "" : cells[index];
      });
      return obj;
    });
  }

  function extractUidFromLocation(action) {
    var params = new URLSearchParams(window.location.search);
    if (params.get("uid")) return normalizeUid(decodeURIComponent(params.get("uid")));

    var marker = "/" + action + "/";
    var path = window.location.pathname || "";
    var idx = path.indexOf(marker);
    if (idx === -1) return "";

    var rest = path.slice(idx + marker.length).replace(/^index\.html\/?/, "").replace(/\/+$/, "");
    try {
      return normalizeUid(decodeURIComponent(rest));
    } catch (_error) {
      return normalizeUid(rest);
    }
  }

  function findProductByUid(products, uid) {
    return products.find(function (row) {
      return normalizeUid(row.uid) === normalizeUid(uid);
    });
  }

  function buildActionLink(action, uid) {
    return getProjectRootPrefix() + "/" + action + "/" + String(uid || "").split("/").map(encodeURIComponent).join("/");
  }

  function buildAbsoluteActionUrl(action, uid) {
    return window.location.origin + buildActionLink(action, uid);
  }

  function flattenObject(obj, prefix) {
    var rows = [];
    Object.keys(obj || {}).forEach(function (key) {
      var value = obj[key];
      if (value == null || value === "") return;
      var label = prefix ? prefix + " / " + humanizeKey(key) : humanizeKey(key);
      if (Array.isArray(value) && value.every(isScalar)) {
        rows.push({ label: label, value: value });
        return;
      }
      if (typeof value === "object" && !Array.isArray(value)) {
        rows = rows.concat(flattenObject(value, label));
        return;
      }
      rows.push({ label: label, value: value });
    });
    return rows;
  }

  function mergeRecordWithOverride(baseRecord, uid) {
    var overrideMap = readOverrides();
    var override = overrideMap[normalizeUid(uid)];
    return override ? deepMerge(baseRecord, override) : baseRecord;
  }

  function saveOverride(uid, state) {
    var all = readOverrides();
    all[normalizeUid(uid)] = state;
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  }

  function clearOverride(uid) {
    var all = readOverrides();
    delete all[normalizeUid(uid)];
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  }

  function readOverrides() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    } catch (_error) {
      return {};
    }
  }

  function deepMerge(base, extra) {
    if (Array.isArray(base) || Array.isArray(extra)) return cloneData(extra);
    if (!isObject(base) || !isObject(extra)) return extra;
    var merged = cloneData(base);
    Object.keys(extra).forEach(function (key) {
      if (isObject(extra[key]) && isObject(merged[key])) merged[key] = deepMerge(merged[key], extra[key]);
      else merged[key] = cloneData(extra[key]);
    });
    return merged;
  }

  function splitCommaValues(text) {
    return String(text || "").split(",").map(function (item) {
      return item.trim();
    }).filter(Boolean);
  }

  function getLatestRepairRecord(state) {
    var records = ensureArray(state.serviceHistory && state.serviceHistory.records);
    return records.length ? records[0] : null;
  }

  function ensureArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function humanizeKey(key) {
    var aliases = {
      uid: "UID",
      gtin: "GTIN",
      modelId: "型號代碼 / Model ID",
      modelName: "型號 / Model",
      ownerName: "持有人 / Owner",
      ownerOrganization: "持有單位 / Owner Organization",
      ownerContact: "聯絡窗口 / Contact",
      serialNumber: "序號 / Serial Number",
      brand: "品牌 / Brand",
      category: "類別 / Category",
      materialComposition: "材質組成 / Material Composition",
      repairabilityScore: "可維修分數 / Repairability Score",
      warrantyStatus: "保固狀態 / Warranty Status",
      currentStatus: "目前狀態 / Current Status",
      lastRepairProvider: "最後維修商 / Last Repair Provider",
      lastRepairCompletedDate: "最後完修日期 / Last Repair Completed Date",
      lastRepairSummary: "最後維修摘要 / Last Repair Summary",
      energyStar: "Energy Star",
      epeat: "EPEAT",
      lastUploadStatus: "上傳狀態 / Upload Status",
      lastSyncAt: "最後同步時間 / Last Sync Time",
      lastPlatformMessage: "平台訊息 / Platform Message",
      lastSubmissionTicket: "受理編號 / Submission Ticket",
      lastSubmittedBy: "送件者 / Submitted By",
      orderId: "維修單號 / Repair Order",
      serviceProvider: "維修商 / Service Provider",
      intakeDate: "收件日期 / Intake Date",
      completedDate: "完修日期 / Completed Date",
      issue: "報修內容 / Reported Issue",
      diagnosis: "檢測結果 / Diagnosis",
      repairActions: "維修措施 / Repair Actions",
      replacedParts: "更換零件 / Replaced Parts",
      dppSummary: "DPP 更新摘要 / DPP Summary",
      updatedAt: "更新時間 / Updated At"
    };
    if (aliases[key]) return aliases[key];
    return String(key).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function renderError(container, message) {
    var item = document.createElement("div");
    item.className = "error";
    item.textContent = message;
    container.appendChild(item);
  }

  function createLinkButton(text, href, secondary) {
    var link = document.createElement("a");
    link.className = secondary ? "btn btn-secondary" : "btn";
    link.href = href;
    link.textContent = text;
    return link;
  }

  function addMeta(dl, label, value) {
    var wrap = document.createElement("div");
    var dt = document.createElement("dt");
    var dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value == null ? "" : String(value);
    if (label === "UID") dd.className = "mono";
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    dl.appendChild(wrap);
  }

  function createEmptyMessage(text) {
    var p = document.createElement("p");
    p.className = "muted";
    p.textContent = text;
    return p;
  }

  function normalizeUid(uid) {
    return String(uid || "").replace(/^\/+|\/+$/g, "").trim();
  }

  function getProjectRootPrefix() {
    var path = window.location.pathname || "/";
    var markers = ["/p/", "/repair/", "/upload/"];
    for (var i = 0; i < markers.length; i += 1) {
      if (path.indexOf(markers[i]) !== -1) return path.split(markers[i])[0];
    }
    return path.replace(/\/[^/]*$/, "");
  }

  function resolveFromPage(path) {
    if (/^https?:\/\//i.test(path)) return path;
    return new URL(path, window.location.href).toString();
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(String(text || ""));
    }
    return new Promise(function (resolve, reject) {
      try {
        var textarea = document.createElement("textarea");
        textarea.value = String(text || "");
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        var ok = document.execCommand("copy");
        textarea.remove();
        if (ok) resolve();
        else reject(new Error("copy failed"));
      } catch (error) {
        reject(error);
      }
    });
  }

  function sanitizeFilename(input) {
    return String(input || "file").replace(/[^a-z0-9._-]+/gi, "_");
  }

  function stringifyValue(value) {
    if (Array.isArray(value)) return value.join(", ");
    if (value && typeof value === "object") return JSON.stringify(value);
    return String(value == null ? "" : value);
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function nowStamp() {
    var now = new Date();
    return String(now.getFullYear()) +
      pad(now.getMonth() + 1) +
      pad(now.getDate()) + "-" +
      pad(now.getHours()) +
      pad(now.getMinutes()) +
      pad(now.getSeconds());
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isScalar(value) {
    return value == null || ["string", "number", "boolean"].indexOf(typeof value) !== -1;
  }

  function isObject(value) {
    return value && typeof value === "object" && !Array.isArray(value);
  }
})();
