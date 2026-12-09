/* Page script of document-detail.html?id=: metadata, files, AI extraction, tasks split from it. */
(function () {
  "use strict";

  var esc = App.esc;

  /** Trả về HTML một dòng giá trị; rỗng → gạch ngang như ứng dụng. */
  function row(label, html) {
    return "<dt>" + esc(label) + "</dt><dd>" + (html ? html : "—") + "</dd>";
  }

  /** Trả về bản trích xuất AI của văn bản, hoặc `null` nếu chưa chạy. */
  function extractionOf(docId) {
    return (
      App.store.get().extractions.filter(function (e) {
        return e.documentId === docId;
      })[0] || null
    );
  }

  /**
   * Hiện thông báo do trang trước gửi qua URL (`saved`, `created`) rồi xóa khỏi URL.
   *
   * Vì sao: thông báo nổi không sống qua lần chuyển trang, nên trang đích hiện thay; xóa tham
   * số để tải lại trang không hiện lại thông báo.
   */
  function flashFromQuery(id) {
    var created = App.query("created");
    if (App.query("saved")) App.toast("Đã lưu văn bản.");
    if (created) App.toast("Đã tạo " + Number(created) + " nhiệm vụ từ bản trích xuất.");
    if (App.query("saved") || created) {
      history.replaceState(null, "", "document-detail.html?id=" + encodeURIComponent(id));
    }
  }

  /** Dựng trang chi tiết văn bản; mã không có → trạng thái "không tìm thấy". */
  function init() {
    var id = App.query("id");
    var doc = App.store.find("documents", id);
    if (!doc) {
      App.notFound({
        title: "Không tìm thấy văn bản",
        text: "Văn bản cần mở không có trong sổ hoặc đường dẫn bị thiếu mã.",
        href: "documents.html",
        linkLabel: "Về sổ văn bản",
      });
      return;
    }
    flashFromQuery(doc.id);
    render(doc);
  }

  /** Trả về tên các tệp đính kèm của văn bản (tệp nhập lúc đầu và tệp tải thêm). */
  function fileNames(doc) {
    return (doc.fileName ? [doc.fileName] : []).concat(doc.files || []);
  }

  /**
   * Trả về HTML thẻ "Trích xuất bằng AI" như ứng dụng: nút "Trích xuất nhiệm vụ" (cần có tệp) và
   * lượt trích xuất của văn bản với trạng thái, người chạy, số bản nháp, nút rà soát hoặc xem.
   */
  function aiCard(doc, ext) {
    var files = fileNames(doc);
    var labels = { pending: "Chờ rà soát", confirmed: "Đã xác nhận", discarded: "Đã bỏ" };
    var cls = { pending: "st-due-soon", confirmed: "st-done", discarded: "st-no-deadline" };
    var run = ext
      ? '<ul class="ai-runs"><li><span class="badge ai-badge ' +
        cls[ext.status] +
        '">' +
        esc(labels[ext.status] || ext.status) +
        '</span><div class="ai-run-body"><div class="wrap-anywhere">' +
        esc(files[0] || doc.number) +
        '</div><div class="small muted tabular">' +
        esc(
          [ext.createdBy || doc.createdBy, App.fmtDateTime(ext.createdAt)]
            .filter(Boolean)
            .join(" · "),
        ) +
        " · " +
        (ext.tasks || []).length +
        ' bản nháp</div></div><a class="btn btn-sm' +
        (ext.status === "pending" ? " btn-primary" : "") +
        '" href="extraction.html?id=' +
        encodeURIComponent(doc.id) +
        '">' +
        (ext.status === "pending" ? "Rà soát" : "Xem") +
        "</a></li></ul>"
      : '<p class="muted">Chưa trích xuất lần nào.</p>';
    return (
      '<section class="card" aria-labelledby="ai-title"><div class="card-header"><h2 class="section-title" id="ai-title">Trích xuất bằng AI</h2>' +
      '<button type="button" class="btn btn-primary" id="run-ai" data-requires="edit"' +
      (files.length && !(ext && ext.status === "pending") ? "" : " disabled") +
      ">" +
      App.icon("list-checks") +
      "Trích xuất nhiệm vụ</button></div>" +
      (files.length ? "" : '<p class="small muted ai-hint">Tải tệp văn bản lên trước khi trích xuất.</p>') +
      run +
      "</section>"
    );
  }

  /** Vẽ (lại) toàn bộ nội dung trang theo dữ liệu hiện tại của văn bản, bố cục như ứng dụng. */
  function render(doc) {
    var page = document.getElementById("page");
    var tasks = App.store.get().tasks.filter(function (t) {
      return t.documentId === doc.id;
    });
    var ext = extractionOf(doc.id);

    page.innerHTML =
      '<div class="page-header"><div><h2>' +
      esc(App.label("docType", doc.type)) +
      " số " +
      esc(doc.number) +
      "</h2><p>" +
      esc(doc.summary) +
      "</p></div>" +
      '<div class="actions" data-requires="edit">' +
      '<button type="button" class="btn" id="edit-doc">' +
      App.icon("pencil") +
      "Sửa thông tin</button>" +
      '<a class="btn btn-primary" href="task-new.html?documentId=' +
      encodeURIComponent(doc.id) +
      '">' +
      App.icon("plus") +
      "Thêm nhiệm vụ</a></div></div>" +
      '<section class="card" aria-labelledby="meta-title"><div class="card-header"><h2 class="section-title" id="meta-title">Thông tin văn bản</h2></div><dl class="dl">' +
      row("Số, ký hiệu", esc(doc.number)) +
      row("Loại văn bản", esc(App.label("docType", doc.type))) +
      row("Văn bản đến, đi", esc(App.label("direction", doc.direction))) +
      row("Ngày ban hành", '<span class="tabular">' + esc(App.fmtDate(doc.issueDate)) + "</span>") +
      row("Cơ quan ban hành", esc(doc.issuingBody)) +
      row("Người ký", esc(doc.signer)) +
      row("Trích yếu", esc(doc.summary)) +
      row(
        "Người nhập",
        doc.createdBy
          ? esc(doc.createdBy) +
              ' <span class="tabular">lúc ' +
              esc(App.fmtDateTime(doc.createdAt)) +
              "</span>"
          : "",
      ) +
      "</dl></section>" +
      App.filesCard(fileNames(doc)) +
      aiCard(doc, ext) +
      '<section class="card card-flush" aria-labelledby="tasks-title"><div class="card-header"><h2 class="section-title" id="tasks-title">Nhiệm vụ tách từ văn bản <span class="muted tabular" style="font-weight:400">(' +
      tasks.length +
      ')</span></h2></div><div id="task-table"></div></section>';

    App.renderTable(document.getElementById("task-table"), {
      caption: "Nhiệm vụ tách từ văn bản",
      rows: tasks,
      columns: [
        {
          label: "Nội dung",
          className: "col-wide",
          render: function (t) {
            return (
              '<a href="task-detail.html?id=' +
              encodeURIComponent(t.id) +
              '">' +
              esc(t.content) +
              "</a>"
            );
          },
        },
        {
          label: "Đơn vị chủ trì",
          render: function (t) {
            return esc(App.unitName(t.leadUnitId));
          },
        },
        {
          label: "Hạn",
          className: "center nowrap",
          render: function (t) {
            return t.deadline ? esc(App.fmtDate(t.deadline)) : '<span class="muted">Không</span>';
          },
        },
        {
          label: "Trạng thái",
          className: "center nowrap",
          render: function (t) {
            var days = App.daysLeftText(t);
            return (
              App.statusBadge(App.getTaskStatus(t)) +
              (days ? '<div class="small muted tabular">' + esc(days) + "</div>" : "")
            );
          },
        },
        {
          label: "Tiến độ",
          className: "center nowrap",
          render: function (t) {
            return TaskCommon.progressOf(t) + "%";
          },
        },
      ],
      empty: { icon: "search", title: "Chưa có dữ liệu" },
    });

    // "Hỏi trợ lý" on each file row: a new assistant conversation holding a copy of that file.
    page.querySelectorAll(".file-list > li").forEach(function (li, i) {
      var name = fileNames(doc)[i];
      li.classList.add("doc-file-row");
      li.insertAdjacentHTML(
        "beforeend",
        '<a class="btn btn-sm" href="assistant.html?doc=' +
          encodeURIComponent(doc.id) +
          "&file=" +
          encodeURIComponent(name) +
          '">' +
          App.icon("message-square") +
          'Hỏi trợ lý<span class="visually-hidden"> về tệp ' +
          esc(name) +
          "</span></a>",
      );
    });
    App.wireFiles(function (names) {
      doc.files = (doc.files || []).concat(names);
      if (!App.store.save()) return;
      App.toast("Đã tải tệp lên.");
      render(doc);
    });
    var runAi = document.getElementById("run-ai");
    if (runAi) {
      runAi.addEventListener("click", function () {
        App.simulateExtraction(doc.id);
        if (!App.store.save()) return;
        window.location.href = "extraction.html?id=" + encodeURIComponent(doc.id);
      });
    }
    var editBtn = document.getElementById("edit-doc");
    if (editBtn) {
      editBtn.addEventListener("click", function () {
        TaskCommon.formDialog({
          title: "Sửa thông tin văn bản",
          body: TaskCommon.docFieldsHtml("ed", doc),
          onSubmit: function (dialog) {
            if (!TaskCommon.validate(dialog, TaskCommon.docChecks("ed", doc.id))) return false;
            Object.assign(doc, TaskCommon.readDoc("ed"));
            if (!App.store.save()) return false;
            App.toast("Đã lưu thông tin văn bản.");
            render(doc);
            return true;
          },
        });
      });
    }
  }

  App.page(init);
})();
