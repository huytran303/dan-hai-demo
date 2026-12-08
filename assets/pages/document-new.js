/* Page script of document-new.html: enter a document's register fields, as in the app. */
(function () {
  "use strict";

  /**
   * Dựng biểu mẫu nhập văn bản như ứng dụng: các ô thông tin và nút "Lưu". Lưu xong mở trang chi
   * tiết văn bản, nơi đính kèm tệp, trích xuất bằng AI và thêm nhiệm vụ.
   */
  function init() {
    var page = document.getElementById("page");
    page.innerHTML =
      '<div class="page-header"><div class="actions"><a class="btn" href="documents.html">' +
      App.icon("arrow-left") +
      "Về sổ văn bản</a></div></div>" +
      '<form class="card stack" id="doc-form" novalidate>' +
      TaskCommon.docFieldsHtml("d", { direction: "incoming", type: "plan", issueDate: App.TODAY }) +
      '<div class="actions"><button type="submit" class="btn btn-primary">Lưu</button></div></form>';
    App.upgradeSelects(page);

    var form = document.getElementById("doc-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!TaskCommon.validate(form, TaskCommon.docChecks("d"))) return;
      var user = App.currentUser();
      var doc = TaskCommon.readDoc("d");
      doc.id = App.store.newId("d");
      doc.fileName = null;
      doc.createdBy = user.fullName;
      doc.createdAt = App.nowStamp();
      App.store.get().documents.push(doc);
      if (!App.store.save()) return;
      window.location.href = "document-detail.html?id=" + encodeURIComponent(doc.id) + "&saved=1";
    });
  }

  App.page(init);
})();
