/* Page script of document-new.html: enter a document with its file (flow 3, step 1). */
(function () {
  "use strict";

  /** Dựng biểu mẫu nhập văn bản và xử lý hai cách lưu: nhập nhiệm vụ thủ công hoặc trích xuất AI. */
  function init() {
    var page = document.getElementById("page");
    page.innerHTML =
      '<div class="page-header"><p>Bước 1: nhập thông tin văn bản và đính kèm tệp. Bước 2: tách văn bản thành nhiệm vụ, thủ công hoặc nhờ AI đọc.</p>' +
      '<div class="actions"><a class="btn" href="documents.html">' +
      App.icon("arrow-left") +
      "Về sổ văn bản</a></div></div>" +
      '<form class="card stack" id="doc-form" novalidate>' +
      TaskCommon.docFieldsHtml("d", {}) +
      '<div class="field"><label for="d-file">Tệp văn bản</label><input type="file" id="d-file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png">' +
      '<p class="help">Word, PDF hoặc ảnh chụp, bản quét. Bản mẫu chỉ ghi lại tên tệp, không tải tệp lên.</p></div>' +
      '<p class="notice">' +
      App.icon("info") +
      "<span>Khi chọn trích xuất bằng AI, văn bản được gửi cho dịch vụ AI để đọc; đơn thư không bao giờ được gửi. Nhiệm vụ AI tìm được chỉ là bản nháp cho đến khi Văn phòng xác nhận.</span></p>" +
      '<div class="actions">' +
      '<button type="submit" class="btn btn-primary" value="ai">' +
      App.icon("sparkles") +
      "Lưu và trích xuất bằng AI</button>" +
      '<button type="submit" class="btn" value="manual">Lưu và nhập nhiệm vụ thủ công</button>' +
      '<a class="btn btn-ghost" href="documents.html">Hủy</a>' +
      "</div></form>";
    App.upgradeSelects(page);

    var form = document.getElementById("doc-form");
    var fileInput = document.getElementById("d-file");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var mode = e.submitter && e.submitter.value === "manual" ? "manual" : "ai";
      var file = fileInput.files[0];
      var checks = TaskCommon.docChecks("d").concat([
        [
          fileInput,
          mode === "ai" && !file ? "Chọn tệp văn bản để AI đọc, hoặc chọn nhập thủ công." : "",
        ],
      ]);
      if (!TaskCommon.validate(form, checks)) return;
      var user = App.currentUser();
      var doc = TaskCommon.readDoc("d");
      doc.id = App.store.newId("d");
      doc.fileName = file ? file.name : null;
      doc.createdBy = user.fullName;
      doc.createdAt = App.nowStamp();
      App.store.get().documents.push(doc);
      if (!App.store.save()) return;
      window.location.href =
        mode === "ai"
          ? "extraction.html?id=" + encodeURIComponent(doc.id)
          : "document-detail.html?id=" + encodeURIComponent(doc.id) + "&saved=1";
    });
  }

  App.page(init);
})();
