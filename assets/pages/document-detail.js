/* Page script of document-detail.html?id=: metadata, attached file, tasks split from it. */
(function () {
  "use strict";

  var esc = App.esc;

  var row = TaskCommon.dlRow;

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
    if (App.query("saved")) App.toast("Đã lưu văn bản. Thêm nhiệm vụ tách từ văn bản này.");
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

  /** Vẽ (lại) toàn bộ nội dung trang theo dữ liệu hiện tại của văn bản. */
  function render(doc) {
    var page = document.getElementById("page");
    var tasks = App.store.get().tasks.filter(function (t) {
      return t.documentId === doc.id;
    });
    var done = tasks.filter(TaskCommon.isDone).length;
    var ext = extractionOf(doc.id);
    var pendingExtraction = ext && ext.status !== "confirmed";
    var showAi = !tasks.length || pendingExtraction;
    var aiPrimary = !tasks.length;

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
      (showAi
        ? '<a class="btn' +
          (aiPrimary ? " btn-primary" : "") +
          '" href="extraction.html?id=' +
          encodeURIComponent(doc.id) +
          '">' +
          App.icon("sparkles") +
          (pendingExtraction ? "Tiếp tục rà soát bản trích xuất" : "Trích xuất bằng AI") +
          "</a>"
        : "") +
      '<button type="button" class="btn' +
      (aiPrimary ? "" : " btn-primary") +
      '" id="add-task">' +
      App.icon("plus") +
      "Thêm nhiệm vụ</button></div></div>" +
      '<section class="card" aria-labelledby="meta-title"><div class="card-header"><h2 class="section-title" id="meta-title">Thông tin văn bản</h2></div><dl class="dl">' +
      row("Số, ký hiệu", '<span class="tabular">' + esc(doc.number) + "</span>") +
      row("Loại văn bản", esc(App.label("docType", doc.type))) +
      row("Chiều văn bản", esc(App.label("direction", doc.direction))) +
      row("Ngày ban hành", '<span class="tabular">' + esc(App.fmtDate(doc.issueDate)) + "</span>") +
      row("Cơ quan ban hành", esc(doc.issuingBody)) +
      row("Người ký", esc(doc.signer)) +
      row("Trích yếu", esc(doc.summary)) +
      row(
        "Tệp đính kèm",
        doc.fileName
          ? '<button type="button" class="btn btn-sm" id="open-file">' +
              App.icon("paperclip") +
              '<span class="wrap-anywhere">' +
              esc(doc.fileName) +
              "</span></button>"
          : "",
      ) +
      (doc.createdBy
        ? row(
            "Người nhập",
            esc(doc.createdBy) +
              ' <span class="muted tabular">lúc ' +
              esc(App.fmtDateTime(doc.createdAt)) +
              "</span>",
          )
        : "") +
      "</dl></section>" +
      '<section class="card card-flush" aria-labelledby="tasks-title"><div class="card-header"><h2 class="section-title" id="tasks-title">Nhiệm vụ tách từ văn bản</h2>' +
      (tasks.length
        ? '<div class="doc-progress"><span class="tabular">Hoàn thành ' +
          done +
          "/" +
          tasks.length +
          '</span><span class="progress" aria-hidden="true"><span style="width:' +
          Math.round((done / tasks.length) * 100) +
          '%"></span></span></div>'
        : "") +
      '</div><div id="task-table"></div></section>';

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
          className: "num",
          render: function (t) {
            return t.deadline ? esc(App.fmtDate(t.deadline)) : '<span class="muted">Không</span>';
          },
        },
        {
          label: "Trạng thái",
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
          className: "num",
          render: function (t) {
            return TaskCommon.progressOf(t) + "%";
          },
        },
      ],
      empty: {
        icon: "list-checks",
        title: "Chưa có nhiệm vụ nào tách từ văn bản này",
        text: App.canEdit()
          ? "Thêm nhiệm vụ thủ công, hoặc để AI đọc văn bản và đề xuất bản nháp."
          : "Văn phòng chưa tách văn bản này thành nhiệm vụ.",
      },
    });

    var openFile = document.getElementById("open-file");
    if (openFile) {
      openFile.addEventListener("click", function () {
        App.toast(
          "Bản mẫu không lưu tệp thật. Bản chính thức sẽ mở tệp " + doc.fileName + ".",
          "info",
        );
      });
    }
    var addBtn = document.getElementById("add-task");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        TaskCommon.openTaskDialog({
          documentId: doc.id,
          onSaved: function () {
            render(doc);
          },
        });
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
