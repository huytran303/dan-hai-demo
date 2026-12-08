/* Page script of schedule.html. */
(function () {
  "use strict";

  var esc = App.esc;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var TIME_RE = /^\d{2}:\d{2}$/;
  // Fields the query string may prefill, e.g. from the annual program page.
  var PREFILL_FIELDS = ["date", "time", "endTime", "content", "chair", "participants", "place"];

  var week = App.weekStart(App.TODAY);
  var editingId = null;
  // Annual program item the new entry comes from (`?program=`), stored as `programItemId`.
  var programItemId = null;

  /** Kiểm tra một chuỗi có phải ngày `yyyy-MM-dd` hợp lệ không. */
  function isDate(value) {
    return DATE_RE.test(value || "") && !isNaN(Date.parse(value));
  }

  /** Trả về buổi của một giờ `HH:mm`: "Sáng" trước 12 giờ, "Chiều" trước 18 giờ, còn lại "Tối". */
  function sessionOf(time) {
    if (time < "12:00") return "Sáng";
    if (time < "18:00") return "Chiều";
    return "Tối";
  }

  /** Trả về chuỗi giờ của một mục lịch, ví dụ "07:30" hoặc "07:30–09:00". */
  function timeText(entry) {
    return entry.time + (entry.endTime ? "–" + entry.endTime : "");
  }

  /**
   * Trả về các ngày cần hiện của tuần bắt đầu từ `start`, mỗi ngày kèm các mục lịch đã sắp
   * theo giờ.
   *
   * Vì sao: thứ Hai đến thứ Sáu luôn hiện (kể cả trống) để thấy ngày nào chưa có lịch; thứ Bảy,
   * Chủ nhật chỉ hiện khi có lịch, giống lịch tuần giấy của cơ quan.
   *
   * @returns Mảng `{ date, entries }`.
   */
  function weekDays(start) {
    var all = App.store.get().schedule;
    var days = [];
    for (var i = 0; i < 7; i += 1) {
      var date = App.addDays(start, i);
      var entries = all
        .filter(function (s) {
          return s.date === date;
        })
        .sort(function (a, b) {
          return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
        });
      if (i < 5 || entries.length) days.push({ date: date, entries: entries });
    }
    return days;
  }

  /** Trả về HTML hai nút sửa, xóa của một mục lịch; bị gỡ với vai trò chỉ xem. */
  function actionsHtml(entry) {
    var name = esc(entry.content);
    return (
      '<div class="actions entry-actions" data-requires="edit">' +
      '<button type="button" class="btn btn-sm btn-icon" data-edit="' +
      esc(entry.id) +
      '" aria-label="Sửa lịch: ' +
      name +
      '" title="Sửa">' +
      App.icon("pencil") +
      '</button><button type="button" class="btn btn-sm btn-icon" data-delete="' +
      esc(entry.id) +
      '" aria-label="Xóa lịch: ' +
      name +
      '" title="Xóa">' +
      App.icon("trash-2") +
      "</button></div>"
    );
  }

  /** Trả về HTML ô ngày (thứ, ngày, nhãn "Hôm nay") dùng chung cho bảng tuần. */
  function dayLabel(date) {
    return (
      "<strong>" +
      esc(App.weekday(date)) +
      '</strong><br><span class="tabular">' +
      App.fmtDate(date) +
      "</span>" +
      (date === App.TODAY ? '<br><span class="today-tag">Hôm nay</span>' : "")
    );
  }

  /**
   * Trả về HTML bảng tuần cho màn hình rộng: nhóm theo ngày, trong ngày nhóm theo buổi.
   *
   * Vì sao: ô ngày và ô buổi dùng `rowspan` như lịch tuần giấy, nên không dùng
   * `App.renderTable` (bảng chung không gộp ô).
   *
   * Ngày không có lịch → một dòng "Chưa có lịch".
   */
  function tableHtml(days) {
    var canEdit = App.canEdit();
    var cols = canEdit ? 7 : 6;
    var body = days
      .map(function (d) {
        var dayCell =
          '<th scope="rowgroup" class="day-cell' +
          (d.date === App.TODAY ? " is-today" : "") +
          '" rowspan="' +
          Math.max(1, d.entries.length) +
          '">' +
          dayLabel(d.date) +
          "</th>";
        if (!d.entries.length) {
          return (
            "<tbody><tr>" +
            dayCell +
            '<td class="muted" colspan="' +
            cols +
            '">Chưa có lịch</td></tr></tbody>'
          );
        }
        var rows = d.entries.map(function (e, i) {
          var session = sessionOf(e.time);
          var cells = i === 0 ? dayCell : "";
          if (i === 0 || sessionOf(d.entries[i - 1].time) !== session) {
            var span = 1;
            while (i + span < d.entries.length && sessionOf(d.entries[i + span].time) === session) {
              span += 1;
            }
            cells += '<td class="session-cell" rowspan="' + span + '">' + session + "</td>";
          }
          return (
            "<tr>" +
            cells +
            '<td class="tabular nowrap">' +
            esc(timeText(e)) +
            "</td><td>" +
            esc(e.content) +
            "</td><td>" +
            esc(e.chair) +
            "</td><td>" +
            esc(e.participants) +
            "</td><td>" +
            esc(e.place) +
            "</td>" +
            (canEdit ? '<td data-requires="edit">' + actionsHtml(e) + "</td>" : "") +
            "</tr>"
          );
        });
        return "<tbody>" + rows.join("") + "</tbody>";
      })
      .join("");
    return (
      '<div class="table-wrap"><table class="table">' +
      '<caption class="visually-hidden">Lịch công tác tuần</caption>' +
      '<colgroup><col class="c-day"><col class="c-session"><col class="c-time"><col><col class="c-chair"><col class="c-part"><col class="c-place">' +
      (canEdit ? '<col class="c-act">' : "") +
      "</colgroup><thead><tr>" +
      '<th scope="col">Thứ, ngày</th><th scope="col">Buổi</th><th scope="col">Thời gian</th>' +
      '<th scope="col">Nội dung</th><th scope="col">Chủ trì</th><th scope="col">Thành phần</th><th scope="col">Địa điểm</th>' +
      (canEdit
        ? '<th scope="col" data-requires="edit"><span class="visually-hidden">Thao tác</span></th>'
        : "") +
      "</tr></thead>" +
      body +
      "</table></div>"
    );
  }

  /**
   * Trả về HTML danh sách theo ngày cho điện thoại: mỗi ngày một nhóm, mỗi mục ghi giờ, nội
   * dung, chủ trì, thành phần, địa điểm.
   *
   * Trường trống → bỏ dòng đó, không hiện nhãn rỗng.
   */
  function listHtml(days) {
    return days
      .map(function (d) {
        var items = d.entries.length
          ? '<ul class="day-entries">' +
            d.entries
              .map(function (e) {
                var meta = [
                  ["Chủ trì", e.chair],
                  ["Thành phần", e.participants],
                  ["Địa điểm", e.place],
                ]
                  .filter(function (m) {
                    return m[1];
                  })
                  .map(function (m) {
                    return "<dt>" + m[0] + "</dt><dd>" + esc(m[1]) + "</dd>";
                  })
                  .join("");
                return (
                  '<li><p class="entry-time tabular">' +
                  sessionOf(e.time) +
                  " " +
                  esc(timeText(e)) +
                  '</p><p class="entry-content">' +
                  esc(e.content) +
                  "</p>" +
                  (meta ? '<dl class="entry-meta">' + meta + "</dl>" : "") +
                  actionsHtml(e) +
                  "</li>"
                );
              })
              .join("") +
            "</ul>"
          : '<p class="muted day-empty">Chưa có lịch</p>';
        return (
          '<section class="day-group"><h3 class="day-title">' +
          esc(App.fmtDay(d.date)) +
          (d.date === App.TODAY ? ' <span class="today-tag">Hôm nay</span>' : "") +
          "</h3>" +
          items +
          "</section>"
        );
      })
      .join("");
  }

  /** Trả về tên người ký lịch: tài khoản có chức vụ Chánh Văn phòng; không có → chuỗi rỗng. */
  function signerName() {
    var a = App.store.get().accounts.filter(function (x) {
      return /^Chánh Văn phòng/.test(x.position || "");
    })[0];
    return a ? a.fullName : "";
  }

  /**
   * Trả về HTML bản in lịch tuần theo thể thức văn bản hành chính của Đảng: khối tên cơ quan
   * bên trái, tiêu đề và khoảng ngày, bảng có viền, nơi nhận và khối ký của Văn phòng.
   *
   * Vì sao: mẫu lịch của cơ quan chưa nhận được, nên dùng bố cục lịch tuần thông dụng (SPEC,
   * phần Out of scope).
   */
  function printHtml(days, start) {
    var end = App.addDays(start, 6);
    var t = App.TODAY;
    var rows = days
      .map(function (d) {
        var day =
          '<td class="pd-day" rowspan="' +
          Math.max(1, d.entries.length) +
          '"><strong>' +
          esc(App.weekday(d.date)) +
          "</strong><br>" +
          App.fmtDate(d.date) +
          "</td>";
        if (!d.entries.length) return "<tr>" + day + '<td colspan="5"></td></tr>';
        return d.entries
          .map(function (e, i) {
            return (
              "<tr>" +
              (i === 0 ? day : "") +
              '<td class="pd-time">' +
              sessionOf(e.time) +
              "<br>" +
              esc(timeText(e)) +
              "</td><td>" +
              esc(e.content) +
              "</td><td>" +
              esc(e.chair) +
              "</td><td>" +
              esc(e.participants) +
              "</td><td>" +
              esc(e.place) +
              "</td></tr>"
            );
          })
          .join("");
      })
      .join("");
    return (
      '<div class="pd-head"><div class="pd-agency"><p>ĐẢNG BỘ TỈNH HÀ TĨNH</p><p><strong>ĐẢNG ỦY XÃ ĐAN HẢI</strong></p><p>*</p></div>' +
      '<div class="pd-nation"><p><strong class="pd-underline">ĐẢNG CỘNG SẢN VIỆT NAM</strong></p><p><em>Đan Hải, ngày ' +
      Number(t.slice(8, 10)) +
      " tháng " +
      Number(t.slice(5, 7)) +
      " năm " +
      t.slice(0, 4) +
      "</em></p></div></div>" +
      '<h1 class="pd-title">LỊCH CÔNG TÁC TUẦN</h1>' +
      '<p class="pd-sub">(Từ ngày ' +
      App.fmtDate(start) +
      " đến ngày " +
      App.fmtDate(end) +
      ")</p>" +
      '<table class="pd-table"><colgroup><col style="width:11%"><col style="width:9%"><col style="width:32%"><col style="width:17%"><col style="width:17%"><col style="width:14%"></colgroup>' +
      "<thead><tr><th>Thứ, ngày</th><th>Thời gian</th><th>Nội dung</th><th>Chủ trì</th><th>Thành phần</th><th>Địa điểm</th></tr></thead><tbody>" +
      rows +
      "</tbody></table>" +
      '<div class="pd-foot"><div class="pd-recipients"><p><strong><em>Nơi nhận:</em></strong></p><p>- Thường trực Đảng ủy;</p><p>- Các ban, đoàn thể, chi bộ trực thuộc;</p><p>- Lưu Văn phòng Đảng ủy.</p></div>' +
      '<div class="pd-sign"><p><strong>T/L BAN THƯỜNG VỤ</strong></p><p><strong>CHÁNH VĂN PHÒNG</strong></p><p class="pd-sign-space"></p><p><strong>' +
      esc(signerName()) +
      "</strong></p></div></div>"
    );
  }

  /**
   * Ghi tuần đang xem lên URL (`?week=`) để tải lại trang vẫn ở đúng tuần.
   *
   * Vì sao: một số trình duyệt chặn `history.replaceState` với trang mở từ `file://`, nên lỗi
   * được bỏ qua; trang vẫn chạy, chỉ không nhớ tuần.
   */
  function syncUrl() {
    try {
      var thisWeek = App.weekStart(App.TODAY);
      history.replaceState(
        null,
        "",
        week === thisWeek ? location.pathname : "?week=" + encodeURIComponent(week),
      );
    } catch (e) {
      // Ignored on purpose: see the comment above.
    }
  }

  /** Vẽ lại tiêu đề tuần, bảng tuần, danh sách theo ngày và bản in theo dữ liệu hiện tại. */
  function render() {
    var days = weekDays(week);
    var count = days.reduce(function (n, d) {
      return n + d.entries.length;
    }, 0);
    document.getElementById("week-title").textContent =
      "Tuần từ " + App.fmtDate(week) + " đến " + App.fmtDate(App.addDays(week, 6));
    document.getElementById("week-count").textContent = count
      ? count + " mục lịch trong tuần."
      : "Chưa có lịch công tác trong tuần.";
    document.getElementById("week-today").disabled = week === App.weekStart(App.TODAY);
    document.getElementById("week-table").innerHTML = tableHtml(days);
    document.getElementById("week-list").innerHTML = listHtml(days);
    document.getElementById("print-doc").innerHTML = printHtml(days, week);
    syncUrl();
  }

  /** Chuyển sang tuần chứa ngày đã cho rồi vẽ lại. */
  function setWeek(date) {
    week = App.weekStart(date);
    render();
  }

  /**
   * Hiện hoặc xóa lỗi dưới một ô của hộp thoại.
   *
   * @param message - Câu lỗi; rỗng → xóa lỗi.
   */
  function setFieldError(input, message) {
    var el = document.getElementById(input.id + "-error");
    if (el) {
      el.textContent = message || "";
      el.hidden = !message;
    }
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  /**
   * Mở hộp thoại thêm hoặc sửa lịch.
   *
   * @param entry - Mục đang sửa (có `id`), hoặc giá trị điền sẵn khi thêm mới (không có `id`;
   *   `programItemId` nếu tạo từ một mục chương trình công tác năm).
   */
  function openEntry(entry) {
    var form = document.getElementById("entry-form");
    entry = entry || {};
    form.reset();
    editingId = entry.id || null;
    programItemId = editingId ? null : entry.programItemId || null;
    PREFILL_FIELDS.forEach(function (name) {
      form.elements[name].value = entry[name] || "";
      setFieldError(form.elements[name], "");
    });
    document.getElementById("entry-title").textContent = editingId
      ? "Sửa lịch công tác"
      : "Thêm lịch công tác";
    App.openDialog("entry-dialog");
    form.elements.date.focus();
  }

  /**
   * Kiểm tra biểu mẫu lịch: ngày, giờ bắt đầu, nội dung bắt buộc; giờ kết thúc (nếu có) phải
   * sau giờ bắt đầu. Hiện lỗi cạnh từng ô và đưa tiêu điểm về ô sai đầu tiên.
   *
   * @returns `true` khi hợp lệ.
   */
  function validate(form) {
    var f = form.elements;
    var checks = [
      [f.date, !isDate(f.date.value) ? "Chọn ngày." : ""],
      [f.time, !TIME_RE.test(f.time.value) ? "Nhập giờ bắt đầu." : ""],
      [
        f.endTime,
        f.endTime.value && TIME_RE.test(f.time.value) && f.endTime.value <= f.time.value
          ? "Giờ kết thúc phải sau giờ bắt đầu."
          : "",
      ],
      [f.content, !f.content.value.trim() ? "Nhập nội dung." : ""],
    ];
    var first = null;
    checks.forEach(function (c) {
      setFieldError(c[0], c[1]);
      if (c[1] && !first) first = c[0];
    });
    if (first) first.focus();
    return !first;
  }

  /**
   * Lưu mục lịch từ hộp thoại (thêm mới hoặc sửa), chuyển tới tuần chứa ngày của mục và vẽ lại.
   *
   * Mục mới mở từ chương trình công tác năm → ghi `programItemId` để trang chương trình liệt kê.
   * Mục đang sửa đã bị xóa ở tab khác → thêm thành mục mới thay vì mất dữ liệu đã nhập.
   */
  function save(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form)) return;
    var f = form.elements;
    var values = {
      date: f.date.value,
      time: f.time.value,
      endTime: f.endTime.value || null,
      content: f.content.value.trim(),
      chair: f.chair.value.trim(),
      participants: f.participants.value.trim(),
      place: f.place.value.trim(),
    };
    var data = App.store.get();
    var entry = editingId && App.store.find("schedule", editingId);
    if (entry) Object.assign(entry, values);
    else {
      var created = Object.assign({ id: App.store.newId("s") }, values);
      if (programItemId) created.programItemId = programItemId;
      data.schedule.push(created);
    }
    if (!App.store.save()) return;
    App.closeDialog("entry-dialog");
    setWeek(values.date);
    App.toast(
      (entry ? "Đã cập nhật lịch ngày " : "Đã thêm lịch ngày ") + App.fmtDate(values.date) + ".",
    );
  }

  /** Hỏi xác nhận rồi xóa một mục lịch; mục không còn tồn tại → báo lỗi và vẽ lại. */
  function remove(id) {
    var entry = App.store.find("schedule", id);
    if (!entry) {
      App.toast("Không tìm thấy mục lịch này, có thể đã bị xóa.", "error");
      render();
      return;
    }
    App.confirm({
      title: "Xóa lịch công tác",
      message:
        "Xóa “" +
        entry.content +
        "” ngày " +
        App.fmtDate(entry.date) +
        "? Thao tác này không hoàn tác được.",
      confirmLabel: "Xóa",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      var data = App.store.get();
      data.schedule = data.schedule.filter(function (s) {
        return s.id !== id;
      });
      if (!App.store.save()) return;
      render();
      App.toast("Đã xóa lịch.");
    });
  }

  /**
   * Đọc giá trị điền sẵn từ URL (`?new=1&content=…&date=…&program=…`), dùng khi trang chương
   * trình công tác năm chuyển người dùng sang để tạo lịch.
   *
   * Ngày, giờ sai định dạng → bỏ qua giá trị đó (người dùng tự nhập).
   *
   * @returns Giá trị điền sẵn, hoặc `null` nếu URL không yêu cầu mở hộp thoại.
   */
  function readPrefill() {
    if (App.query("new") !== "1") return null;
    var prefill = {};
    PREFILL_FIELDS.forEach(function (name) {
      var v = App.query(name);
      if (v) prefill[name] = v;
    });
    if (App.query("program")) prefill.programItemId = App.query("program");
    if (prefill.date && !isDate(prefill.date)) delete prefill.date;
    ["time", "endTime"].forEach(function (k) {
      if (prefill[k] && !TIME_RE.test(prefill[k])) delete prefill[k];
    });
    return prefill;
  }

  /**
   * Dựng trang lịch công tác tuần: điều hướng tuần, bảng tuần (danh sách theo ngày trên điện
   * thoại), thêm, sửa, xóa trong hộp thoại, in theo mẫu, và mở sẵn hộp thoại khi URL yêu cầu.
   *
   * Vì sao: tuần mặc định là tuần chứa ngày demo; `?week=` cho phép giữ tuần khi tải lại;
   * `?date=` (không có `new=1`) mở tuần chứa ngày đó, dùng cho liên kết từ trang khác.
   *
   * `?week=`, `?date=` sai định dạng → về tuần hiện tại. Vai trò chỉ xem mở URL điền sẵn → không mở hộp
   * thoại (hộp thoại đã bị gỡ), chỉ chuyển tới tuần đó.
   */
  function init() {
    var weekParam = App.query("week") || App.query("date");
    var prefill = readPrefill();
    if (prefill && prefill.date) week = App.weekStart(prefill.date);
    else if (isDate(weekParam)) week = App.weekStart(weekParam);

    document.getElementById("week-prev").insertAdjacentHTML("afterbegin", App.icon("chevron-left"));
    document.getElementById("week-next").insertAdjacentHTML("beforeend", App.icon("chevron-right"));
    document.getElementById("print-btn").insertAdjacentHTML("afterbegin", App.icon("printer"));
    var addBtn = document.getElementById("add-btn");
    if (addBtn) addBtn.insertAdjacentHTML("afterbegin", App.icon("plus"));
    var closeBtn = document.getElementById("entry-close");
    if (closeBtn) closeBtn.innerHTML = App.icon("x");

    document.getElementById("week-prev").addEventListener("click", function () {
      setWeek(App.addDays(week, -7));
    });
    document.getElementById("week-next").addEventListener("click", function () {
      setWeek(App.addDays(week, 7));
    });
    document.getElementById("week-today").addEventListener("click", function () {
      setWeek(App.TODAY);
    });
    document.getElementById("print-btn").addEventListener("click", function () {
      window.print();
    });
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        // A new entry defaults to the demo day when this week is shown, else the week's Monday.
        var today = App.weekStart(App.TODAY) === week ? App.TODAY : week;
        openEntry({ date: today });
      });
    }
    var form = document.getElementById("entry-form");
    if (form) form.addEventListener("submit", save);

    document.getElementById("page").addEventListener("click", function (e) {
      var edit = e.target.closest("[data-edit]");
      if (edit) {
        var entry = App.store.find("schedule", edit.dataset.edit);
        if (entry) openEntry(entry);
        else {
          App.toast("Không tìm thấy mục lịch này, có thể đã bị xóa.", "error");
          render();
        }
        return;
      }
      var del = e.target.closest("[data-delete]");
      if (del) remove(del.dataset.delete);
    });

    render();
    if (prefill && App.canEdit()) openEntry(prefill);
  }

  App.page(init);
})();
