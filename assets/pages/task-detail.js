/* Page script of task-detail.html?id=: progress, extensions, deliverable, recurrence (flows 4, 5). */
(function () {
  "use strict";

  var esc = App.esc;
  var row = TaskCommon.dlRow;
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

  /** Vẽ (lại) toàn bộ trang theo dữ liệu hiện tại của nhiệm vụ. */
  function render() {
    var status = App.getTaskStatus(task);
    var days = App.daysLeftText(task);
    var done = TaskCommon.isDone(task);
    var ext = TaskCommon.approvedExtensions(task);
    document.getElementById("page").innerHTML =
      '<div class="page-header"><div><h2 class="td-title">' +
      esc(task.content) +
      '</h2><div class="td-meta">' +
      App.statusBadge(status) +
      '<span class="tabular">' +
      (task.deadline ? "Hạn " + esc(App.fmtDate(task.deadline)) : "Không thời hạn") +
      "</span>" +
      (days ? '<span class="tabular">' + esc(days) + "</span>" : "") +
      (ext ? '<span class="tabular">Đã gia hạn ' + ext + " lần</span>" : "") +
      (task.recurrence
        ? "<span>" +
          App.icon("repeat") +
          " " +
          esc(App.label("recurrence", task.recurrence)) +
          "</span>"
        : "") +
      "</div></div>" +
      '<div class="actions"><a class="btn" href="tasks.html">' +
      App.icon("arrow-left") +
      "Danh sách nhiệm vụ</a>" +
      (done
        ? ""
        : '<button type="button" class="btn btn-primary" id="submit-btn" data-requires="edit">' +
          App.icon("file-check") +
          "Nộp sản phẩm</button>") +
      "</div></div>" +
      '<div class="td-layout"><div class="stack">' +
      infoCard() +
      (done ? deliverableCard() : "") +
      progressCard(done) +
      '</div><div class="stack">' +
      extensionCard(done) +
      recurrenceCard() +
      historyCard() +
      "</div></div>";
    wire();
  }

  /** Trả về HTML thẻ thông tin: nguồn giao, đơn vị, người phụ trách, ngày giao, người tạo. */
  function infoCard() {
    var doc = task.documentId ? App.store.find("documents", task.documentId) : null;
    var program = App.store.get().program;
    var item =
      task.programItemId && program
        ? (program.items || []).filter(function (p) {
            return p.id === task.programItemId;
          })[0]
        : null;
    var source = doc
      ? '<a href="document-detail.html?id=' +
        encodeURIComponent(doc.id) +
        '">' +
        esc(App.label("docType", doc.type)) +
        " số " +
        esc(doc.number) +
        '</a><div class="small muted">' +
        esc(doc.summary) +
        "</div>"
      : item
        ? '<a href="program.html">Chương trình công tác năm ' +
          esc(program.year) +
          '</a><div class="small muted">' +
          esc(item.content) +
          "</div>"
        : '<span class="muted">Nhiệm vụ độc lập, không gắn văn bản</span>';
    var prev = task.previousOccurrenceId
      ? App.store.find("tasks", task.previousOccurrenceId)
      : null;
    return (
      '<section class="card" aria-labelledby="info-title"><div class="card-header"><h2 class="section-title" id="info-title">Thông tin nhiệm vụ</h2></div><dl class="dl">' +
      row("Nguồn giao", source) +
      row("Đơn vị chủ trì", esc(App.unitName(task.leadUnitId))) +
      row("Đơn vị phối hợp", esc(App.unitNames(task.coordinatingUnitIds))) +
      row("Người phụ trách", esc(task.assignee)) +
      row("Ngày giao", '<span class="tabular">' + esc(App.fmtDate(task.assignedDate)) + "</span>") +
      row(
        "Hạn hoàn thành",
        task.deadline
          ? '<span class="tabular">' + esc(App.fmtDate(task.deadline)) + "</span>"
          : "Không thời hạn",
      ) +
      row(
        "Người tạo",
        esc(task.createdBy) +
          ' <span class="muted tabular">lúc ' +
          esc(App.fmtDateTime(task.createdAt)) +
          "</span>",
      ) +
      (task.sourceSentence
        ? row("Câu gốc trong văn bản", '<q class="td-quote">' + esc(task.sourceSentence) + "</q>")
        : "") +
      (prev ? row("Kỳ trước", taskLink(prev)) : "") +
      "</dl></section>"
    );
  }

  /** Trả về HTML thẻ tiến độ: phần trăm hiện tại và dòng thời gian các lần cập nhật. */
  function progressCard(done) {
    var list = (task.progress || []).slice().reverse();
    var pct = TaskCommon.progressOf(task);
    return (
      '<section class="card" aria-labelledby="progress-title"><div class="card-header"><h2 class="section-title" id="progress-title">Tiến độ <span class="tabular">' +
      pct +
      "%</span></h2>" +
      (done
        ? ""
        : '<button type="button" class="btn btn-sm" id="progress-btn" data-requires="edit">' +
          App.icon("pencil") +
          "Cập nhật tiến độ</button>") +
      "</div>" +
      '<div class="progress td-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      pct +
      '" aria-labelledby="progress-title"><span style="width:' +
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
                " nhập lúc " +
                esc(App.fmtDateTime(p.at)) +
                "</div></li>"
              );
            })
            .join("") +
          "</ol>"
        : '<p class="muted">Chưa có lần cập nhật tiến độ nào.</p>')
    );
  }

  /** Trả về HTML thẻ sản phẩm đã nộp, với nút mở lại cho người được sửa. */
  function deliverableCard() {
    var d = task.deliverable || {};
    var status = App.getTaskStatus(task);
    return (
      '<section class="card" aria-labelledby="deliv-title"><div class="card-header"><h2 class="section-title" id="deliv-title">Sản phẩm đã nộp</h2>' +
      '<button type="button" class="btn btn-sm" id="reopen-btn" data-requires="edit">' +
      App.icon("rotate-ccw") +
      'Mở lại nhiệm vụ</button></div><dl class="dl">' +
      row(
        "Kết quả",
        App.statusBadge(status) + (status === "doneLate" ? " " + esc(App.daysLeftText(task)) : ""),
      ) +
      row(
        "Ngày hoàn thành",
        '<span class="tabular">' + esc(App.fmtDate(task.completedAt)) + "</span>",
      ) +
      row("Loại sản phẩm", esc(d.kind ? App.label("deliverableKind", d.kind) : "")) +
      row(
        "Tệp",
        (d.fileNames || [])
          .map(function (n) {
            return '<div class="wrap-anywhere">' + App.icon("paperclip") + " " + esc(n) + "</div>";
          })
          .join(""),
      ) +
      row("Ghi chú", esc(d.note)) +
      row(
        "Người nộp",
        d.enteredBy
          ? esc(d.enteredBy) +
              ' <span class="muted tabular">lúc ' +
              esc(App.fmtDateTime(d.submittedAt)) +
              "</span>"
          : "",
      ) +
      "</dl></section>"
    );
  }

  /** Trả về HTML thẻ gia hạn: số lần đã duyệt, đề nghị đang chờ với nút duyệt, danh sách. */
  function extensionCard(done) {
    var list = (task.extensions || []).slice().reverse();
    var pending = pendingExtension();
    var canRequest = !done && task.deadline && !pending;
    return (
      '<section class="card" aria-labelledby="ext-title"><div class="card-header"><h2 class="section-title" id="ext-title">Gia hạn <span class="muted tabular">· đã duyệt ' +
      TaskCommon.approvedExtensions(task) +
      " lần</span></h2>" +
      (canRequest
        ? '<button type="button" class="btn btn-sm" id="ext-btn" data-requires="edit">' +
          App.icon("calendar-plus") +
          "Đề nghị gia hạn</button>"
        : "") +
      "</div>" +
      '<p class="help td-gap">Văn phòng Đảng ủy vừa nhập đề nghị gia hạn thay cho đơn vị, vừa duyệt. Mỗi lần duyệt ghi tên người duyệt và thời điểm, và được đếm vào số lần gia hạn.</p>' +
      (!task.deadline && !done
        ? '<p class="muted">Nhiệm vụ không thời hạn nên không cần gia hạn.</p>'
        : "") +
      (list.length
        ? '<ol class="timeline">' +
          list
            .map(function (x) {
              return (
                '<li><strong class="tabular">' +
                esc(App.fmtDate(x.previousDeadline)) +
                " → " +
                esc(App.fmtDate(x.newDeadline)) +
                '</strong> <span class="badge">' +
                esc(App.label("extensionStatus", x.status)) +
                "</span><div>" +
                esc(x.reason) +
                '</div><div class="timeline-meta">Đề nghị: ' +
                esc(x.requestedBy) +
                " lúc " +
                esc(App.fmtDateTime(x.requestedAt)) +
                (x.approvedBy
                  ? "<br>" +
                    (x.status === "rejected" ? "Không duyệt: " : "Duyệt: ") +
                    esc(x.approvedBy) +
                    " lúc " +
                    esc(App.fmtDateTime(x.approvedAt))
                  : "") +
                "</div>" +
                (x.status === "pending" && !done
                  ? '<div class="actions td-gap-top" data-requires="edit"><button type="button" class="btn btn-sm" data-ext="approve" data-id="' +
                    esc(x.id) +
                    '">' +
                    App.icon("check") +
                    "Duyệt</button>" +
                    '<button type="button" class="btn btn-sm" data-ext="reject" data-id="' +
                    esc(x.id) +
                    '">' +
                    App.icon("x") +
                    "Từ chối</button></div>"
                  : "") +
                "</li>"
              );
            })
            .join("") +
          "</ol>"
        : '<p class="muted">Chưa có đề nghị gia hạn nào.</p>') +
      "</section>"
    );
  }

  /** Trả về HTML thẻ lặp lại: chế độ hiện tại, ô đổi chế độ, kỳ tiếp theo dự kiến hoặc đã tạo. */
  function recurrenceCard() {
    var next = nextTask();
    var plan = App.nextOccurrence(task);
    var text = "";
    if (next) {
      text = "<p>Kỳ tiếp theo đã được tạo: " + taskLink(next) + ".</p>";
    } else if (plan) {
      text =
        '<p class="tabular">Kỳ tiếp theo: giao ngày ' +
        esc(App.fmtDate(plan.assignedDate)) +
        (plan.deadline ? ", hạn " + esc(App.fmtDate(plan.deadline)) : "") +
        ". Hệ thống tự tạo kỳ này vào ngày " +
        esc(App.fmtDate(plan.assignedDate)) +
        ", hoặc ngay khi nhiệm vụ này nộp sản phẩm.</p>";
    } else {
      text = '<p class="muted">Nhiệm vụ làm một lần, không lặp lại.</p>';
    }
    return (
      '<section class="card" aria-labelledby="rec-title"><div class="card-header"><h2 class="section-title" id="rec-title">Lặp lại</h2></div>' +
      (App.canEdit()
        ? '<div class="field td-gap"><label for="rec-select">Chế độ lặp lại</label><select class="select" id="rec-select">' +
          TaskCommon.recurrenceOptions(task.recurrence) +
          "</select></div>"
        : '<p class="td-gap">' +
          esc(task.recurrence ? App.label("recurrence", task.recurrence) : "Không lặp lại") +
          "</p>") +
      text +
      "</section>"
    );
  }

  /**
   * Trả về các sự kiện lịch sử của nhiệm vụ, mới nhất trước.
   *
   * Vì sao: ghép từ các bản ghi vốn đã có người và thời điểm (tạo, tiến độ, gia hạn, sản phẩm)
   * với trường `history` cho các thay đổi khác, nên không ghi trùng một sự kiện hai lần.
   */
  function events() {
    var list = [
      { at: task.createdAt, by: task.createdBy, text: task.createdVia || "Tạo nhiệm vụ" },
    ];
    (task.progress || []).forEach(function (p) {
      list.push({
        at: p.at,
        by: p.enteredBy,
        text: "Cập nhật tiến độ " + p.percent + "%" + (p.note ? ": " + p.note : ""),
      });
    });
    (task.extensions || []).forEach(function (x) {
      list.push({
        at: x.requestedAt,
        by: x.requestedBy,
        text: "Đề nghị gia hạn đến " + App.fmtDate(x.newDeadline),
      });
      if (x.approvedBy) {
        list.push({
          at: x.approvedAt,
          by: x.approvedBy,
          text:
            (x.status === "rejected" ? "Không duyệt gia hạn đến " : "Duyệt gia hạn đến ") +
            App.fmtDate(x.newDeadline),
        });
      }
    });
    if (task.deliverable) {
      list.push({
        at: task.deliverable.submittedAt,
        by: task.deliverable.enteredBy,
        text:
          "Nộp sản phẩm (" +
          App.label("deliverableKind", task.deliverable.kind) +
          "), ngày hoàn thành " +
          App.fmtDate(task.completedAt),
      });
    }
    (task.history || []).forEach(function (h) {
      list.push(h);
    });
    return list.sort(function (a, b) {
      return (a.at || "") < (b.at || "") ? 1 : (a.at || "") > (b.at || "") ? -1 : 0;
    });
  }

  /** Trả về HTML thẻ lịch sử thay đổi: ai làm gì, lúc nào. */
  function historyCard() {
    return (
      '<section class="card" aria-labelledby="hist-title"><div class="card-header"><h2 class="section-title" id="hist-title">Lịch sử thay đổi</h2></div><ol class="timeline">' +
      events()
        .map(function (e) {
          return (
            "<li>" +
            esc(e.text) +
            '<div class="timeline-meta">' +
            esc(e.by) +
            " · " +
            esc(App.fmtDateTime(e.at)) +
            "</div></li>"
          );
        })
        .join("") +
      "</ol></section>"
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
    document.querySelectorAll("[data-ext]").forEach(function (b) {
      b.addEventListener("click", function () {
        decideExtension(b.dataset.id, b.dataset.ext === "approve");
      });
    });
    var rec = document.getElementById("rec-select");
    if (rec) rec.addEventListener("change", changeRecurrence);
  }

  /** Mở hộp thoại cập nhật tiến độ (phần trăm và ghi chú). */
  function openProgress() {
    var current = TaskCommon.progressOf(task);
    TaskCommon.formDialog({
      title: "Cập nhật tiến độ",
      size: "sm",
      body:
        '<div class="stack"><div class="field"><label for="pg-percent">Phần trăm hoàn thành <span class="req" aria-hidden="true">*</span></label>' +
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
      submitLabel: "Gửi đề nghị",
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
        : "Đã từ chối đề nghị gia hạn.",
    );
  }

  /** Mở hộp thoại nộp sản phẩm: loại, tệp, ghi chú, ngày hoàn thành (mặc định ngày demo). */
  function openSubmit() {
    TaskCommon.formDialog({
      title: "Nộp sản phẩm",
      submitLabel: "Nộp và hoàn thành",
      body:
        '<div class="stack"><p class="help">' +
        (task.deadline
          ? 'Hạn: <span class="tabular">' +
            esc(App.fmtDate(task.deadline)) +
            "</span>. Ngày hoàn thành sau hạn được tính là hoàn thành trễ hạn."
          : "Nhiệm vụ không thời hạn: nộp sản phẩm là hoàn thành.") +
        "</p>" +
        '<div class="form-grid"><div class="field"><label for="dv-kind">Loại sản phẩm <span class="req" aria-hidden="true">*</span></label><select class="select" id="dv-kind">' +
        Object.keys(App.LABELS.deliverableKind)
          .map(function (k) {
            return (
              '<option value="' + k + '">' + esc(App.label("deliverableKind", k)) + "</option>"
            );
          })
          .join("") +
        "</select></div>" +
        '<div class="field"><label for="dv-date">Ngày hoàn thành <span class="req" aria-hidden="true">*</span></label><input type="date" id="dv-date" max="' +
        App.TODAY +
        '" value="' +
        App.TODAY +
        '"></div>' +
        '<div class="field span-2"><label for="dv-files">Tệp sản phẩm <span class="req" aria-hidden="true">*</span></label><input type="file" id="dv-files" multiple>' +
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
          [files, files.files.length ? "" : "Chọn ít nhất một tệp sản phẩm."],
        ]);
        if (!ok) return false;
        task.completedAt = date.value;
        task.deliverable = {
          kind: document.getElementById("dv-kind").value,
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

  /** Lưu chế độ lặp lại mới và ghi vào lịch sử. */
  function changeRecurrence(e) {
    var value = e.target.value || null;
    if (value === (task.recurrence || null)) return;
    var name = function (v) {
      return v ? App.label("recurrence", v) : "Không lặp lại";
    };
    TaskCommon.addHistory(task, "Đổi lặp lại: " + name(task.recurrence) + " → " + name(value));
    task.recurrence = value;
    commit("Đã lưu chế độ lặp lại.");
  }

  App.page(init);
})();
