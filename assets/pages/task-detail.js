/* Page script of task-detail.html?id=: progress, extensions, deliverable, recurrence (flows 4, 5). */
(function () {
  "use strict";

  var esc = App.esc;
  var task = null;

  /** Dựng trang chi tiết nhiệm vụ; mã không có → trạng thái "không tìm thấy". */
  function init() {
    task = App.store.find("tasks", App.query("id"));
    if (!task) {
      App.notFound({
        title: "Không tìm thấy nhiệm vụ",
        text: "Nhiệm vụ cần mở không tồn tại hoặc đường dẫn bị thiếu mã.",
        href: "tasks.html",
        linkLabel: "Về danh sách nhiệm vụ",
      });
      return;
    }
    render();
  }

  /** Trả về người dùng hiện tại (họ tên) để ghi vào mọi thay đổi. */
  function me() {
    return App.currentUser().fullName;
  }

  /** Trả về đề nghị gia hạn đang chờ duyệt, hoặc `null`. */
  function pendingExtension() {
    return (
      (task.extensions || []).filter(function (x) {
        return x.status === "pending";
      })[0] || null
    );
  }

  /** Trả về kỳ tiếp theo đã tạo của nhiệm vụ định kỳ này, hoặc `null`. */
  function nextTask() {
    return (
      App.store.get().tasks.filter(function (t) {
        return t.previousOccurrenceId === task.id;
      })[0] || null
    );
  }

  /** Trả về HTML liên kết tới một nhiệm vụ khác, kèm hạn. */
  function taskLink(t) {
    return (
      '<a href="task-detail.html?id=' +
      encodeURIComponent(t.id) +
      '">' +
      esc(t.content) +
      "</a>" +
      (t.deadline
        ? ' <span class="muted tabular">(hạn ' + esc(App.fmtDate(t.deadline)) + ")</span>"
        : "")
    );
  }

  /** Lưu dữ liệu, báo kết quả và vẽ lại trang. */
  function commit(message) {
    if (!App.store.save()) return false;
    if (message) App.toast(message);
    render();
    return true;
  }

  /** Vẽ (lại) toàn bộ trang theo dữ liệu hiện tại của nhiệm vụ, theo bố cục của ứng dụng. */
  function render() {
    var status = App.getTaskStatus(task);
    var days = App.daysLeftText(task);
    var done = TaskCommon.isDone(task);
    var canExtend = !done && task.deadline && !pendingExtension();
    document.getElementById("page").innerHTML =
      '<div class="page-header"><div><h2 class="td-title">' +
      esc(task.content) +
      '</h2><div class="td-meta">' +
      App.statusBadge(status) +
      (task.deadline
        ? '<span class="tabular">Hạn ' + esc(App.fmtDate(task.deadline)) + "</span>"
        : "") +
      (days && status !== "doneLate" ? '<span class="tabular">' + esc(days) + "</span>" : "") +
      (task.recurrence
        ? '<span class="td-rec">' +
          App.icon("repeat") +
          esc(App.label("recurrence", task.recurrence)) +
          "</span>"
        : "") +
      "</div></div>" +
      '<div class="actions"><a class="btn" href="tasks.html">' +
      App.icon("arrow-left") +
      "Danh sách nhiệm vụ</a>" +
      (done
        ? '<button type="button" class="btn" id="reopen-btn" data-requires="edit">' +
          App.icon("rotate-ccw") +
          "Mở lại nhiệm vụ</button>"
        : '<button type="button" class="btn" id="progress-btn" data-requires="edit">' +
          App.icon("pencil") +
          "Cập nhật tiến độ</button>" +
          (canExtend
            ? '<button type="button" class="btn" id="ext-btn" data-requires="edit">' +
              App.icon("calendar-plus") +
              "Đề nghị gia hạn</button>"
            : "") +
          '<button type="button" class="btn btn-primary" id="submit-btn" data-requires="edit">' +
          App.icon("file-check") +
          "Nộp sản phẩm</button>") +
      "</div></div>" +
      '<div class="td-layout"><div class="stack">' +
      infoCard() +
      progressCard() +
      '</div><div class="stack">' +
      extensionCard(done) +
      recurrenceCard() +
      App.filesCard(
        ((task.deliverable && task.deliverable.fileNames) || []).concat(task.files || []),
      ) +
      "</div></div>";
    wire();
  }

  /** Trả về HTML một dòng giá trị; rỗng → gạch ngang như ứng dụng. */
  function row(label, html) {
    return (
      "<dt>" +
      esc(label) +
      "</dt><dd>" +
      (html === "" || html === null || html === undefined ? "—" : html) +
      "</dd>"
    );
  }

  /**
   * Trả về HTML thẻ "Thông tin nhiệm vụ" với nút "Sửa": nguồn giao, đơn vị, người phụ trách, ngày
   * giao, hạn, định kỳ, số lần gia hạn, tiến độ, người nhập, ngày hoàn thành, ghi chú.
   */
  function infoCard() {
    var doc = task.documentId ? App.store.find("documents", task.documentId) : null;
    var source = doc
      ? '<a href="document-detail.html?id=' +
        encodeURIComponent(doc.id) +
        '">' +
        esc(App.label("docType", doc.type)) +
        " " +
        esc(doc.number) +
        "</a>"
      : "";
    var d = task.deliverable || {};
    var pct = (task.progress || []).length ? TaskCommon.progressOf(task) : "";
    return (
      '<section class="card" aria-labelledby="info-title"><div class="card-header"><h2 class="section-title" id="info-title">Thông tin nhiệm vụ</h2>' +
      '<button type="button" class="btn btn-sm" id="edit-btn" data-requires="edit">' +
      App.icon("pencil") +
      'Sửa</button></div><dl class="dl">' +
      row("Nguồn giao", source) +
      row("Đơn vị chủ trì", esc(App.unitName(task.leadUnitId))) +
      row("Đơn vị phối hợp", esc(App.unitNames(task.coordinatingUnitIds))) +
      row("Người phụ trách", esc(task.assignee)) +
      row("Ngày giao", '<span class="tabular">' + esc(App.fmtDate(task.assignedDate)) + "</span>") +
      row(
        "Hạn hoàn thành",
        task.deadline ? '<span class="tabular">' + esc(App.fmtDate(task.deadline)) + "</span>" : "",
      ) +
      row(
        "Định kỳ",
        esc(task.recurrence ? App.label("recurrence", task.recurrence) : "Không định kỳ"),
      ) +
      row("Số lần gia hạn", String(TaskCommon.approvedExtensions(task))) +
      row("Tiến độ (%)", pct === "" ? "" : String(pct)) +
      row(
        "Người nhập",
        esc(task.createdBy) +
          ' <span class="tabular">lúc ' +
          esc(App.fmtDateTime(task.createdAt)) +
          "</span>",
      ) +
      row(
        "Ngày hoàn thành",
        task.completedAt ? '<span class="tabular">' + esc(App.fmtDate(task.completedAt)) + "</span>" : "",
      ) +
      row("Người ghi nhận hoàn thành", esc(d.enteredBy || "")) +
      row("Ghi chú", esc(d.note || "")) +
      "</dl></section>"
    );
  }

  /** Trả về HTML thẻ "Lịch sử tiến độ": thanh phần trăm và các lần cập nhật, mới nhất trước. */
  function progressCard() {
    var list = (task.progress || []).slice().reverse();
    var pct = TaskCommon.progressOf(task);
    return (
      '<section class="card" aria-labelledby="progress-title"><div class="card-header"><h2 class="section-title" id="progress-title">Lịch sử tiến độ</h2></div>' +
      '<div class="progress td-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      pct +
      '" aria-label="Tiến độ (%)"><span style="width:' +
      pct +
      '%"></span></div>' +
      (list.length
        ? '<ol class="timeline">' +
          list
            .map(function (p) {
              return (
                '<li><strong class="tabular">' +
                esc(p.percent) +
                "%</strong>" +
                (p.note ? " · " + esc(p.note) : "") +
                '<div class="timeline-meta">' +
                esc(p.enteredBy) +
                " lúc " +
                esc(App.fmtDateTime(p.at)) +
                "</div></li>"
              );
            })
            .join("") +
          "</ol>"
        : '<p class="muted">Chưa có dữ liệu</p>') +
      "</section>"
    );
  }

  /** Trả về HTML thẻ "Lịch sử gia hạn (n)": mỗi đề nghị, người đề nghị, người quyết định, nút duyệt. */
  function extensionCard(done) {
    var list = task.extensions || [];
    return (
      '<section class="card" aria-labelledby="ext-title"><div class="card-header"><h2 class="section-title" id="ext-title">Lịch sử gia hạn <span class="muted tabular" style="font-weight:400">(' +
      list.length +
      ")</span></h2></div>" +
      (list.length
        ? '<ul class="td-ext">' +
          list
            .map(function (x) {
              return (
                '<li><strong class="tabular">' +
                esc(App.fmtDate(x.previousDeadline)) +
                " → " +
                esc(App.fmtDate(x.newDeadline)) +
                " · " +
                esc(App.label("extensionStatus", x.status)) +
                "</strong><p>" +
                esc(x.reason) +
                '</p><small class="muted tabular">' +
                esc(x.requestedBy) +
                " lúc " +
                esc(App.fmtDateTime(x.requestedAt)) +
                "</small>" +
                (x.approvedBy
                  ? '<small class="muted tabular">' +
                    esc(x.approvedBy) +
                    " quyết định lúc " +
                    esc(App.fmtDateTime(x.approvedAt)) +
                    "</small>"
                  : "") +
                (x.status === "pending"
                  ? '<div class="actions" data-requires="edit">' +
                    (done
                      ? ""
                      : '<button type="button" class="btn btn-sm btn-primary" data-ext="approve" data-id="' +
                        esc(x.id) +
                        '">Duyệt</button>') +
                    '<button type="button" class="btn btn-sm" data-ext="reject" data-id="' +
                    esc(x.id) +
                    '">Không duyệt</button></div>'
                  : "") +
                "</li>"
              );
            })
            .join("") +
          "</ul>"
        : '<p class="muted">Chưa có dữ liệu</p>') +
      "</section>"
    );
  }

  /** Trả về HTML thẻ "Lặp lại": kỳ tiếp theo dự kiến hoặc đã tạo, nút dừng lặp lại. */
  function recurrenceCard() {
    var next = nextTask();
    var plan = App.nextOccurrence(task);
    var text;
    if (next) {
      text = "<p>Kỳ tiếp theo đã được tạo: " + taskLink(next) + ".</p>";
    } else if (plan) {
      text =
        '<p class="tabular">Kỳ tiếp theo: giao ngày ' +
        esc(App.fmtDate(plan.assignedDate)) +
        (plan.deadline ? ", hạn " + esc(App.fmtDate(plan.deadline)) : ", không thời hạn") +
        ". Hệ thống tự tạo kỳ này vào ngày " +
        esc(App.fmtDate(plan.assignedDate)) +
        ".</p>";
    } else {
      text = "<p>Nhiệm vụ làm một lần, không lặp lại.</p>";
    }
    var prev = task.previousOccurrenceId ? App.store.find("tasks", task.previousOccurrenceId) : null;
    return (
      '<section class="card" aria-labelledby="rec-title"><div class="card-header"><h2 class="section-title" id="rec-title">Lặp lại</h2>' +
      (task.recurrence
        ? '<button type="button" class="btn btn-sm btn-danger" id="rec-stop" data-requires="edit">Dừng lặp lại</button>'
        : "") +
      "</div>" +
      (prev ? "<p>Kỳ trước: " + taskLink(prev) + "</p>" : "") +
      text +
      "</section>"
    );
  }



  /** Gắn sự kiện cho các nút và ô vừa vẽ. */
  function wire() {
    var on = function (id, fn) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("click", fn);
    };
    on("progress-btn", openProgress);
    on("ext-btn", openExtension);
    on("submit-btn", openSubmit);
    on("reopen-btn", reopen);
    on("edit-btn", openEdit);
    on("rec-stop", stopRecurrence);
    App.wireFiles(function (names) {
      task.files = (task.files || []).concat(names);
      commit("Đã tải tệp lên.");
    });
    document.querySelectorAll("[data-ext]").forEach(function (b) {
      b.addEventListener("click", function () {
        decideExtension(b.dataset.id, b.dataset.ext === "approve");
      });
    });
  }

  /** Mở hộp thoại cập nhật tiến độ (phần trăm và ghi chú). */
  function openProgress() {
    var current = TaskCommon.progressOf(task);
    TaskCommon.formDialog({
      title: "Cập nhật tiến độ",
      size: "sm",
      body:
        '<div class="stack"><div class="field"><label for="pg-percent">Tiến độ (%) <span class="req" aria-hidden="true">*</span></label>' +
        '<input type="number" id="pg-percent" min="0" max="100" step="5" inputmode="numeric" value="' +
        current +
        '"><p class="help">Đạt 100% chưa phải là hoàn thành: nhiệm vụ chỉ hoàn thành khi nộp sản phẩm.</p></div>' +
        '<div class="field"><label for="pg-note">Ghi chú</label><textarea id="pg-note" rows="3" placeholder="Đã làm được gì, còn vướng gì"></textarea></div></div>',
      onSubmit: function (dialog) {
        var input = document.getElementById("pg-percent");
        var raw = input.value.trim();
        var n = Number(raw);
        var ok = TaskCommon.validate(dialog, [
          [
            input,
            raw === "" || !Number.isInteger(n) || n < 0 || n > 100
              ? "Nhập một số nguyên từ 0 đến 100."
              : "",
          ],
        ]);
        if (!ok) return false;
        if (!task.progress) task.progress = [];
        task.progress.push({
          id: App.store.newId("pg"),
          at: App.nowStamp(),
          percent: n,
          note: document.getElementById("pg-note").value.trim(),
          enteredBy: me(),
        });
        return commit("Đã cập nhật tiến độ " + n + "%.");
      },
    });
  }

  /** Mở hộp thoại đề nghị gia hạn (hạn mới, lý do); tạo đề nghị ở trạng thái chờ duyệt. */
  function openExtension() {
    TaskCommon.formDialog({
      title: "Đề nghị gia hạn",
      size: "sm",
      submitLabel: "Lưu",
      body:
        '<div class="stack"><p class="help">Hạn hiện tại: <span class="tabular">' +
        esc(App.fmtDate(task.deadline)) +
        "</span>. Đề nghị được ghi ở trạng thái chờ duyệt; Văn phòng duyệt ngay trên trang này.</p>" +
        '<div class="field"><label for="ex-date">Hạn mới <span class="req" aria-hidden="true">*</span></label><input type="date" id="ex-date" min="' +
        esc(App.addDays(task.deadline, 1)) +
        '"></div>' +
        '<div class="field"><label for="ex-reason">Lý do <span class="req" aria-hidden="true">*</span></label><textarea id="ex-reason" rows="3"></textarea></div></div>',
      onSubmit: function (dialog) {
        var date = document.getElementById("ex-date");
        var reason = document.getElementById("ex-reason");
        var ok = TaskCommon.validate(dialog, [
          [
            date,
            !date.value
              ? "Chọn hạn mới."
              : date.value <= task.deadline
                ? "Hạn mới phải sau hạn hiện tại (" + App.fmtDate(task.deadline) + ")."
                : "",
          ],
          [reason, reason.value.trim() ? "" : "Nhập lý do gia hạn."],
        ]);
        if (!ok) return false;
        if (!task.extensions) task.extensions = [];
        task.extensions.push({
          id: App.store.newId("ex"),
          requestedAt: App.nowStamp(),
          requestedBy: me(),
          status: "pending",
          approvedAt: null,
          approvedBy: null,
          previousDeadline: task.deadline,
          newDeadline: date.value,
          reason: reason.value.trim(),
        });
        return commit("Đã ghi đề nghị gia hạn, đang chờ duyệt.");
      },
    });
  }

  /**
   * Duyệt hoặc từ chối một đề nghị gia hạn; duyệt thì đổi hạn của nhiệm vụ sang hạn mới.
   *
   * Vì sao: hạn cũ được chốt lại lúc duyệt (không phải lúc đề nghị) để lịch sử đúng cả khi hạn
   * đã đổi giữa hai thời điểm.
   */
  function decideExtension(id, approve) {
    var x = (task.extensions || []).filter(function (e) {
      return e.id === id;
    })[0];
    if (!x || x.status !== "pending") return;
    x.status = approve ? "approved" : "rejected";
    x.approvedBy = me();
    x.approvedAt = App.nowStamp();
    if (approve) {
      x.previousDeadline = task.deadline;
      task.deadline = x.newDeadline;
    }
    commit(
      approve
        ? "Đã duyệt gia hạn. Hạn mới " + App.fmtDate(x.newDeadline) + "."
        : "Đã ghi không duyệt đề nghị gia hạn.",
    );
  }

  /** Mở hộp thoại nộp sản phẩm: loại, tệp, ghi chú, ngày hoàn thành (mặc định ngày demo). */
  function openSubmit() {
    TaskCommon.formDialog({
      title: "Nộp sản phẩm",
      submitLabel: "Lưu",
      body:
        '<div class="stack"><p class="help">' +
        (task.deadline
          ? 'Hạn: <span class="tabular">' +
            esc(App.fmtDate(task.deadline)) +
            "</span>. Ngày hoàn thành sau hạn được tính là hoàn thành trễ hạn."
          : "Nhiệm vụ không thời hạn: nộp sản phẩm là hoàn thành.") +
        "</p>" +
        '<div class="form-grid">' +
        '<div class="field"><label for="dv-date">Ngày hoàn thành <span class="req" aria-hidden="true">*</span></label><input type="date" id="dv-date" max="' +
        App.TODAY +
        '" value="' +
        App.TODAY +
        '"></div>' +
        '<div class="field span-2"><label for="dv-files">Tệp đính kèm <span class="req" aria-hidden="true">*</span></label><input type="file" id="dv-files" multiple>' +
        '<p class="help">Báo cáo, văn bản đã ban hành, hoặc nhiều ảnh. Bản mẫu chỉ ghi lại tên tệp.</p></div>' +
        '<div class="field span-2"><label for="dv-note">Ghi chú</label><textarea id="dv-note" rows="3"></textarea></div></div>' +
        (task.recurrence
          ? '<p class="notice">' +
            App.icon("repeat") +
            "<span>Nhiệm vụ lặp " +
            esc(App.label("recurrence", task.recurrence).toLowerCase()) +
            ": nộp xong, hệ thống tạo kỳ tiếp theo.</span></p>"
          : "") +
        "</div>",
      onSubmit: function (dialog) {
        var files = document.getElementById("dv-files");
        var date = document.getElementById("dv-date");
        var ok = TaskCommon.validate(dialog, [
          [
            date,
            !date.value
              ? "Chọn ngày hoàn thành."
              : date.value > App.TODAY
                ? "Ngày hoàn thành không được sau hôm nay."
                : "",
          ],
          [files, files.files.length ? "" : "Vui lòng đính kèm ít nhất một tệp sản phẩm."],
        ]);
        if (!ok) return false;
        task.completedAt = date.value;
        task.deliverable = {
          kind: "report",
          fileNames: Array.prototype.map.call(files.files, function (f) {
            return f.name;
          }),
          note: document.getElementById("dv-note").value.trim(),
          submittedAt: App.nowStamp(),
          enteredBy: me(),
        };
        var next = task.recurrence && !nextTask() ? createNext() : null;
        var label = App.statusInfo(App.getTaskStatus(task)).label.toLowerCase();
        return commit(
          "Đã nộp sản phẩm: " +
            label +
            "." +
            (next ? " Đã tạo kỳ tiếp theo, hạn " + App.fmtDate(next.deadline) + "." : ""),
        );
      },
    });
  }

  /**
   * Tạo kỳ tiếp theo của nhiệm vụ định kỳ bằng hàm dùng chung và ghi vào lịch sử.
   *
   * Vì sao: hàm dùng chung sao chép cả nhiệm vụ, kể cả các trường riêng của trang này
   * (`history`, `createdVia`), nên phải đặt lại các trường đó cho kỳ mới.
   */
  function createNext() {
    var next = App.createNextOccurrence(task);
    if (!next) return null;
    next.history = [];
    next.createdVia = "Hệ thống tạo kỳ tiếp theo của việc định kỳ";
    TaskCommon.addHistory(
      task,
      "Tạo kỳ tiếp theo" + (next.deadline ? ", hạn " + App.fmtDate(next.deadline) : ""),
    );
    return next;
  }

  /** Mở lại nhiệm vụ đã hoàn thành sau khi xác nhận; sản phẩm đã nộp bị hủy và ghi vào lịch sử. */
  function reopen() {
    App.confirm({
      title: "Mở lại nhiệm vụ",
      message:
        "Sản phẩm đã nộp sẽ bị hủy và nhiệm vụ trở lại trạng thái chưa hoàn thành. Thao tác được ghi vào lịch sử.",
      confirmLabel: "Mở lại",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      var d = task.deliverable || {};
      TaskCommon.addHistory(
        task,
        "Mở lại nhiệm vụ; hủy sản phẩm đã nộp" +
          (d.fileNames && d.fileNames.length ? " (" + d.fileNames.join(", ") + ")" : "") +
          ", ngày hoàn thành cũ " +
          App.fmtDate(task.completedAt),
      );
      task.completedAt = null;
      task.deliverable = null;
      commit("Đã mở lại nhiệm vụ.");
    });
  }

  /** Dừng lặp lại sau khi xác nhận, như ứng dụng; các kỳ đã tạo giữ nguyên. */
  function stopRecurrence() {
    App.confirm({
      title: "Dừng lặp lại",
      message:
        "Sau khi dừng, hệ thống không tạo kỳ mới cho nhiệm vụ này nữa và không bật lại được. Các kỳ đã tạo vẫn giữ nguyên.",
      confirmLabel: "Dừng lặp lại",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      TaskCommon.addHistory(task, "Dừng lặp lại");
      task.recurrence = null;
      commit("Đã dừng lặp lại.");
    });
  }

  /** Mở hộp thoại "Sửa nhiệm vụ" với cùng bộ ô như trang "Thêm nhiệm vụ". */
  function openEdit() {
    TaskCommon.formDialog({
      title: "Sửa nhiệm vụ",
      body: TaskCommon.appFormHtml("et", task),
      onSubmit: function (dialog) {
        if (!TaskCommon.validate(dialog, TaskCommon.appFormChecks("et"))) return false;
        var v = TaskCommon.readAppForm("et");
        task.content = v.content;
        task.leadUnitId = v.leadUnitId;
        task.assignee = v.assignee;
        task.coordinatingUnitIds = v.coordinatingUnitIds.filter(function (id) {
          return id !== v.leadUnitId;
        });
        task.assignedDate = v.assignedDate;
        task.deadline = v.deadline;
        task.recurrence = v.recurrence;
        return commit("Đã lưu nhiệm vụ.");
      },
    });
  }

  App.page(init);
})();
