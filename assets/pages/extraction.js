/* Page script of extraction.html?id=: review the AI draft tasks of a document, as in the app. */
(function () {
  "use strict";

  var esc = App.esc;
  var READING_MS = 1000;

  var doc = null;
  var ext = null;
  var selectedId = null;
  var assigned = "";

  /** Trả về bản trích xuất của văn bản đang mở, hoặc `null` nếu AI chưa đọc. */
  function findExtraction() {
    return (
      App.store.get().extractions.filter(function (e) {
        return e.documentId === doc.id;
      })[0] || null
    );
  }

  /** Dựng trang rà soát; mã văn bản không có → "không tìm thấy". */
  function init() {
    doc = App.store.find("documents", App.query("id"));
    if (!doc) {
      App.notFound({
        title: "Không tìm thấy văn bản",
        text: "Không có văn bản để trích xuất, hoặc đường dẫn bị thiếu mã văn bản.",
        href: "documents.html",
        linkLabel: "Về sổ văn bản",
      });
      return;
    }
    ext = findExtraction();
    // Ngày giao mặc định là ngày ban hành, trừ khi ngày đó ở tương lai (như ứng dụng).
    assigned = doc.issueDate && doc.issueDate <= App.TODAY ? doc.issueDate : App.TODAY;
    var page = document.getElementById("page");
    page.innerHTML = headerHtml() + '<div id="ex-body" class="stack"></div>';
    if (ext) {
      renderBody();
      return;
    }
    // Giả lập thời gian AI đọc văn bản khi mở thẳng trang này.
    document.getElementById("ex-body").innerHTML =
      '<div class="card ex-reading" role="status">' +
      App.icon("loader-circle", { className: "ex-spin" }) +
      '<div><strong>Đang đọc văn bản…</strong><p class="muted">AI đang tìm nhiệm vụ, đơn vị và thời hạn. Việc này có thể mất một lúc.</p></div></div>';
    setTimeout(function () {
      ext = App.simulateExtraction(doc.id);
      renderBody();
    }, READING_MS);
  }

  /** Trả về HTML phần đầu trang: tên văn bản, trích yếu và nút quay lại. */
  function headerHtml() {
    return (
      '<div class="page-header"><div><h2>' +
      esc(App.label("docType", doc.type)) +
      " số " +
      esc(doc.number) +
      "</h2><p>" +
      esc(doc.summary) +
      "</p></div>" +
      '<div class="actions"><a class="btn" href="document-detail.html?id=' +
      encodeURIComponent(doc.id) +
      '">' +
      App.icon("arrow-left") +
      "Về văn bản</a></div></div>"
    );
  }

  /** Vẽ phần thân: thông báo đã xác nhận hoặc đã bỏ, hoặc phần rà soát. */
  function renderBody() {
    var body = document.getElementById("ex-body");
    if (ext.status === "confirmed" || ext.status === "discarded") {
      var by = ext.confirmedBy || ext.decidedBy || "";
      body.innerHTML =
        '<div class="card">' +
        App.emptyState({
          icon: "check",
          title:
            ext.status === "confirmed"
              ? "Bản trích xuất này đã được xác nhận"
              : "Bản trích xuất này đã bị bỏ",
          text:
            by +
            " · " +
            App.fmtDateTime(ext.confirmedAt || ext.decidedAt || ext.createdAt) +
            ". Các nhiệm vụ đã tạo nằm ở trang văn bản.",
        }) +
        "</div>";
      return;
    }
    var existing = App.store.get().tasks.filter(function (t) {
      return t.documentId === doc.id;
    }).length;
    var write = App.canEdit();
    body.innerHTML =
      '<p class="notice">' +
      App.icon("search") +
      "<span>AI đã đọc văn bản lúc " +
      esc(App.fmtDateTime(ext.createdAt)) +
      ". Chưa có nhiệm vụ nào được tạo: sửa hoặc bỏ từng bản nháp, rồi bấm xác nhận." +
      (existing
        ? " Văn bản đã có " + existing + " nhiệm vụ nhập trước đó; kiểm tra để không tạo trùng."
        : "") +
      "</span></p>" +
      metaHtml(write) +
      '<div class="tabs ex-tabs" id="ex-tabs" aria-label="Rà soát bản trích xuất">' +
      '<button class="tab" data-tab="drafts" aria-selected="true">Bản nháp nhiệm vụ</button>' +
      '<button class="tab" data-tab="source">Văn bản gốc</button></div>' +
      '<div class="split ex-split" id="ex-split" data-show="drafts">' +
      '<section class="pane card" id="pane-source" aria-labelledby="source-title">' +
      '<div class="card-header"><h2 class="section-title" id="source-title">Văn bản gốc</h2></div>' +
      '<div class="source-text" id="source-text"></div></section>' +
      '<div class="pane stack" id="pane-drafts"><fieldset class="stack ex-fieldset"' +
      (write ? "" : " disabled") +
      '><section class="card" aria-labelledby="drafts-title"><div class="card-header"><h2 class="section-title" id="drafts-title"></h2></div>' +
      '<div class="field ex-assigned"><label for="ex-assigned">Ngày giao</label><input type="date" id="ex-assigned" required max="' +
      App.TODAY +
      '" value="' +
      esc(assigned) +
      '"></div></section>' +
      '<div class="stack" id="draft-list"></div></fieldset>' +
      (write ? '<div class="ex-confirm card" id="confirm-bar" data-bottom-bar></div>' : "") +
      "</div></div>";

    var split = document.getElementById("ex-split");
    App.tabs(document.getElementById("ex-tabs"), function (key) {
      split.dataset.show = key;
    });
    document.getElementById("ex-assigned").addEventListener("change", function (e) {
      assigned = e.target.value;
    });
    var fill = document.getElementById("meta-fill");
    if (fill) {
      fill.addEventListener("click", function () {
        doc.signer = ext.metadata.signer;
        if (!App.store.save()) return;
        App.toast("Đã lưu thông tin văn bản.");
        renderBody();
      });
    }
    wireDrafts();
    if (!selectedId && ext.tasks[0]) selectedId = ext.tasks[0].id;
    renderDrafts();
  }

  /**
   * Trả về HTML thẻ "Thông tin văn bản AI đọc được": giá trị AI đọc, so với văn bản đang lưu.
   *
   * Như ứng dụng: trường đã có giá trị chỉ ghi "Khớp" hoặc "Khác với văn bản"; người ký còn trống
   * thì có nút "Điền vào văn bản". Bản mẫu coi AI đọc đúng các trường đã nhập, trừ người ký.
   */
  function metaHtml(write) {
    if (!ext.metadata) {
      ext.metadata = {
        number: doc.number,
        issueDate: doc.issueDate,
        issuingBody: doc.issuingBody,
        signer: doc.signer || "Nguyễn Văn Thắng",
        summary: doc.summary,
        type: doc.type,
      };
    }
    var m = ext.metadata;
    var rows = [
      ["Số, ký hiệu", m.number, doc.number],
      ["Ngày ban hành", m.issueDate && App.fmtDate(m.issueDate), doc.issueDate && App.fmtDate(doc.issueDate)],
      ["Cơ quan ban hành", m.issuingBody, doc.issuingBody],
      ["Người ký", m.signer, doc.signer, true],
      ["Trích yếu", m.summary, doc.summary],
      ["Loại văn bản", App.label("docType", m.type), App.label("docType", doc.type)],
    ];
    return (
      '<section class="card" aria-labelledby="meta-title"><div class="card-header"><h2 class="section-title" id="meta-title">Thông tin văn bản AI đọc được</h2></div>' +
      '<p class="small muted ex-meta-help">Chỉ là gợi ý. Ô còn trống có thể điền bằng giá trị AI đọc; ô đã có giá trị không bị thay.</p><dl class="dl">' +
      rows
        .filter(function (r) {
          return r[1];
        })
        .map(function (r) {
          var note = r[2]
            ? '<span class="small muted">' + (r[2] === r[1] ? "Khớp" : "Khác với văn bản") + "</span>"
            : write && r[3]
              ? '<button type="button" class="btn btn-sm" id="meta-fill">Điền vào văn bản</button>'
              : "";
          return (
            "<dt>" +
            esc(r[0]) +
            '</dt><dd class="ex-meta-value"><span>' +
            esc(r[1]) +
            "</span>" +
            note +
            "</dd>"
          );
        })
        .join("") +
      "</dl></section>"
    );
  }

  /** Trả về HTML văn bản gốc, tô sáng câu gốc của bản nháp đang chọn. */
  function sourceHtml() {
    var draft = draftById(selectedId);
    var sentence = draft && draft.sourceSentence;
    return (ext.sourceParagraphs || [])
      .map(function (p) {
        var i = sentence ? p.indexOf(sentence) : -1;
        if (i < 0) return "<p>" + esc(p) + "</p>";
        return (
          "<p>" +
          esc(p.slice(0, i)) +
          '<mark id="source-mark">' +
          esc(sentence) +
          "</mark>" +
          esc(p.slice(i + sentence.length)) +
          "</p>"
        );
      })
      .join("");
  }

  /** Trả về bản nháp theo mã, hoặc `null`. */
  function draftById(id) {
    return (
      ext.tasks.filter(function (d) {
        return d.id === id;
      })[0] || null
    );
  }

  /** Trả về HTML các lựa chọn đơn vị đang sử dụng, trừ các mã trong `skip`. */
  function unitChoices(selected, skip) {
    return (
      '<option value="">Chọn đơn vị</option>' +
      App.store
        .get()
        .units.filter(function (u) {
          return !u.retired && (skip || []).indexOf(u.id) < 0;
        })
        .map(function (u) {
          return (
            '<option value="' +
            esc(u.id) +
            '"' +
            (u.id === selected ? " selected" : "") +
            ">" +
            esc(u.name) +
            "</option>"
          );
        })
        .join("")
    );
  }

  /**
   * Trả về HTML thẻ của một bản nháp như ứng dụng: câu gốc, đơn vị văn bản ghi, ghi chú về hạn,
   * các ô sửa được và nút "Bỏ bản nháp". Bản nháp đã bỏ → thu gọn, chỉ còn nội dung và "Khôi phục".
   */
  function draftHtml(d, index) {
    var p = "dr-" + d.id;
    var title =
      '<h3 class="section-title" id="' +
      p +
      '-title">Bản nháp ' +
      (index + 1) +
      (d.removed ? ' <span class="badge st-no-deadline ex-removed">Đã bỏ</span>' : "") +
      "</h3>";
    var open =
      '<article class="card draft' +
      (d.id === selectedId && !d.removed ? " is-selected" : "") +
      '" data-id="' +
      esc(d.id) +
      '" aria-labelledby="' +
      p +
      '-title">';
    if (d.removed) {
      return (
        open +
        '<div class="card-header">' +
        title +
        '<button type="button" class="btn btn-sm" data-act="restore">' +
        App.icon("rotate-ccw") +
        "Khôi phục</button></div>" +
        '<p class="muted wrap-anywhere">' +
        esc(d.content) +
        "</p></article>"
      );
    }
    var coord = (d.coordinatingUnitIds || [])
      .map(function (id) {
        var name = App.unitName(id);
        return (
          '<li><button type="button" class="btn btn-sm" data-act="uncoord" data-unit="' +
          esc(id) +
          '" aria-label="Bỏ bản nháp: ' +
          esc(name) +
          '">' +
          esc(name) +
          App.icon("x") +
          "</button></li>"
        );
      })
      .join("");
    return (
      open +
      '<div class="card-header">' +
      title +
      '<button type="button" class="btn btn-sm btn-ghost" data-act="remove">' +
      App.icon("trash-2") +
      "Bỏ bản nháp</button></div>" +
      '<div class="stack wrap-anywhere">' +
      (d.sourceSentence
        ? '<blockquote class="draft-quote"><span class="visually-hidden">Câu trong văn bản: </span>' +
          esc(d.sourceSentence) +
          "</blockquote>"
        : "") +
      '<p class="small muted">Văn bản ghi: đơn vị “' +
      esc(d.leadUnitText || "không nêu") +
      "”.</p>" +
      (d.note ? '<p class="draft-note small">' + esc(d.note) + "</p>" : "") +
      '<div class="field"><label for="' +
      p +
      '-content">Nội dung nhiệm vụ</label><textarea id="' +
      p +
      '-content" data-f="content" required maxlength="2000">' +
      esc(d.content) +
      "</textarea></div>" +
      '<div class="form-grid"><div class="field"><label for="' +
      p +
      '-lead">Đơn vị chủ trì</label><select class="select" id="' +
      p +
      '-lead" data-f="leadUnitId" required>' +
      unitChoices(d.leadUnitId) +
      '</select></div><div class="field"><label for="' +
      p +
      '-deadline">Hạn hoàn thành</label><input type="date" id="' +
      p +
      '-deadline" data-f="deadline" value="' +
      esc(d.deadline || "") +
      '"></div></div>' +
      '<div class="field"><label for="' +
      p +
      '-coord">Đơn vị phối hợp</label>' +
      (coord ? '<ul class="ex-coord">' + coord + "</ul>" : "") +
      '<select class="select" id="' +
      p +
      '-coord" data-f="coord">' +
      unitChoices("", [d.leadUnitId].concat(d.coordinatingUnitIds || [])) +
      "</select></div></div></article>"
    );
  }

  /** Trả về các bản nháp còn giữ. */
  function kept() {
    return ext.tasks.filter(function (d) {
      return !d.removed;
    });
  }

  /** Vẽ lại danh sách bản nháp, văn bản gốc và thanh xác nhận. */
  function renderDrafts() {
    var list = document.getElementById("draft-list");
    list.innerHTML = ext.tasks.length
      ? ext.tasks.map(draftHtml).join("")
      : '<div class="card">' +
        App.emptyState({ icon: "file-text", title: "AI không tìm thấy nhiệm vụ nào trong văn bản." }) +
        "</div>";
    App.upgradeSelects(list);
    var n = kept().length;
    document.getElementById("drafts-title").innerHTML =
      'Bản nháp nhiệm vụ <span class="muted tabular" style="font-weight:400">(' + n + ")</span>";
    document.querySelector('#ex-tabs [data-tab="drafts"]').textContent =
      "Bản nháp nhiệm vụ (" + n + ")";
    renderSource();
    renderConfirm();
  }

  /** Vẽ lại văn bản gốc với câu đang chọn được tô sáng. */
  function renderSource() {
    document.getElementById("source-text").innerHTML =
      sourceHtml() || '<p class="muted">Không xem trước được tệp này.</p>';
  }

  /** Trả về số thứ tự (từ 1) của bản nháp còn giữ đầu tiên chưa hợp lệ, hoặc 0. */
  function invalidDraft() {
    for (var i = 0; i < ext.tasks.length; i += 1) {
      var d = ext.tasks[i];
      if (d.removed) continue;
      if (!d.content || !d.leadUnitId || (d.deadline && d.deadline < assigned)) return i + 1;
    }
    return 0;
  }

  /** Vẽ lại thanh xác nhận: số bản nháp còn giữ, lỗi nếu có, hai nút bỏ và xác nhận. */
  function renderConfirm() {
    var bar = document.getElementById("confirm-bar");
    if (!bar) return;
    var n = kept().length;
    bar.innerHTML =
      '<p class="small muted" id="confirm-help">' +
      (n
        ? "Còn " + n + " bản nháp. Bản nháp đã bỏ sẽ không được tạo."
        : "Giữ ít nhất một bản nháp để tạo nhiệm vụ.") +
      '</p><p class="error" id="confirm-error" role="alert" hidden></p>' +
      '<div class="ex-confirm-actions"><button type="button" class="btn" id="discard-btn">' +
      App.icon("trash-2") +
      'Bỏ bản trích xuất</button><button type="button" class="btn btn-primary" id="confirm-btn" aria-describedby="confirm-help"' +
      (n ? "" : " disabled") +
      ">" +
      App.icon("check") +
      "Xác nhận tạo " +
      n +
      " nhiệm vụ</button></div>";
    document.getElementById("confirm-btn").addEventListener("click", confirmDrafts);
    document.getElementById("discard-btn").addEventListener("click", function () {
      App.confirm({
        title: "Bỏ bản trích xuất",
        message: "Bỏ bản trích xuất này? Các bản nháp sẽ không được tạo thành nhiệm vụ.",
        confirmLabel: "Bỏ bản trích xuất",
        danger: true,
      }).then(function (ok) {
        if (!ok) return;
        ext.status = "discarded";
        ext.decidedAt = App.nowStamp();
        ext.decidedBy = App.currentUser().fullName;
        if (!App.store.save()) return;
        window.location.href = "document-detail.html?id=" + encodeURIComponent(doc.id);
      });
    });
  }

  /** Đổi bản nháp đang chọn và tô sáng câu gốc của nó, không vẽ lại các thẻ. */
  function select(id) {
    if (selectedId === id) return;
    selectedId = id;
    document.querySelectorAll(".draft.is-selected").forEach(function (el) {
      el.classList.remove("is-selected");
    });
    var card = document.querySelector('.draft[data-id="' + CSS.escape(id) + '"]');
    if (card) card.classList.add("is-selected");
    renderSource();
  }

  /** Gắn sự kiện cho danh sách bản nháp: chọn, sửa, bỏ, khôi phục, thêm và bỏ đơn vị phối hợp. */
  function wireDrafts() {
    var list = document.getElementById("draft-list");
    list.addEventListener("focusin", function (e) {
      var card = e.target.closest(".draft");
      if (card) select(card.dataset.id);
    });
    list.addEventListener("click", function (e) {
      var card = e.target.closest(".draft");
      if (!card) return;
      select(card.dataset.id);
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var d = draftById(card.dataset.id);
      if (btn.dataset.act === "remove") d.removed = true;
      else if (btn.dataset.act === "restore") d.removed = false;
      else if (btn.dataset.act === "uncoord") {
        d.coordinatingUnitIds = d.coordinatingUnitIds.filter(function (x) {
          return x !== btn.dataset.unit;
        });
      }
      App.store.save();
      renderDrafts();
    });
    list.addEventListener("change", function (e) {
      var card = e.target.closest(".draft");
      var f = e.target.dataset.f;
      if (!card || !f) return;
      var d = draftById(card.dataset.id);
      if (f === "coord") {
        if (e.target.value) d.coordinatingUnitIds = (d.coordinatingUnitIds || []).concat(e.target.value);
        App.store.save();
        renderDrafts();
        return;
      }
      d[f] = e.target.value || (f === "leadUnitId" ? null : "");
      App.store.save();
      if (f === "leadUnitId") renderDrafts();
      else renderConfirm();
    });
  }

  /** Tạo nhiệm vụ từ các bản nháp còn giữ, đánh dấu bản trích xuất đã xác nhận, về văn bản. */
  function confirmDrafts() {
    var bad = invalidDraft();
    if (bad) {
      var err = document.getElementById("confirm-error");
      err.textContent = "Bản nháp " + bad + " chưa hợp lệ: kiểm tra nội dung, đơn vị chủ trì và hạn.";
      err.hidden = false;
      return;
    }
    var list = kept();
    list.forEach(function (d) {
      TaskCommon.createTask(
        {
          content: d.content,
          leadUnitId: d.leadUnitId,
          coordinatingUnitIds: d.coordinatingUnitIds || [],
          assignedDate: assigned,
          deadline: d.deadline || null,
          recurrence: null,
          documentId: doc.id,
          sourceSentence: d.sourceSentence,
        },
        "Tạo từ bản nháp AI trích xuất, đã rà soát",
      );
    });
    ext.status = "confirmed";
    ext.confirmedAt = App.nowStamp();
    ext.confirmedBy = App.currentUser().fullName;
    if (!App.store.save()) return;
    window.location.href =
      "document-detail.html?id=" + encodeURIComponent(doc.id) + "&created=" + list.length;
  }

  App.page(init);
})();
