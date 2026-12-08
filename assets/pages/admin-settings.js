/* Page script of admin-settings.html. */
(function () {
  "use strict";

  var year = 2027;
  var holidayTable = null;
  var ruleTable = null;

  /** Hiện lỗi ngay dưới một ô và đánh dấu ô đó không hợp lệ (`id` lỗi là `<id>-err`). */
  function setError(id, message) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + "-err");
    err.textContent = message;
    err.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", id + "-err");
  }

  /** Xóa mọi lỗi đang hiện trong một biểu mẫu. */
  function clearErrors(form) {
    form.querySelectorAll(".error").forEach(function (el) {
      el.hidden = true;
      el.textContent = "";
    });
    form.querySelectorAll('[aria-invalid="true"]').forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
  }

  /** Trả về danh sách ngày nghỉ của năm đang chọn, sắp theo ngày. */
  function holidaysOfYear() {
    return App.store
      .get()
      .settings.holidays.filter(function (h) {
        return h.date.slice(0, 4) === String(year);
      })
      .sort(function (a, b) {
        return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      });
  }

  /**
   * Trả về các năm cho ô chọn năm: năm có trong danh sách ngày nghỉ, năm cấu hình và năm sau.
   *
   * Vì sao: danh sách nhập mỗi năm một lần, nên cuối năm cần chọn được năm kế tiếp để nhập trước.
   */
  function yearChoices() {
    var base = App.store.get().settings.year || 2027;
    var set = {};
    set[base] = true;
    set[base + 1] = true;
    App.store.get().settings.holidays.forEach(function (h) {
      set[h.date.slice(0, 4)] = true;
    });
    return Object.keys(set).sort();
  }

  /** Vẽ lại bảng ngày nghỉ của năm đang chọn. */
  function drawHolidays() {
    var rows = holidaysOfYear();
    document.getElementById("h-count").textContent = rows.length + " ngày";
    if (holidayTable) {
      holidayTable.update(rows);
      return;
    }
    holidayTable = App.renderTable(document.getElementById("holiday-table"), {
      caption: "Ngày nghỉ lễ",
      rows: rows,
      pageSize: 50,
      empty: {
        icon: "calendar",
        title: "Chưa nhập ngày nghỉ của năm này",
        text: "Thêm các ngày nghỉ lễ, Tết theo thông báo của Nhà nước để hệ thống tính đúng hạn đơn thư.",
      },
      columns: [
        {
          key: "date",
          label: "Ngày",
          className: "num",
          render: function (h) {
            return (
              '<time datetime="' + App.esc(h.date) + '">' + App.esc(App.fmtDay(h.date)) + "</time>"
            );
          },
        },
        { key: "name", label: "Tên ngày nghỉ" },
        {
          key: "",
          label: "Thao tác",
          render: function (h) {
            var d = App.esc(h.date);
            return (
              '<div class="actions"><button type="button" class="btn btn-sm" data-act="edit" data-date="' +
              d +
              '">' +
              App.icon("pencil") +
              "Sửa</button>" +
              '<button type="button" class="btn btn-sm btn-danger" data-act="delete" data-date="' +
              d +
              '">' +
              App.icon("trash-2") +
              "Xóa</button></div>"
            );
          },
        },
      ],
    });
  }

  /** Vẽ lại bảng số ngày làm việc theo loại đơn thư. */
  function drawRules() {
    var rows = App.store.get().settings.petitionRules;
    if (ruleTable) {
      ruleTable.update(rows);
      return;
    }
    ruleTable = App.renderTable(document.getElementById("rule-table"), {
      caption: "Hạn giải quyết đơn thư theo loại",
      rows: rows,
      empty: { title: "Chưa có loại đơn thư nào" },
      columns: [
        {
          key: "type",
          label: "Loại đơn thư",
          render: function (r) {
            return "<strong>" + App.esc(App.label("petitionType", r.type)) + "</strong>";
          },
        },
        {
          key: "workingDays",
          label: "Số ngày làm việc",
          className: "num",
          render: function (r) {
            return App.esc(r.workingDays);
          },
        },
        {
          key: "note",
          label: "Ghi chú",
          render: function (r) {
            return r.note ? App.esc(r.note) : '<span class="muted">–</span>';
          },
        },
        {
          key: "",
          label: "Thao tác",
          render: function (r) {
            return (
              '<button type="button" class="btn btn-sm" data-act="edit-rule" data-type="' +
              App.esc(r.type) +
              '">' +
              App.icon("pencil") +
              "Sửa</button>"
            );
          },
        },
      ],
    });
  }

  /**
   * Mở hộp thoại thêm (không truyền ngày nghỉ) hoặc sửa một ngày nghỉ.
   *
   * Thêm mới → ô ngày gợi ý ngày đầu năm đang chọn để lịch chọn ngày mở đúng năm.
   */
  function openHoliday(holiday) {
    var form = document.getElementById("holiday-form");
    form.reset();
    clearErrors(form);
    form.dataset.date = holiday ? holiday.date : "";
    document.getElementById("holiday-title").textContent = holiday
      ? "Sửa ngày nghỉ"
      : "Thêm ngày nghỉ năm " + year;
    var date = document.getElementById("f-date");
    date.min = year + "-01-01";
    date.max = year + "-12-31";
    date.value = holiday ? holiday.date : "";
    document.getElementById("f-hname").value = holiday ? holiday.name : "";
    App.openDialog("holiday-dialog");
    date.focus();
  }

  /**
   * Kiểm tra và lưu ngày nghỉ.
   *
   * Vì sao: hạn đơn thư tính sau khi lưu sẽ bỏ qua ngày này; hạn đã tính trước đó giữ nguyên.
   *
   * Ngày ngoài năm đang chọn hoặc trùng một ngày nghỉ khác → báo lỗi. Ngày rơi vào thứ Bảy,
   * Chủ nhật vẫn lưu được (đã là ngày nghỉ) nhưng có nhắc trong thông báo.
   */
  function submitHoliday(e) {
    e.preventDefault();
    var form = e.target;
    clearErrors(form);
    var list = App.store.get().settings.holidays;
    var original = form.dataset.date;
    var date = document.getElementById("f-date").value;
    var name = document.getElementById("f-hname").value.trim();
    var invalid = [];
    if (!date) {
      setError("f-date", "Chọn ngày.");
      invalid.push("f-date");
    } else if (date.slice(0, 4) !== String(year)) {
      setError("f-date", "Ngày phải thuộc năm " + year + ".");
      invalid.push("f-date");
    } else if (
      date !== original &&
      list.some(function (h) {
        return h.date === date;
      })
    ) {
      setError("f-date", "Ngày này đã có trong danh sách.");
      invalid.push("f-date");
    }
    if (!name) {
      setError("f-hname", "Nhập tên ngày nghỉ.");
      invalid.push("f-hname");
    }
    if (invalid.length) {
      document.getElementById(invalid[0]).focus();
      return;
    }
    if (original) {
      var item = list.filter(function (h) {
        return h.date === original;
      })[0];
      item.date = date;
      item.name = name;
    } else {
      list.push({ date: date, name: name });
    }
    App.store.save();
    var weekday = new Date(Date.parse(date)).getUTCDay();
    App.toast(
      weekday === 0 || weekday === 6
        ? "Đã lưu. Ngày " +
            App.fmtDate(date) +
            " là " +
            App.weekday(date) +
            ", vốn đã là ngày nghỉ."
        : "Đã lưu ngày nghỉ " + App.fmtDate(date) + ".",
      weekday === 0 || weekday === 6 ? "info" : "success",
    );
    App.closeDialog("holiday-dialog");
    drawHolidays();
  }

  /** Mở hộp thoại sửa số ngày làm việc và ghi chú của một loại đơn thư. */
  function openRule(rule) {
    var form = document.getElementById("rule-form");
    form.reset();
    clearErrors(form);
    form.dataset.type = rule.type;
    document.getElementById("rule-title").textContent =
      "Hạn giải quyết: " + App.label("petitionType", rule.type);
    document.getElementById("f-days").value = rule.workingDays;
    document.getElementById("f-note").value = rule.note || "";
    App.openDialog("rule-dialog");
    document.getElementById("f-days").focus();
  }

  /**
   * Kiểm tra và lưu số ngày làm việc của một loại đơn thư.
   *
   * Số ngày phải là số nguyên từ 1 đến 365.
   */
  function submitRule(e) {
    e.preventDefault();
    var form = e.target;
    clearErrors(form);
    var raw = document.getElementById("f-days").value.trim();
    var days = Number(raw);
    if (!raw || !Number.isInteger(days) || days < 1 || days > 365) {
      setError("f-days", "Nhập số nguyên từ 1 đến 365.");
      document.getElementById("f-days").focus();
      return;
    }
    var rule = App.store.get().settings.petitionRules.filter(function (r) {
      return r.type === form.dataset.type;
    })[0];
    rule.workingDays = days;
    rule.note = document.getElementById("f-note").value.trim();
    App.store.save();
    App.toast("Đã lưu hạn giải quyết " + App.label("petitionType", rule.type).toLowerCase() + ".");
    App.closeDialog("rule-dialog");
    drawRules();
  }

  /** Dựng nội dung trang ngày nghỉ lễ và hạn giải quyết đơn thư. */
  function init() {
    year = App.store.get().settings.year || 2027;
    var years = yearChoices()
      .map(function (y) {
        return (
          '<option value="' +
          y +
          '"' +
          (Number(y) === year ? " selected" : "") +
          ">Năm " +
          y +
          "</option>"
        );
      })
      .join("");
    var closeBtn =
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      "</button>";
    document.getElementById("page").innerHTML =
      // Holidays
      '<section class="card card-flush" aria-labelledby="h-title">' +
      '<div class="card-header"><div><h2 class="section-title" id="h-title">Ngày nghỉ lễ, Tết</h2>' +
      '<p class="small muted">Ngày làm việc là thứ Hai đến thứ Sáu, trừ các ngày trong danh sách này. Quản trị viên nhập danh sách mỗi năm một lần, khi có thông báo nghỉ lễ của Nhà nước.</p></div>' +
      '<div class="actions"><span class="small muted tabular" id="h-count"></span>' +
      '<div class="settings-year"><label class="visually-hidden" for="h-year">Năm</label>' +
      '<select class="select" id="h-year">' +
      years +
      "</select></div>" +
      '<button type="button" class="btn" id="add-holiday">' +
      App.icon("plus") +
      "Thêm ngày nghỉ</button></div></div>" +
      '<div id="holiday-table"></div></section>' +
      // Petition deadlines
      '<section class="card card-flush" aria-labelledby="r-title">' +
      '<div class="card-header"><div><h2 class="section-title" id="r-title">Hạn giải quyết đơn thư</h2>' +
      '<p class="small muted">Số ngày làm việc tính từ ngày tiếp nhận. Đây là mức mặc định của xã, sửa được cho từng đơn thư. Đổi ở đây chỉ áp dụng cho đơn tiếp nhận sau đó; hạn của đơn đã tính không thay đổi.</p></div></div>' +
      '<div id="rule-table"></div></section>' +
      // Fixed conventions
      '<section class="card" aria-labelledby="c-title">' +
      '<div class="card-header"><div><h2 class="section-title" id="c-title">Quy ước cố định của hệ thống</h2>' +
      '<p class="small muted">Không sửa được trên màn hình này. Đề nghị Văn phòng xác nhận hai quy ước sau.</p></div></div>' +
      '<dl class="dl">' +
      "<dt>“Sắp đến hạn”</dt><dd>Nhiệm vụ chưa hoàn thành và còn từ 1 đến " +
      App.DUE_SOON_DAYS +
      " ngày lịch (kể cả thứ Bảy, Chủ nhật) trước hạn. Áp dụng như nhau cho mọi loại nhiệm vụ.</dd>" +
      "<dt>Lưu trữ dữ liệu</dt><dd>Dữ liệu được giữ 5 năm. Hệ thống không tự động xóa bất cứ dữ liệu nào.</dd>" +
      "</dl></section>" +
      // Holiday dialog
      '<dialog class="dialog dialog-sm" id="holiday-dialog" aria-labelledby="holiday-title"><form id="holiday-form" novalidate>' +
      '<div class="dialog-header"><h2 id="holiday-title">Thêm ngày nghỉ</h2>' +
      closeBtn +
      "</div>" +
      '<div class="dialog-body"><div class="form-grid settings-one-col">' +
      '<div class="field"><label for="f-date">Ngày <span class="req">*</span></label>' +
      '<input type="date" id="f-date" name="date" required><p class="error" id="f-date-err" hidden></p></div>' +
      '<div class="field"><label for="f-hname">Tên ngày nghỉ <span class="req">*</span></label>' +
      '<input id="f-hname" name="name" autocomplete="off" required placeholder="Ví dụ: Nghỉ Tết Nguyên đán…"><p class="error" id="f-hname-err" hidden></p></div>' +
      "</div></div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></div></form></dialog>' +
      // Rule dialog
      '<dialog class="dialog dialog-sm" id="rule-dialog" aria-labelledby="rule-title"><form id="rule-form" novalidate>' +
      '<div class="dialog-header"><h2 id="rule-title">Hạn giải quyết</h2>' +
      closeBtn +
      "</div>" +
      '<div class="dialog-body"><div class="form-grid settings-one-col">' +
      '<div class="field"><label for="f-days">Số ngày làm việc <span class="req">*</span></label>' +
      '<input type="number" id="f-days" name="workingDays" inputmode="numeric" min="1" max="365" step="1" required>' +
      '<p class="help">Hạn của đơn đã tiếp nhận không thay đổi.</p><p class="error" id="f-days-err" hidden></p></div>' +
      '<div class="field"><label for="f-note">Ghi chú</label>' +
      '<textarea id="f-note" name="note" rows="3"></textarea></div>' +
      "</div></div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></div></form></dialog>';

    document.getElementById("h-year").addEventListener("change", function (e) {
      year = Number(e.target.value);
      drawHolidays();
    });
    document.getElementById("add-holiday").addEventListener("click", function () {
      openHoliday(null);
    });
    document.getElementById("holiday-form").addEventListener("submit", submitHoliday);
    document.getElementById("rule-form").addEventListener("submit", submitRule);
    document.getElementById("holiday-table").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var list = App.store.get().settings.holidays;
      var h = list.filter(function (x) {
        return x.date === btn.dataset.date;
      })[0];
      if (!h) return;
      if (btn.dataset.act === "edit") {
        openHoliday(h);
        return;
      }
      App.confirm({
        title: "Xóa ngày nghỉ",
        message:
          "Xóa " +
          App.fmtDate(h.date) +
          " (" +
          h.name +
          ") khỏi danh sách? Ngày này sẽ được tính là ngày làm việc cho các hạn tính sau đó.",
        confirmLabel: "Xóa",
        danger: true,
      }).then(function (ok) {
        if (!ok) return;
        list.splice(list.indexOf(h), 1);
        App.store.save();
        App.toast("Đã xóa ngày nghỉ " + App.fmtDate(h.date) + ".");
        drawHolidays();
      });
    });
    document.getElementById("rule-table").addEventListener("click", function (e) {
      var btn = e.target.closest('button[data-act="edit-rule"]');
      if (!btn) return;
      var rule = App.store.get().settings.petitionRules.filter(function (r) {
        return r.type === btn.dataset.type;
      })[0];
      if (rule) openRule(rule);
    });
    drawHolidays();
    drawRules();
  }

  App.page(init);
})();
