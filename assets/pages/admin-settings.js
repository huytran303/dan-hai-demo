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
    document.getElementById("h-count").textContent = "(" + rows.length + ")";
    if (holidayTable) {
      holidayTable.update(rows);
      return;
    }
    holidayTable = App.renderTable(document.getElementById("holiday-table"), {
      caption: "Ngày nghỉ lễ",
      rows: rows,
      pageSize: 50,
      empty: { icon: "calendar", title: "Chưa nhập ngày nghỉ của năm này" },
      columns: [
        {
          key: "date",
          label: "Ngày",
          className: "nowrap",
          render: function (h) {
            return (
              '<time datetime="' + App.esc(h.date) + '">' + App.esc(App.fmtDate(h.date)) + "</time>"
            );
          },
        },
        { key: "name", label: "Tên ngày nghỉ" },
        {
          key: "",
          label: "Thao tác",
          className: "settings-act",
          render: function (h) {
            var d = App.esc(h.date);
            return (
              '<div class="actions"><button type="button" class="btn btn-sm btn-ghost" data-act="edit" data-date="' +
              d +
              '">' +
              App.icon("pencil") +
              "Sửa</button>" +
              '<button type="button" class="btn btn-sm btn-ghost" data-act="delete" data-date="' +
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
          render: function (r) {
            return App.esc(r.workingDays + " ngày làm việc");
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
          className: "settings-act",
          render: function (r) {
            return (
              '<button type="button" class="btn btn-sm btn-ghost" data-act="edit-rule" data-type="' +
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
  var RATE = 26200;

  /** Trả về số tiền đồng (làm tròn) và USD của một lượt gọi AI, dạng "1.944 đ" và "0,0742 USD". */
  function money(usd) {
    return {
      vnd: Math.round(usd * RATE).toLocaleString("vi-VN") + " đ",
      usd: usd.toLocaleString("vi-VN", { maximumFractionDigits: 4 }) + " USD",
    };
  }

  /** Trả về HTML ô chi phí: số đồng đậm, dòng USD nhỏ bên dưới. */
  function moneyCell(usd) {
    var m = money(usd);
    return "<strong>" + m.vnd + '</strong><div class="small muted">' + m.usd + "</div>";
  }

  /** Trả về HTML số token dạng "vào / ra". */
  function tokens(a, b) {
    return a.toLocaleString("vi-VN") + " / " + b.toLocaleString("vi-VN");
  }

  /** Trả về các lượt gọi AI, mới trước. */
  function aiCalls() {
    return (App.store.get().aiCalls || []).slice().sort(function (a, b) {
      return a.at < b.at ? 1 : -1;
    });
  }

  /** Trả về HTML chữ báo kết quả của một lượt gọi (lỗi tô đỏ, chữ như ứng dụng). */
  function resultText(r) {
    var errors = {
      truncated: "Văn bản quá dài, AI chưa đọc hết. Thử tách văn bản thành tệp nhỏ hơn.",
      unreadable: "Không đọc được chữ trong tệp (tệp trống hoặc hỏng).",
    };
    return r === "ok" ? "Thành công" : '<span class="settings-error">' + App.esc(errors[r] || r) + "</span>";
  }

  /**
   * Trả về HTML ba thẻ "Chi phí AI", "Theo tháng" và "Các lượt gọi AI" như ứng dụng, tính từ
   * các lượt gọi trong dữ liệu mẫu.
   */
  function aiCostHtml() {
    var calls = aiCalls();
    var month = App.TODAY.slice(0, 7);
    var yearKey = App.TODAY.slice(0, 4);
    var sum = function (list) {
      return list.reduce(function (n, c) {
        return n + c.usd;
      }, 0);
    };
    App.aiBudget(); // fills data.aiBudget from the seed on older saved data
    var assistant = App.store.get().aiBudget.assistantUsdByMonth;
    var assistantSum = function (prefix) {
      return Object.keys(assistant).reduce(function (n, k) {
        return k.indexOf(prefix) === 0 ? n + assistant[k] : n;
      }, 0);
    };
    var tiles = [
      ["Tháng này", sum(calls.filter(function (c) { return c.at.slice(0, 7) === month; })) + assistantSum(month)],
      ["Năm nay", sum(calls.filter(function (c) { return c.at.slice(0, 4) === yearKey; })) + assistantSum(yearKey)],
      ["Từ trước đến nay", sum(calls) + assistantSum("")],
    ];
    var months = {};
    calls.forEach(function (c) {
      var k = c.at.slice(0, 7);
      var m = months[k] || (months[k] = { runs: 0, docs: {}, tin: 0, tout: 0, usd: 0 });
      m.runs += 1;
      m.docs[c.documentId] = true;
      m.tin += c.tokensIn;
      m.tout += c.tokensOut;
      m.usd += c.usd;
    });
    Object.keys(assistant).forEach(function (k) {
      var m = months[k] || (months[k] = { runs: 0, docs: {}, tin: 0, tout: 0, usd: 0 });
      m.usd += assistant[k];
    });
    var monthRows = Object.keys(months)
      .sort()
      .reverse()
      .map(function (k) {
        var m = months[k];
        return (
          "<tr><td><strong>" +
          k.slice(5) +
          "/" +
          k.slice(0, 4) +
          "</strong></td><td>" +
          m.runs +
          "</td><td>" +
          Object.keys(m.docs).length +
          "</td><td>" +
          tokens(m.tin, m.tout) +
          "</td><td>" +
          moneyCell(m.usd) +
          "</td></tr>"
        );
      })
      .join("");
    var callRows = calls
      .map(function (c) {
        var doc = App.store.find("documents", c.documentId);
        return (
          '<tr><td class="nowrap">' +
          App.esc(App.fmtDateTime(c.at)) +
          "</td><td>" +
          App.esc(c.by) +
          '</td><td><a href="document-detail.html?id=' +
          encodeURIComponent(c.documentId) +
          '">' +
          App.esc(doc ? doc.number : c.documentId) +
          '</a><div class="small muted">' +
          App.esc(c.model) +
          "</div></td><td>" +
          tokens(c.tokensIn, c.tokensOut) +
          "</td><td>" +
          moneyCell(c.usd) +
          "</td><td>" +
          resultText(c.result) +
          "</td></tr>"
        );
      })
      .join("");
    var model = calls.length ? calls[0].model : "claude-opus-5-5";
    return (
      '<section class="card" aria-labelledby="ai-title"><div class="card-header"><h2 class="section-title" id="ai-title">Chi phí AI</h2></div>' +
      budgetHtml() +
      '<div class="ai-tiles">' +
      tiles
        .map(function (t) {
          var m = money(t[1]);
          return (
            '<div class="ai-tile"><span class="small muted">' +
            t[0] +
            '</span><strong class="tabular">' +
            m.vnd +
            '</strong><span class="small muted tabular">' +
            m.usd +
            "</span></div>"
          );
        })
        .join("") +
      '</div><p class="small muted">Chi phí gồm trích xuất và Trợ lý Đan Hải. Mô hình trích xuất: ' +
      App.esc(model) +
      '</p><p class="small muted">Số tiền là ước tính theo bảng giá ngày 03/11/2026 và tỷ giá 26.200 đồng một USD. Hóa đơn của nhà cung cấp mới là số chính thức.</p></section>' +
      '<section class="card card-flush" aria-labelledby="ai-month-title"><div class="card-header"><h2 class="section-title" id="ai-month-title">Theo tháng</h2></div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Tháng</th><th scope="col">Lượt đọc</th><th scope="col">Văn bản</th><th scope="col">Token (vào / ra)</th><th scope="col">Chi phí</th></tr></thead><tbody>' +
      monthRows +
      "</tbody></table></div></section>" +
      '<section class="card card-flush" aria-labelledby="ai-calls-title"><div class="card-header"><h2 class="section-title" id="ai-calls-title">Các lượt gọi AI <span class="muted tabular settings-count">(' +
      calls.length +
      ')</span></h2><button type="button" class="btn btn-sm" id="ai-export">' +
      App.icon("download") +
      "Xuất Excel</button></div>" +
      '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Thời gian</th><th scope="col">Người chạy</th><th scope="col">Văn bản</th><th scope="col">Token (vào / ra)</th><th scope="col">Chi phí</th><th scope="col">Kết quả</th></tr></thead><tbody>' +
      callRows +
      "</tbody></table></div></section>"
    );
  }

  /**
   * Trả về HTML phần "Hạn mức mỗi tháng": ô nhập, nút "Lưu" và thanh đã dùng của tháng (màu cảnh
   * báo từ 80%, màu nguy hiểm từ 100%).
   */
  function budgetHtml() {
    var b = App.aiBudget();
    var fmt = function (n) {
      return n.toLocaleString("vi-VN");
    };
    var level = b.percent >= 100 ? " is-danger" : b.percent >= 80 ? " is-warning" : "";
    return (
      '<div class="ai-budget" id="ai-budget"><form class="ai-budget-form" id="budget-form" novalidate>' +
      '<div class="field"><label for="f-budget">Hạn mức mỗi tháng (đ)</label>' +
      '<input id="f-budget" inputmode="numeric" autocomplete="off" value="' +
      (b.ceilingVnd === null ? "" : b.ceilingVnd) +
      '" aria-describedby="f-budget-help f-budget-err">' +
      '<p class="help" id="f-budget-help">Để trống nếu không giới hạn.</p><p class="error" id="f-budget-err" hidden></p></div>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></form>' +
      '<div class="ai-usage"><p class="tabular"><strong>Tháng ' +
      b.month +
      "</strong> — " +
      (b.ceilingVnd === null
        ? "đã dùng " + fmt(b.usedVnd) + " đ, không giới hạn"
        : fmt(b.usedVnd) + " / " + fmt(b.ceilingVnd) + " đ (" + b.percent + "%)") +
      "</p>" +
      (b.ceilingVnd === null
        ? ""
        : '<div class="progress ai-bar' + level + '" aria-hidden="true"><span style="width:' + Math.min(b.percent, 100) + '%"></span></div>') +
      (b.reached
        ? '<p class="small settings-error">Đã dùng hết hạn mức: trích xuất và Trợ lý Đan Hải tạm dừng đến ngày ' + b.resetsOn + ".</p>"
        : "") +
      '<p class="small muted">Hạn mức dùng chung cho cả cơ quan, gồm trích xuất và Trợ lý Đan Hải. Hệ thống kiểm tra trước mỗi lượt gọi, nên các lượt đang chạy khi chạm hạn mức vẫn được tính và tổng tháng có thể vượt hạn mức một ít.</p></div></div>'
    );
  }

  /** Lưu hạn mức: số nguyên từ 0 đến 1.000.000.000 đồng, để trống là không giới hạn. */
  function submitBudget(e) {
    e.preventDefault();
    var input = document.getElementById("f-budget");
    var raw = input.value.replace(/[.\s]/g, "");
    var err = document.getElementById("f-budget-err");
    var value = raw === "" ? null : Number(raw);
    if (value !== null && (!/^\d+$/.test(raw) || value > 1000000000)) {
      err.textContent = "Nhập số tiền là số nguyên từ 0 đến 1.000.000.000 đồng, hoặc để trống.";
      err.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    App.store.get().aiBudget.ceilingVnd = value;
    if (!App.store.save()) return;
    App.toast(value === null ? "Đã bỏ hạn mức AI." : "Đã lưu hạn mức AI.");
    var box = document.getElementById("ai-budget");
    box.insertAdjacentHTML("afterend", budgetHtml());
    box.remove();
    document.getElementById("budget-form").addEventListener("submit", submitBudget);
    document.getElementById("f-budget").focus();
  }

  /** Tải các lượt gọi AI ra tệp Excel (CSV). */
  function exportAiCalls() {
    App.downloadCsv(
      "chi-phi-ai-" + App.TODAY + ".csv",
      ["Thời gian", "Người chạy", "Văn bản", "Mô hình", "Token vào", "Token ra", "Chi phí (đồng)", "Chi phí (USD)", "Kết quả"],
      aiCalls().map(function (c) {
        var doc = App.store.find("documents", c.documentId);
        return [
          App.fmtDateTime(c.at),
          c.by,
          doc ? doc.number : c.documentId,
          c.model,
          c.tokensIn,
          c.tokensOut,
          Math.round(c.usd * RATE),
          c.usd,
          c.result === "ok" ? "Thành công" : c.result,
        ];
      }),
    );
  }

  /** Trả về HTML thẻ "Sao lưu dữ liệu", chữ lấy nguyên từ ứng dụng. */
  function backupHtml() {
    return (
      '<section class="card" aria-labelledby="bk-title"><div class="card-header"><h2 class="section-title" id="bk-title">Sao lưu dữ liệu</h2></div>' +
      '<div class="backup-body"><p>Tải về máy một bản sao toàn bộ dữ liệu của hệ thống, gồm cơ sở dữ liệu và mọi tệp đính kèm. Nếu máy chủ gặp sự cố, dữ liệu được khôi phục từ bản sao gần nhất.</p>' +
      "<p>Nên tải định kỳ, ví dụ vào chiều thứ Sáu hằng tuần, và giữ lại vài bản gần nhất trên ổ cứng của cơ quan.</p>" +
      '<p class="backup-warning">Bản sao lưu chứa toàn bộ dữ liệu, kể cả đơn thư và tài khoản. Chỉ lưu trên máy của cơ quan, không gửi qua Zalo hay thư điện tử.</p>' +
      '<div><button type="button" class="btn btn-primary" id="backup-btn">' +
      App.icon("download") +
      "Tải bản sao lưu</button></div>" +
      '<p class="small muted">Khi dữ liệu nhiều, trình duyệt có thể mất vài phút mới tải xong. Tệp tải về có tên dạng danhai-backup-năm-tháng-ngày.tar.</p></div></section>'
    );
  }

  function init() {
    year = App.store.get().settings.year || 2027;
    var years = yearChoices()
      .map(function (y) {
        return (
          '<option value="' +
          y +
          '"' +
          (Number(y) === year ? " selected" : "") +
          ">" +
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
      '<div class="card-header"><h2 class="section-title" id="h-title">Ngày nghỉ lễ, Tết <span class="muted tabular settings-count" id="h-count"></span></h2>' +
      '<div class="actions"><div class="settings-year"><label class="visually-hidden" for="h-year">Năm</label>' +
      '<select class="select" id="h-year">' +
      years +
      "</select></div>" +
      '<button type="button" class="btn" id="add-holiday">' +
      App.icon("plus") +
      "Thêm ngày nghỉ</button></div></div>" +
      '<p class="small muted settings-hint">Ngày làm việc là thứ Hai đến thứ Sáu, trừ các ngày trong danh sách này. Quản trị viên nhập danh sách mỗi năm một lần, khi có thông báo nghỉ lễ của Nhà nước.</p>' +
      '<div id="holiday-table"></div></section>' +
      // Petition deadlines
      '<section class="card card-flush" aria-labelledby="r-title">' +
      '<div class="card-header"><h2 class="section-title" id="r-title">Hạn giải quyết đơn thư</h2></div>' +
      '<p class="small muted settings-hint">Số ngày làm việc tính từ ngày tiếp nhận. Đây là mức mặc định của xã, sửa được cho từng đơn thư. Đổi ở đây chỉ áp dụng cho đơn tiếp nhận sau đó; hạn của đơn đã tính không thay đổi.</p>' +
      '<div id="rule-table"></div></section>' +
      aiCostHtml() +
      backupHtml() +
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

    document.getElementById("ai-export").addEventListener("click", exportAiCalls);
    document.getElementById("budget-form").addEventListener("submit", submitBudget);
    document.getElementById("backup-btn").addEventListener("click", function () {
      App.toast("Bản mẫu không có dữ liệu thật để sao lưu. Bản chính thức tải về tệp .tar.", "info");
    });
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
