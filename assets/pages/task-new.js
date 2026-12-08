/* Page script of task-new.html: the "Thêm nhiệm vụ" form page, as in the app (/tasks/new). */
(function () {
  "use strict";

  var esc = App.esc;

  /**
   * Dựng trang thêm nhiệm vụ: nút quay lại, dòng nguồn giao (văn bản hoặc mục chương trình) và
   * biểu mẫu; lưu xong chuyển sang trang chi tiết nhiệm vụ vừa tạo.
   *
   * `?documentId=` gắn nhiệm vụ với văn bản; `?programItemId=` cùng `content`, `leadUnitId`,
   * `deadline`, `period` điền sẵn từ mục chương trình công tác năm.
   */
  function init() {
    var page = document.getElementById("page");
    var doc = App.query("documentId") ? App.store.find("documents", App.query("documentId")) : null;
    var programItemId = App.query("programItemId") || "";
    var prefill = programItemId
      ? {
          content: App.query("content") || "",
          leadUnitId: App.query("leadUnitId") || "",
          deadline: App.query("deadline") || "",
        }
      : {};
    var back = programItemId
      ? ["program.html", "Chương trình công tác năm"]
      : doc
        ? ["document-detail.html?id=" + encodeURIComponent(doc.id), "Về sổ văn bản"]
        : ["tasks.html", "Danh sách nhiệm vụ"];

    page.innerHTML =
      '<div class="page-header"><div class="actions"><a class="btn" href="' +
      back[0] +
      '">' +
      App.icon("arrow-left") +
      esc(back[1]) +
      "</a></div></div>" +
      '<form class="card" id="task-form" novalidate>' +
      (doc
        ? '<p class="task-source"><span class="small muted">Nguồn giao: </span>' +
          esc(App.label("docType", doc.type) + " " + doc.number) +
          "</p>"
        : "") +
      (programItemId
        ? '<p class="small muted task-source">Từ mục chương trình ' +
          esc(App.query("period") || "") +
          ". Kiểm tra lại nội dung và hạn trước khi lưu.</p>"
        : "") +
      TaskCommon.appFormHtml("tn", prefill) +
      '<div class="actions task-form-actions"><button type="submit" class="btn btn-primary">Lưu</button></div>' +
      "</form>";

    document.getElementById("task-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!TaskCommon.validate(e.target, TaskCommon.appFormChecks("tn"))) return;
      var v = TaskCommon.readAppForm("tn");
      v.documentId = doc ? doc.id : null;
      v.programItemId = programItemId || null;
      var task = TaskCommon.createTask(v);
      task.assignedDate = v.assignedDate;
      task.coordinatingUnitIds = v.coordinatingUnitIds.filter(function (id) {
        return id !== v.leadUnitId;
      });
      if (!App.store.save()) return;
      window.location.href = "task-detail.html?id=" + encodeURIComponent(task.id) + "&created=1";
    });
  }

  App.page(init);
})();
