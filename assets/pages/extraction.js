/* Page script of extraction.html?id=: review the AI draft tasks of a document (flow 3). */
(function () {
  "use strict";

  var esc = App.esc;
  var READING_MS = 1000;

  var doc = null;
  var ext = null;
  var selectedId = null;

  /** Trả về bản trích xuất của văn bản đang mở, hoặc `null` nếu AI chưa đọc. */
  function findExtraction() {
    return (
      App.store.get().extractions.filter(function (e) {
        return e.documentId === doc.id;
      })[0] || null
    );
  }

  /**
   * Chuẩn hóa các bản nháp lần đầu mở: thêm trạng thái rà soát và chế độ lặp lại đề xuất.
   *
   * Vì sao: dữ liệu trích xuất chỉ có đề xuất của AI; trạng thái chấp nhận, bỏ và phần đã sửa
   * được lưu ngay trên bản nháp để quay lại trang vẫn còn.
   */
  function prepareDrafts() {
    ext.tasks.forEach(function (d) {
      if (!d.state) d.state = "pending";
      if (d.recurrence === undefined) d.recurrence = d.suggestedRecurrence || null;
    });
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
    var page = document.getElementById("page");
    page.innerHTML = headerHtml() + '<div id="ex-body"></div>';
    if (ext) {
      renderBody();
      return;
    }
    // Giả lập thời gian AI đọc văn bản lần đầu.
    document.getElementById("ex-body").innerHTML =
      '<div class="card ex-reading" role="status">' +
      App.icon("loader-circle", { className: "ex-spin" }) +
      '<div><strong>Đang đọc văn bản…</strong><p class="muted">AI đang tìm nhiệm vụ, đơn vị và thời hạn trong ' +
      esc(doc.fileName || "văn bản " + doc.number) +
      ".</p></div></div>";
    setTimeout(function () {
      ext = App.simulateExtraction(doc.id);
      renderBody();
    }, READING_MS);
  }

  /** Trả về HTML phần đầu trang: tên văn bản và liên kết quay lại. */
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

  /** Vẽ phần thân: trạng thái đã xác nhận, hoặc hai khung văn bản gốc và bản nháp. */
  function renderBody() {
    var body = document.getElementById("ex-body");
    if (ext.status === "confirmed") {
      body.innerHTML =
        '<div class="card">' +
        App.emptyState({
          icon: "circle-check",
          title: "Bản trích xuất này đã được xác nhận",
          text:
            (ext.confirmedBy ? ext.confirmedBy + " đã xác nhận lúc " : "Đã xác nhận lúc ") +
            App.fmtDateTime(ext.confirmedAt || ext.createdAt) +
            ". Các nhiệm vụ đã tạo nằm ở trang văn bản.",
          action:
            '<a class="btn" href="document-detail.html?id=' +
            encodeURIComponent(doc.id) +
            '">Xem nhiệm vụ của văn bản</a>',
        }) +
        "</div>";
      return;
    }
    prepareDrafts();
    var existing = App.store.get().tasks.filter(function (t) {
      return t.documentId === doc.id;
    }).length;
    body.innerHTML =
      '<div class="stack">' +
      '<p class="notice">' +
      App.icon("info") +
      "<span>AI đã đọc văn bản lúc " +
      esc(App.fmtDateTime(ext.createdAt)) +
      ". Chưa có nhiệm vụ nào được tạo: chấp nhận, sửa hoặc bỏ từng bản nháp, rồi bấm xác nhận." +
      (existing
        ? " Văn bản đã có " + existing + " nhiệm vụ nhập trước đó; kiểm tra để không tạo trùng."
        : "") +
      "</span></p>" +
      '<div class="tabs ex-tabs" id="ex-tabs" aria-label="Khung hiển thị">' +
      '<button class="tab" data-tab="drafts" aria-selected="true">Bản nháp nhiệm vụ</button>' +
      '<button class="tab" data-tab="source">Văn bản gốc</button></div>' +
      '<div class="split ex-split" id="ex-split" data-show="drafts">' +
      '<section class="pane card" id="pane-source" aria-labelledby="source-title">' +
      '<div class="card-header"><h2 class="section-title" id="source-title">Văn bản gốc</h2>' +
      (doc.fileName
        ? '<span class="small muted wrap-anywhere">' +
          App.icon("paperclip") +
          " " +
          esc(doc.fileName) +
          "</span>"
        : "") +
      '</div><div class="source-text" id="source-text"></div></section>' +
      '<section class="pane" id="pane-drafts" aria-labelledby="drafts-title">' +
      '<div class="card-header"><h2 class="section-title" id="drafts-title">Bản nháp nhiệm vụ</h2>' +
      '<button type="button" class="btn btn-sm" id="add-draft">' +
      App.icon("plus") +
      "Thêm bản nháp</button></div>" +
      '<div class="stack" id="draft-list"></div>' +
      '<div class="ex-confirm card" id="confirm-bar"></div>' +
      "</section></div></div>";

    var split = document.getElementById("ex-split");
    App.tabs(document.getElementById("ex-tabs"), function (key) {
      split.dataset.show = key;
    });
    wireDrafts();
    if (!selectedId && ext.tasks[0]) selectedId = ext.tasks[0].id;
    renderDrafts();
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

  /** Trả về HTML trạng thái rà soát của một bản nháp. */
  function stateBadge(d) {
    if (d.state === "accepted")
      return '<span class="badge">' + App.icon("check") + "Đã chấp nhận</span>";
    if (d.state === "discarded") return '<span class="badge">' + App.icon("x") + "Đã bỏ</span>";
    return '<span class="badge">Chưa rà soát</span>';
  }

  /**
   * Trả về HTML thẻ của một bản nháp: câu gốc, ghi chú chỗ AI chưa chắc, các ô sửa được và nút
   * chấp nhận, bỏ.
   *
   * Bản nháp đã bỏ → thu gọn, chỉ còn nội dung và nút khôi phục.
   */
  function draftHtml(d, index) {
    var prefix = "dr-" + d.id;
    var head =
      '<div class="draft-head"><h3 id="' +
      prefix +
      '-title">Bản nháp ' +
      (index + 1) +
      "</h3>" +
      stateBadge(d) +
      (d.confidence
        ? '<span class="small muted">' + esc(App.label("confidence", d.confidence)) + "</span>"
        : '<span class="small muted">Nhập tay</span>') +
      "</div>";
    var cls =
      "card draft" +
      (d.id === selectedId ? " is-selected" : "") +
      (d.state === "discarded" ? " is-discarded" : "");
    var open =
      '<article class="' +
      cls +
      '" data-id="' +
      esc(d.id) +
      '" aria-labelledby="' +
      prefix +
      '-title">';
    if (d.state === "discarded") {
      return (
        open +
        head +
        '<p class="muted">' +
        esc(d.content || "Bản nháp trống") +
        '</p><div class="actions"><button type="button" class="btn btn-sm" data-act="restore">' +
        App.icon("rotate-ccw") +
        "Khôi phục</button></div></article>"
      );
    }
    var read =
      d.leadUnitText || d.deadlineText
        ? '<p class="small muted">Văn bản ghi: đơn vị “' +
          esc(d.leadUnitText || "không nêu") +
          "”, thời hạn “" +
          esc(d.deadlineText || "không nêu") +
          "”.</p>"
        : "";
    return (
      open +
      head +
      (d.sourceSentence
        ? '<blockquote class="draft-quote">' +
          esc(d.sourceSentence) +
          '</blockquote><button type="button" class="btn btn-sm btn-ghost draft-locate" data-act="locate">' +
          App.icon("eye") +
          "Xem trong văn bản gốc</button>"
        : "") +
      read +
      (d.note
        ? '<p class="notice notice-warning">' +
          App.icon("triangle-alert") +
          "<span>" +
          esc(d.note) +
          "</span></p>"
        : "") +
      TaskCommon.fieldsHtml(prefix, d, { assignee: false, noDeadline: d.deadline === null }) +
      '<div class="actions">' +
      (d.state === "accepted"
        ? '<button type="button" class="btn btn-sm" data-act="unaccept">Bỏ chấp nhận</button>'
        : '<button type="button" class="btn btn-sm" data-act="accept">' +
          App.icon("check") +
          "Chấp nhận</button>") +
      '<button type="button" class="btn btn-sm btn-ghost" data-act="discard">' +
      App.icon("trash-2") +
      "Bỏ bản nháp</button></div></article>"
    );
  }

  /** Vẽ lại danh sách bản nháp, văn bản gốc và thanh xác nhận. */
  function renderDrafts() {
    var list = document.getElementById("draft-list");
    list.innerHTML = ext.tasks.length
      ? ext.tasks.map(draftHtml).join("")
      : '<div class="card">' +
        App.emptyState({
          icon: "file-text",
          title: "AI không tìm thấy nhiệm vụ nào trong văn bản",
          text: "Thêm bản nháp bằng tay nếu văn bản có giao việc.",
        }) +
        "</div>";
    App.upgradeSelects(list);
    var tab = document.querySelector('#ex-tabs [data-tab="drafts"]');
    tab.textContent = "Bản nháp nhiệm vụ (" + live().length + ")";
    renderSource();
    renderConfirm();
  }

  /** Vẽ lại văn bản gốc với câu đang chọn được tô sáng. */
  function renderSource() {
    var html = sourceHtml();
    document.getElementById("source-text").innerHTML =
      html || '<p class="muted">Không có nội dung văn bản.</p>';
  }

  /** Trả về các bản nháp chưa bị bỏ. */
  function live() {
    return ext.tasks.filter(function (d) {
      return d.state !== "discarded";
    });
  }

  /**
   * Trả về lỗi đầu tiên chặn việc xác nhận: `{ draft, index, field, message }`, hoặc `null`.
   *
   * Bản nháp đã chấp nhận mà thiếu nội dung, đơn vị chủ trì, hoặc hạn (khi không đánh dấu
   * "không thời hạn") → chặn.
   */
  function firstIssue() {
    for (var i = 0; i < ext.tasks.length; i += 1) {
      var d = ext.tasks[i];
      if (d.state !== "accepted") continue;
      var n = "Bản nháp " + (i + 1);
      if (!d.leadUnitId)
        return { draft: d, field: "lead", message: n + " chưa có đơn vị chủ trì." };
      if (!d.content) return { draft: d, field: "content", message: n + " chưa có nội dung." };
      if (d.deadline === "") {
        return { draft: d, field: "deadline", message: n + " chưa có hạn hoàn thành." };
      }
    }
    return null;
  }

  /** Vẽ lại thanh xác nhận: số bản nháp theo trạng thái, lý do bị chặn, nút xác nhận. */
  function renderConfirm() {
    var accepted = ext.tasks.filter(function (d) {
      return d.state === "accepted";
    }).length;
    var pending = ext.tasks.filter(function (d) {
      return d.state === "pending";
    }).length;
    var issue = firstIssue();
    var bar = document.getElementById("confirm-bar");
    bar.innerHTML =
      '<div class="ex-confirm-text"><p class="tabular">Đã chấp nhận ' +
      accepted +
      "/" +
      ext.tasks.length +
      " bản nháp" +
      (pending ? " · " + pending + " bản nháp chưa rà soát sẽ không được tạo" : "") +
      ".</p>" +
      (issue
        ? '<p class="error" id="confirm-reason">' +
          esc(issue.message) +
          ' <button type="button" class="btn-link" data-fix="' +
          esc(issue.draft.id) +
          '">Sửa</button></p>'
        : accepted
          ? ""
          : '<p class="help" id="confirm-reason">Chấp nhận ít nhất một bản nháp để tạo nhiệm vụ.</p>') +
      "</div>" +
      '<button type="button" class="btn btn-primary" id="confirm-btn"' +
      (issue || !accepted ? ' disabled aria-describedby="confirm-reason"' : "") +
      ">" +
      App.icon("check") +
      "Xác nhận tạo " +
      accepted +
      " nhiệm vụ</button>";
    var fix = bar.querySelector("[data-fix]");
    if (fix) {
      fix.addEventListener("click", function () {
        var card = cardOf(issue.draft.id);
        TaskCommon.validate(card, TaskCommon.fieldChecks("dr-" + issue.draft.id));
      });
    }
    var btn = document.getElementById("confirm-btn");
    btn.addEventListener("click", confirmDrafts);
  }

  /** Trả về thẻ DOM của một bản nháp. */
  function cardOf(id) {
    return document.querySelector('.draft[data-id="' + CSS.escape(id) + '"]');
  }

  /** Chép giá trị các ô của một thẻ vào bản nháp tương ứng (chưa lưu). */
  function syncDraft(d) {
    if (d.state === "discarded" || !document.getElementById("dr-" + d.id + "-content")) return;
    var v = TaskCommon.readFields("dr-" + d.id);
    d.content = v.content;
    d.leadUnitId = v.leadUnitId;
    d.coordinatingUnitIds = v.coordinatingUnitIds;
    d.deadline = v.deadline;
    d.recurrence = v.recurrence;
  }

  /** Đổi bản nháp đang chọn và tô sáng câu gốc của nó, không vẽ lại các thẻ. */
  function select(id) {
    if (selectedId === id) return;
    selectedId = id;
    document.querySelectorAll(".draft.is-selected").forEach(function (el) {
      el.classList.remove("is-selected");
    });
    var card = cardOf(id);
    if (card) card.classList.add("is-selected");
    renderSource();
    var mark = document.getElementById("source-mark");
    var pane = document.getElementById("pane-source");
    // Chỉ cuộn khung văn bản gốc (khi khung có thanh cuộn riêng), không cuộn cả trang.
    if (mark && pane.scrollHeight > pane.clientHeight) {
      pane.scrollTop = mark.offsetTop - pane.offsetTop - 80;
    }
  }

  /** Gắn sự kiện cho danh sách bản nháp: chọn, sửa, chấp nhận, bỏ, khôi phục, thêm, xác nhận. */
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
      act(draftById(card.dataset.id), btn.dataset.act);
    });
    list.addEventListener("input", function (e) {
      var card = e.target.closest(".draft");
      if (!card) return;
      syncDraft(draftById(card.dataset.id));
      renderConfirm();
    });
    list.addEventListener("change", function (e) {
      var card = e.target.closest(".draft");
      if (!card) return;
      syncDraft(draftById(card.dataset.id));
      App.store.save();
      renderConfirm();
    });
    document.getElementById("add-draft").addEventListener("click", function () {
      var d = {
        id: App.store.newId("x"),
        content: "",
        leadUnitId: null,
        coordinatingUnitIds: [],
        deadline: "",
        recurrence: null,
        sourceSentence: "",
        confidence: null,
        note: "",
        state: "accepted",
      };
      ext.tasks.push(d);
      App.store.save();
      selectedId = d.id;
      renderDrafts();
      document.getElementById("dr-" + d.id + "-content").focus();
    });
  }

  /**
   * Thực hiện một thao tác trên bản nháp rồi vẽ lại và đưa tiêu điểm về thẻ đó.
   *
   * Chấp nhận bản nháp còn thiếu thông tin vẫn được, nhưng hiện lỗi ngay trong thẻ để sửa.
   */
  function act(d, action) {
    syncDraft(d);
    if (action === "locate") {
      document.querySelector('#ex-tabs [data-tab="source"]').click();
      var mark = document.getElementById("source-mark");
      if (mark) mark.scrollIntoView({ block: "center" });
      return;
    }
    if (action === "accept") d.state = "accepted";
    else if (action === "unaccept") d.state = "pending";
    else if (action === "discard") d.state = "discarded";
    else if (action === "restore") d.state = "pending";
    App.store.save();
    renderDrafts();
    var card = cardOf(d.id);
    if (action === "accept") {
      var checks = TaskCommon.fieldChecks("dr-" + d.id);
      if (!TaskCommon.validate(card, checks)) return;
    }
    var focus = card.querySelector("[data-act]:not([data-act=locate])");
    if (focus) focus.focus();
    if (action === "discard") App.toast("Đã bỏ bản nháp. Có thể khôi phục lại.", "info");
  }

  /** Tạo nhiệm vụ từ các bản nháp đã chấp nhận, đánh dấu bản trích xuất đã xác nhận, về văn bản. */
  function confirmDrafts() {
    ext.tasks.forEach(syncDraft);
    var accepted = ext.tasks.filter(function (d) {
      return d.state === "accepted";
    });
    if (!accepted.length || firstIssue()) {
      renderConfirm();
      return;
    }
    accepted.forEach(function (d) {
      TaskCommon.createTask(
        {
          content: d.content,
          leadUnitId: d.leadUnitId,
          coordinatingUnitIds: d.coordinatingUnitIds,
          deadline: d.deadline,
          recurrence: d.recurrence,
          documentId: doc.id,
          sourceSentence: d.sourceSentence,
        },
        d.confidence
          ? "Tạo từ bản nháp AI trích xuất, đã rà soát"
          : "Tạo khi rà soát bản trích xuất",
      );
    });
    ext.status = "confirmed";
    ext.confirmedAt = App.nowStamp();
    ext.confirmedBy = App.currentUser().fullName;
    if (!App.store.save()) return;
    window.location.href =
      "document-detail.html?id=" + encodeURIComponent(doc.id) + "&created=" + accepted.length;
  }

  App.page(init);
})();
