/* Page script of petition-detail.html: one petition and its handling timeline (flow 7). */
(function () {
  "use strict";

  var esc = App.esc;
  var OUTSIDE = "__outside";
  var p = null; // the petition shown, a live object of the store

  /** Trả về trạng thái hiển thị của một đơn (đóng hồ sơ được coi như hoàn thành). */
  function statusOf(x) {
    return App.getTaskStatus({ deadline: x.deadline, completedAt: x.closedDate });
  }

  /** Trả về nơi đang xử lý đơn: cơ quan ngoài xã nếu đã chuyển ra ngoài, nếu không là đơn vị. */
  function handlerText(x) {
    return x.handlingBody || App.unitName(x.handlingUnitId) || "";
  }

  /** Trả về HTML liên kết tới trang chi tiết một đơn, hiển thị số vào sổ. */
  function petitionLink(x) {
    return (
      '<a class="tabular" href="petition-detail.html?id=' +
      encodeURIComponent(x.id) +
      '">Đơn số ' +
      esc(x.logNumber) +
      "</a>"
    );
  }

  /** Đếm số ngày làm việc sau `from` đến hết `to` (không tính `from`). */
  function workingDaysBetween(from, to) {
    var n = 0;
    for (var d = App.addDays(from, 1); d <= to; d = App.addDays(d, 1)) {
      if (App.isWorkingDay(d)) n += 1;
    }
    return n;
  }

  /** Trả về nhãn của một bước xử lý; bước "mở lại" chưa có trong nhãn dùng chung. */
  function actionLabel(action) {
    return action === "reopen" ? "Mở lại hồ sơ" : App.label("petitionAction", action);
  }

  /**
   * Trả về câu giải thích hạn của đơn theo số ngày làm việc đã lưu trên đơn.
   *
   * Vì sao: dùng số ngày lưu lúc tiếp nhận chứ không đọc lại bảng cấu hình, để hạn cũ không đổi
   * khi quản trị viên sửa bảng.
   *
   * Hạn đặt riêng → nêu hạn theo quy định và lý do đặt riêng.
   */
  function deadlineExplanation(x) {
    var base = App.addWorkingDays(x.receivedDate, Number(x.workingDays) || 0);
    var text =
      x.workingDays +
      " ngày làm việc kể từ " +
      App.fmtDate(x.receivedDate) +
      ", trừ thứ Bảy, Chủ nhật và ngày nghỉ lễ. Hạn tính theo cấu hình: " +
      App.fmtDate(x.computedDeadline || base) +
      ".";
    if (x.deadlineOverride)
      text += " Hạn được đặt riêng cho đơn này: " + x.deadlineOverride.reason + ".";
    var ext = x.extensions || [];
    if (ext.length) {
      text +=
        " Hạn ban đầu " +
        App.fmtDate(ext[0].previousDeadline) +
        ", đã gia hạn " +
        ext.length +
        " lần.";
    }
    return text;
  }

  /* ---------------------------------------------------------------- */
  /* Render                                                           */
  /* ---------------------------------------------------------------- */

  /** Trả về HTML phần đầu như ứng dụng: số đơn, loại, tình trạng, hạn và các nút xử lý. */
  function headerHtml() {
    var st = statusOf(p);
    var btn = function (act, ic, label, primary) {
      return (
        '<button type="button" class="btn' +
        (primary ? " btn-primary" : "") +
        '" data-requires="edit" data-act="' +
        act +
        '">' +
        App.icon(ic) +
        label +
        "</button>"
      );
    };
    var actions =
      '<a class="btn" href="petitions.html">' +
      App.icon("arrow-left") +
      "Sổ đơn thư</a>" +
      btn("edit", "pencil", "Sửa thông tin") +
      (p.closedDate
        ? btn("reopen", "rotate-ccw", "Mở lại hồ sơ")
        : btn("forward", "forward", "Chuyển xử lý") +
          btn("extend", "clock", "Gia hạn") +
          btn("duplicate", "copy", "Đánh dấu trùng") +
          btn("close", "check", "Ghi kết quả và đóng", true));
    return (
      '<div class="page-header"><div>' +
      '<h2 class="tabular">Đơn số ' +
      esc(p.logNumber) +
      "</h2>" +
      '<div class="detail-badges"><span class="badge type-chip">' +
      esc(App.label("petitionType", p.type)) +
      "</span>" +
      (st === "forwarded"
        ? App.statusBadge("noDeadline", "Đã chuyển ngoài xã")
        : App.petitionBadge(st)) +
      "</div>" +
      '<p class="tabular detail-deadline">Hạn giải quyết: <strong>' +
      esc(App.fmtDate(p.deadline)) +
      "</strong>" +
      (p.closedDate ? " · Đã đóng hồ sơ ngày " + esc(App.fmtDate(p.closedDate)) : "") +
      "</p></div>" +
      '<div class="actions">' +
      actions +
      "</div></div>"
    );
  }

  /** Trả về HTML danh sách định nghĩa: thông tin đơn, hạn, chuyển xử lý, gia hạn, đơn trùng. */
  function detailsHtml() {
    var all = App.store.get().petitions;
    var dup = p.duplicateOfId ? App.store.find("petitions", p.duplicateOfId) : null;
    var dupOfThis = all.filter(function (x) {
      return x.duplicateOfId === p.id;
    });
    var isDen = p.type === "denunciation";
    var rows = [
      ["Số vào sổ", '<span class="tabular">' + esc(p.logNumber) + "</span>"],
      ["Loại đơn", esc(App.label("petitionType", p.type))],
      ["Ngày tiếp nhận", '<span class="tabular">' + esc(App.fmtDate(p.receivedDate)) + "</span>"],
      ["Nội dung tóm tắt", esc(p.summary)],
      [
        "Người gửi",
        isDen
          ? '<span class="muted">Không lưu. Đơn tố cáo chỉ lưu số vào sổ để đối chiếu sổ giấy.</span>'
          : esc(p.senderName || p.senderLabel || "") || '<span class="muted">Không ghi</span>',
      ],
    ];
    if (!isDen && p.senderAddress) rows.push(["Địa chỉ người gửi", esc(p.senderAddress)]);
    rows.push(["Đơn vị xử lý", esc(handlerText(p)) || '<span class="muted">Chưa giao</span>']);
    rows.push([
      "Hạn giải quyết",
      '<span class="tabular"><strong>' +
        esc(App.fmtDate(p.deadline)) +
        '</strong></span><div class="muted small">' +
        esc(deadlineExplanation(p)) +
        "</div>",
    ]);
    var fw = p.forwards || [];
    rows.push([
      "Chuyển xử lý",
      fw.length
        ? '<ul class="plain-list">' +
          fw
            .map(function (f) {
              return (
                '<li><span class="tabular">' +
                esc(App.fmtDate(f.date)) +
                "</span>: " +
                esc(f.toBody || App.unitName(f.toUnitId)) +
                (f.note ? '<div class="muted small">' + esc(f.note) + "</div>" : "") +
                "</li>"
              );
            })
            .join("") +
          "</ul>"
        : '<span class="muted">Chưa chuyển</span>',
    ]);
    var ex = p.extensions || [];
    rows.push([
      "Gia hạn",
      ex.length
        ? '<strong class="tabular">' +
          ex.length +
          ' lần</strong><ul class="plain-list">' +
          ex
            .map(function (x) {
              return (
                '<li><span class="tabular">' +
                esc(App.fmtDate(x.previousDeadline)) +
                " → " +
                esc(App.fmtDate(x.newDeadline)) +
                '</span><div class="muted small">' +
                esc(x.reason) +
                " (" +
                esc(x.by) +
                ", " +
                esc(App.fmtDateTime(x.at || x.date)) +
                ")</div></li>"
              );
            })
            .join("") +
          "</ul>"
        : '<span class="muted">Chưa gia hạn</span>',
    ]);
    if (dup)
      rows.push([
        "Trùng với",
        petitionLink(dup) + '<div class="small">' + esc(dup.summary) + "</div>",
      ]);
    if (dupOfThis.length) {
      rows.push([
        "Đơn trùng với đơn này",
        '<ul class="plain-list">' +
          dupOfThis
            .map(function (x) {
              return (
                "<li>" + petitionLink(x) + '<div class="small">' + esc(x.summary) + "</div></li>"
              );
            })
            .join("") +
          "</ul>",
      ]);
    }
    if (p.closedDate || p.result) {
      rows.push(["Kết quả", esc(p.result) || '<span class="muted">Chưa ghi</span>']);
    }
    return (
      '<section class="card" aria-labelledby="info-title"><h2 class="section-title card-header" id="info-title">Thông tin đơn</h2><dl class="dl">' +
      rows
        .map(function (r) {
          return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>";
        })
        .join("") +
      "</dl></section>"
    );
  }

  /** Trả về HTML dòng thời gian xử lý (mới trước, như ứng dụng) với người và thời điểm. */
  function timelineHtml() {
    var list = (p.history || []).slice().sort(function (a, b) {
      return a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
    });
    return (
      '<section class="card" aria-labelledby="tl-title"><h2 class="section-title card-header" id="tl-title">Quá trình xử lý</h2>' +
      (list.length
        ? '<ol class="timeline">' +
          list
            .map(function (h) {
              return (
                "<li><strong>" +
                esc(actionLabel(h.action)) +
                "</strong>" +
                (h.note ? '<div class="wrap-anywhere">' + esc(h.note) + "</div>" : "") +
                '<div class="timeline-meta">' +
                esc(h.by) +
                ' lúc <time datetime="' +
                esc(h.at) +
                '">' +
                esc(App.fmtDateTime(h.at)) +
                "</time></div></li>"
              );
            })
            .join("") +
          "</ol>"
        : App.emptyState({ icon: "history", title: "Chưa có bước xử lý nào" })) +
      "</section>"
    );
  }

  /** Vẽ lại toàn bộ trang chi tiết từ dữ liệu hiện tại. */
  function render() {
    document.getElementById("page").innerHTML =
      headerHtml() +
      '<div class="detail-grid">' +
      detailsHtml() +
      '<div class="stack">' +
      timelineHtml() +
      App.filesCard(
        p.files || [],
        "Mỗi tệp tối đa 20 MB. Tệp của đơn thư không xóa được sau khi tải lên.",
      ) +
      "</div></div>";
    App.wireFiles(function (names) {
      p.files = (p.files || []).concat(names);
      if (!App.store.save()) return;
      App.toast("Đã tải tệp lên.");
      render();
    });
  }

  /* ---------------------------------------------------------------- */
  /* Forms                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * Hiện lỗi ngay dưới một ô nhập và đánh dấu ô đó không hợp lệ.
   *
   * Ô chọn đã nâng cấp → lỗi đặt sau khung `.cs` và viền đỏ trên nút kích hoạt.
   */
  function setError(control, message) {
    var anchor = control._cs ? control._cs.wrap : control;
    var err = document.createElement("p");
    err.className = "error";
    err.id = control.id + "-error";
    err.setAttribute("role", "alert");
    err.textContent = message;
    anchor.insertAdjacentElement("afterend", err);
    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", err.id);
    if (control._cs) control._cs.trigger.setAttribute("aria-invalid", "true");
  }

  /** Xóa mọi lỗi đang hiện trong một biểu mẫu. */
  function clearErrors(form) {
    form.querySelectorAll(".error").forEach(function (e) {
      e.remove();
    });
    form.querySelectorAll('[aria-invalid="true"]').forEach(function (el) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    });
  }

  /**
   * Kiểm tra ô bắt buộc (đang hiện) còn trống cùng các lỗi nghiệp vụ; hiện lỗi cạnh từng ô và
   * đưa tiêu điểm tới ô đầu tiên.
   *
   * @param extra - Danh sách `[control, message]`; phần tử `null` được bỏ qua.
   * @returns `true` khi không có lỗi.
   */
  function validate(form, extra) {
    clearErrors(form);
    var errors = [];
    (extra || []).forEach(function (e) {
      if (e) errors.push(e);
    });
    form.querySelectorAll("[required]").forEach(function (el) {
      var taken = errors.some(function (x) {
        return x[0] === el;
      });
      if (!taken && !el.closest("[hidden]") && !String(el.value).trim()) {
        errors.push([el, "Vui lòng nhập mục này."]);
      }
    });
    // Keep the on-screen order so focus goes to the first invalid field from the top.
    errors.sort(function (a, b) {
      return a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    errors.forEach(function (e) {
      setError(e[0], e[1]);
    });
    if (errors.length) (errors[0][0]._cs ? errors[0][0]._cs.trigger : errors[0][0]).focus();
    return !errors.length;
  }

  /** Mở một hộp thoại xử lý sau khi xóa dữ liệu và lỗi cũ của biểu mẫu bên trong. */
  function prepare(dialogId) {
    var form = document.querySelector("#" + dialogId + " form");
    form.reset();
    clearErrors(form);
    return form;
  }

  /** Ghi một bước vào dòng thời gian của đơn với người dùng hiện tại và thời điểm hiện tại. */
  function addHistory(action, note) {
    var user = App.currentUser();
    p.history = p.history || [];
    p.history.push({
      at: App.nowStamp(),
      action: action,
      note: note,
      by: user ? user.fullName : "",
    });
  }

  /** Lưu kho, đóng hộp thoại, vẽ lại trang và báo kết quả. */
  function commit(dialogId, message) {
    if (!App.store.save()) return;
    App.closeDialog(dialogId);
    render();
    App.toast(message);
  }

  /** Trả về lỗi ngày (ngoài khoảng từ ngày tiếp nhận đến hôm nay) cho một ô ngày, hoặc `null`. */
  function dateRangeError(input) {
    var v = input.value;
    if (!v) return null;
    if (v < p.receivedDate)
      return [input, "Ngày không được trước ngày tiếp nhận (" + App.fmtDate(p.receivedDate) + ")."];
    if (v > App.TODAY)
      return [input, "Ngày không được sau hôm nay (" + App.fmtDate(App.TODAY) + ")."];
    return null;
  }

  /** Mở hộp thoại chuyển xử lý: chọn đơn vị trong xã hoặc nhập tên cơ quan ngoài xã. */
  function openForward() {
    var form = prepare("forward-dialog");
    var sel = form.to;
    sel.innerHTML =
      App.unitOptions("", { placeholder: "Chọn nơi nhận…" }) +
      '<optgroup label="Ngoài xã"><option value="' +
      OUTSIDE +
      '">Cơ quan, đơn vị ngoài xã (nhập tên)</option></optgroup>';
    App.refreshSelect(sel);
    document.getElementById("fw-body-field").hidden = true;
    form.date.value = App.TODAY;
    App.openDialog("forward-dialog");
  }

  /** Lưu chuyển xử lý: cập nhật nơi xử lý hiện tại, thêm vào danh sách chuyển và dòng thời gian. */
  function saveForward(e) {
    e.preventDefault();
    var form = e.target;
    var outside = form.to.value === OUTSIDE;
    form.body.required = outside;
    if (!validate(form, [dateRangeError(form.date)])) return;
    var body = outside ? form.body.value.trim() : "";
    var unitId = outside ? null : form.to.value;
    var dest = body || App.unitName(unitId);
    var note = form.note.value.trim();
    var user = App.currentUser();
    p.forwards = p.forwards || [];
    p.forwards.push({
      date: form.date.value,
      toUnitId: unitId,
      toBody: body,
      note: note,
      by: user ? user.fullName : "",
    });
    p.handlingUnitId = unitId;
    p.handlingBody = body;
    addHistory("forward", "Chuyển đến " + dest + (note ? ". " + note : "") + ".");
    commit("forward-dialog", "Đã chuyển đơn đến " + dest + ".");
  }

  /** Mở hộp thoại gia hạn, nêu hạn hiện tại và lần gia hạn thứ mấy. */
  function openExtend() {
    var form = prepare("extend-dialog");
    var n = (p.extensions || []).length + 1;
    document.getElementById("ex-current").textContent =
      "Hạn hiện tại: " + App.fmtDay(p.deadline) + ". Đây là lần gia hạn thứ " + n + ".";
    form.newDeadline.min = App.addDays(p.deadline, 1);
    document.getElementById("ex-diff").textContent = "";
    App.openDialog("extend-dialog");
  }

  /** Cập nhật dòng "thêm N ngày làm việc" khi chọn hạn mới. */
  function onExtendDate() {
    var v = document.getElementById("ex-date").value;
    document.getElementById("ex-diff").textContent =
      v && v > p.deadline ? "Thêm " + workingDaysBetween(p.deadline, v) + " ngày làm việc." : "";
  }

  /** Lưu gia hạn: hạn mới phải sau hạn hiện tại; số lần gia hạn tăng thêm một. */
  function saveExtend(e) {
    e.preventDefault();
    var form = e.target;
    var v = form.newDeadline.value;
    if (
      !validate(form, [
        v && v <= p.deadline
          ? [form.newDeadline, "Hạn mới phải sau hạn hiện tại (" + App.fmtDate(p.deadline) + ")."]
          : null,
      ])
    ) {
      return;
    }
    var user = App.currentUser();
    var reason = form.reason.value.trim();
    var added = workingDaysBetween(p.deadline, v);
    p.extensions = p.extensions || [];
    p.extensions.push({
      date: App.TODAY,
      previousDeadline: p.deadline,
      newDeadline: v,
      reason: reason,
      by: user ? user.fullName : "",
    });
    addHistory(
      "extend",
      "Gia hạn lần " +
        p.extensions.length +
        " đến " +
        App.fmtDate(v) +
        " (thêm " +
        added +
        " ngày làm việc). " +
        reason,
    );
    p.deadline = v;
    commit("extend-dialog", "Đã gia hạn đến " + App.fmtDate(v) + ".");
  }

  /**
   * Trả về các đơn có thể là đơn gốc: tiếp nhận trước hoặc cùng ngày, không phải chính đơn này và
   * không phải đơn đang được đánh dấu trùng với đơn này (tránh vòng lặp).
   */
  function duplicateCandidates() {
    return App.store
      .get()
      .petitions.filter(function (x) {
        return x.id !== p.id && x.receivedDate <= p.receivedDate && x.duplicateOfId !== p.id;
      })
      .sort(function (a, b) {
        return a.receivedDate < b.receivedDate ? 1 : a.receivedDate > b.receivedDate ? -1 : 0;
      });
  }

  /** Mở hộp thoại đánh dấu trùng; đơn tố cáo có thêm lời nhắc đối chiếu bằng tay. */
  function openDuplicate() {
    var form = prepare("duplicate-dialog");
    document.getElementById("dup-denunciation").hidden = p.type !== "denunciation";
    var list = duplicateCandidates();
    form.of.innerHTML =
      '<option value="">' +
      (list.length ? "Chọn đơn gốc…" : "Không có đơn nào tiếp nhận trước đơn này") +
      "</option>" +
      list
        .map(function (x) {
          return (
            '<option value="' +
            esc(x.id) +
            '"' +
            (x.id === p.duplicateOfId ? " selected" : "") +
            ">" +
            esc(x.logNumber + " (" + App.label("petitionType", x.type) + "): " + x.summary) +
            "</option>"
          );
        })
        .join("");
    App.refreshSelect(form.of);
    App.openDialog("duplicate-dialog");
  }

  /** Lưu đánh dấu trùng (liên kết hai chiều qua `duplicateOfId`), có thể đóng luôn hồ sơ. */
  function saveDuplicate(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form)) return;
    var orig = App.store.find("petitions", form.of.value);
    if (!orig) return;
    var note = form.note.value.trim();
    p.duplicateOfId = orig.id;
    addHistory(
      "duplicate",
      "Đánh dấu trùng với đơn số " + orig.logNumber + "." + (note ? " " + note : ""),
    );
    if (form.close.checked) {
      p.closedDate = App.TODAY;
      p.result =
        "Trùng nội dung đơn số " + orig.logNumber + ", gộp vào hồ sơ đơn " + orig.logNumber + ".";
      addHistory("close", p.result);
    }
    commit("duplicate-dialog", "Đã đánh dấu trùng với đơn số " + orig.logNumber + ".");
  }

  /** Mở hộp thoại ghi kết quả và đóng hồ sơ, ngày đóng mặc định hôm nay. */
  function openClose() {
    var form = prepare("close-dialog");
    form.date.value = App.TODAY;
    App.openDialog("close-dialog");
  }

  /** Lưu kết quả và ngày đóng hồ sơ; trạng thái đúng hạn hay trễ hạn suy ra từ ngày đóng. */
  function saveClose(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form, [dateRangeError(form.date)])) return;
    p.closedDate = form.date.value;
    p.result = form.result.value.trim();
    addHistory("close", p.result);
    commit("close-dialog", "Đã đóng hồ sơ đơn số " + p.logNumber + ".");
  }

  /** Lưu mở lại hồ sơ: bỏ ngày đóng, ghi lý do vào dòng thời gian (kết quả cũ vẫn còn ở đó). */
  function saveReopen(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form)) return;
    p.closedDate = null;
    p.result = "";
    addHistory("reopen", form.reason.value.trim());
    commit("reopen-dialog", "Đã mở lại hồ sơ đơn số " + p.logNumber + ".");
  }

  /* ---------------------------------------------------------------- */
  /* Init                                                             */
  /* ---------------------------------------------------------------- */

  /**
   * Dựng trang chi tiết đơn theo tham số `id`; `created=1` (từ hộp thoại tiếp nhận) hiện thông
   * báo rồi bị gỡ khỏi URL.
   *
   * Thiếu `id` hoặc `id` không có → trạng thái "không tìm thấy" với liên kết về sổ đơn thư.
   */
  /**
   * Mở hộp thoại "Sửa thông tin đơn" như ứng dụng: chỉ sửa số vào sổ, nội dung tóm tắt và người
   * gửi (đơn tố cáo không có người gửi).
   */
  function openEdit() {
    var den = p.type === "denunciation";
    TaskCommon.formDialog({
      title: "Sửa thông tin đơn",
      body:
        '<p class="small muted">Chỉ sửa được số vào sổ, nội dung tóm tắt và người gửi để chữa lỗi nhập.</p>' +
        '<div class="field"><label for="pe-log">Số vào sổ</label><input id="pe-log" required value="' +
        esc(String(p.logNumber).split("/")[0]) +
        '"></div>' +
        '<div class="field"><label for="pe-summary">Nội dung tóm tắt</label><textarea id="pe-summary" required>' +
        esc(p.summary) +
        "</textarea></div>" +
        (den
          ? ""
          : '<div class="field"><label for="pe-sender">Họ tên người gửi</label><input id="pe-sender" value="' +
            esc(p.senderName || p.senderLabel || "") +
            '"></div><div class="field"><label for="pe-address">Địa chỉ người gửi</label><input id="pe-address" value="' +
            esc(p.senderAddress || "") +
            '"></div>'),
      onSubmit: function (dialog) {
        var log = dialog.querySelector("#pe-log").value.trim();
        var summary = dialog.querySelector("#pe-summary").value.trim();
        if (!log || !summary) {
          TaskCommon.validate(dialog, [
            [dialog.querySelector("#pe-log"), log ? "" : "Vui lòng nhập mục này."],
            [dialog.querySelector("#pe-summary"), summary ? "" : "Vui lòng nhập mục này."],
          ]);
          return false;
        }
        var year = String(p.logNumber).split("/")[1] || p.receivedDate.slice(0, 4);
        p.logNumber = log.indexOf("/") < 0 ? log + "/" + year : log;
        p.summary = summary;
        if (!den) {
          p.senderName = dialog.querySelector("#pe-sender").value.trim() || null;
          p.senderLabel = null;
          p.senderAddress = dialog.querySelector("#pe-address").value.trim() || null;
        }
        if (!App.store.save()) return false;
        App.toast("Đã lưu thông tin đơn.");
        render();
        return true;
      },
    });
  }

  function init() {
    document.querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = App.icon(el.getAttribute("data-icon"));
    });
    p = App.store.find("petitions", App.query("id"));
    if (!p) {
      App.notFound({
        title: "Không tìm thấy đơn",
        text: "Đơn cần mở không có trong sổ đơn thư hoặc liên kết bị thiếu mã đơn.",
        href: "petitions.html",
        linkLabel: "Về sổ đơn thư",
      });
      return;
    }
    document.title = "Đơn số " + p.logNumber + " | Đảng ủy xã Đan Hải";
    render();

    if (App.query("created") === "1") {
      App.toast("Đã vào sổ đơn số " + p.logNumber + ".");
      var url = new URL(window.location.href);
      url.searchParams.delete("created");
      window.history.replaceState(null, "", url);
    }

    document.getElementById("page").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === "edit") openEdit();
      else if (act === "forward") openForward();
      else if (act === "extend") openExtend();
      else if (act === "duplicate") openDuplicate();
      else if (act === "close") openClose();
      else if (act === "reopen") {
        prepare("reopen-dialog");
        App.openDialog("reopen-dialog");
      }
    });

    var fwForm = document.getElementById("forward-form");
    if (!fwForm) return; // view-only role: write dialogs were removed
    fwForm.addEventListener("submit", saveForward);
    fwForm.to.addEventListener("change", function () {
      document.getElementById("fw-body-field").hidden = fwForm.to.value !== OUTSIDE;
    });
    document.getElementById("extend-form").addEventListener("submit", saveExtend);
    document.getElementById("ex-date").addEventListener("input", onExtendDate);
    document.getElementById("duplicate-form").addEventListener("submit", saveDuplicate);
    document.getElementById("close-form").addEventListener("submit", saveClose);
    document.getElementById("reopen-form").addEventListener("submit", saveReopen);
  }

  App.page(init);
})();
