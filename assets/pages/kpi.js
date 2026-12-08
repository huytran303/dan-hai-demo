/* Page script of kpi.html. */
(function () {
  "use strict";

  var GROUPS = { unit: "Đơn vị", person: "Cá nhân", partyCell: "Chi bộ" };
  var KINDS = { month: "Tháng", quarter: "Quý", half: "6 tháng", year: "Năm" };
  var PERIOD_COUNT = { month: 12, quarter: 4, half: 2, year: 1 };
  var SORTS = {
    list: "Theo danh sách đơn vị",
    name: "Theo tên (A–Z)",
    assigned: "Số việc được giao (nhiều trước)",
    overdue: "Số việc quá hạn (nhiều trước)",
    open: "Số việc đang thực hiện (nhiều trước)",
    rate: "Tỷ lệ đúng hạn (thấp trước)",
  };

  var state = {};
  var year = 2027;

  /**
   * Trả về tỷ lệ đúng hạn (0–100, làm tròn) của một dòng thống kê.
   *
   * Vì sao: mẫu số chỉ gồm việc đã xong hoặc đã quá hạn; việc chưa đến hạn chưa thể đúng hay
   * trễ nên không kéo tỷ lệ xuống.
   *
   * Mẫu số bằng 0 → `null` (hiển thị gạch ngang).
   */
  function rate(row) {
    var base = row.onTime + row.late + row.overdue;
    return base ? Math.round((row.onTime / base) * 100) : null;
  }

  /**
   * Đọc trạng thái bộ lọc từ URL, giá trị lạ thay bằng mặc định (quý chứa ngày demo).
   *
   * Vì sao: URL giữ bộ lọc để gửi đường dẫn cho người khác xem cùng một bảng.
   */
  function readState() {
    var q = App.query;
    var kind = KINDS[q("kind")] ? q("kind") : "quarter";
    var month = Number(App.TODAY.slice(5, 7));
    var fallback = {
      month: month,
      quarter: Math.ceil(month / 3),
      half: month > 6 ? 2 : 1,
      year: 1,
    };
    var period = Number(q("period"));
    state = {
      group: GROUPS[q("group")] ? q("group") : "unit",
      kind: kind,
      period: period >= 1 && period <= PERIOD_COUNT[kind] ? period : fallback[kind],
      unitKind: App.LABELS.unitKind[q("unitKind")] ? q("unitKind") : "",
      sort: SORTS[q("sort")] ? q("sort") : "list",
    };
  }

  /** Ghi trạng thái bộ lọc lên URL mà không tạo mục lịch sử mới. */
  function writeState() {
    var p = new URLSearchParams();
    p.set("group", state.group);
    p.set("kind", state.kind);
    if (state.kind !== "year") p.set("period", state.period);
    if (state.group === "unit" && state.unitKind) p.set("unitKind", state.unitKind);
    if (state.sort !== "list") p.set("sort", state.sort);
    history.replaceState(null, "", "?" + p.toString());
  }

  /** Trả về HTML các `<option>` từ một bảng khóa → nhãn, đánh dấu khóa đang chọn. */
  function options(map, selected) {
    return Object.keys(map)
      .map(function (k) {
        return (
          '<option value="' +
          App.esc(k) +
          '"' +
          (String(k) === String(selected) ? " selected" : "") +
          ">" +
          App.esc(map[k]) +
          "</option>"
        );
      })
      .join("");
  }

  /** Trả về bảng số kỳ → nhãn kỳ (ví dụ 1 → "Quý I/2027") cho loại kỳ đang chọn. */
  function periodLabels(kind) {
    var map = {};
    for (var i = 1; i <= PERIOD_COUNT[kind]; i += 1) map[i] = App.periodRange(kind, year, i).label;
    return map;
  }

  /**
   * Tính thống kê cho lựa chọn hiện tại và sắp xếp các dòng.
   *
   * Vì sao: mặc định giữ thứ tự danh sách đơn vị (không xếp hạng); `App.kpi` sắp theo tên nên
   * phải sắp lại theo vị trí đơn vị trong danh sách. Cá nhân không có thứ tự danh sách → theo
   * tên.
   *
   * @returns `{ range, rows, total }` của `App.kpi`, `range` là kỳ đang chọn.
   */
  function compute() {
    var data = App.store.get();
    var range = App.periodRange(state.kind, year, state.period);
    var tasks = data.tasks;
    if (state.group === "unit" && state.unitKind) {
      tasks = tasks.filter(function (t) {
        var u = App.store.find("units", t.leadUnitId);
        return u && u.kind === state.unitKind;
      });
    }
    var result = App.kpi(tasks, { groupBy: state.group, start: range.start, end: range.end });
    var order = {};
    data.units.forEach(function (u, i) {
      order[u.id] = i;
    });
    var rows = result.rows.slice();
    var byList = function (a, b) {
      return state.group === "person"
        ? a.name.localeCompare(b.name, "vi")
        : order[a.key] - order[b.key];
    };
    rows.sort(function (a, b) {
      if (state.sort === "name") return a.name.localeCompare(b.name, "vi");
      if (state.sort === "rate") {
        var ra = rate(a);
        var rb = rate(b);
        if (ra === rb) return byList(a, b);
        if (ra === null) return 1;
        if (rb === null) return -1;
        return ra - rb;
      }
      if (state.sort !== "list" && b[state.sort] !== a[state.sort]) {
        return b[state.sort] - a[state.sort];
      }
      return byList(a, b);
    });
    return { range: range, rows: rows, total: result.total };
  }

  /**
   * Trả về HTML một ô số: số lớn hơn 0 là liên kết sang danh sách nhiệm vụ đã lọc.
   *
   * Vì sao: liên kết mang đơn vị (hoặc người), trạng thái và khoảng hạn của kỳ, để danh sách
   * nhiệm vụ hiện đúng những việc đã đếm.
   *
   * @param status - Khóa trạng thái cho `tasks.html`; rỗng → mọi trạng thái.
   * @param what - Tên cột, dùng trong nhãn cho trình đọc màn hình.
   */
  function numLink(row, value, status, what, range) {
    if (!value) return '<span class="muted">0</span>';
    var p = new URLSearchParams();
    p.set(state.group === "person" ? "person" : "unit", row.key);
    if (status) p.set("status", status);
    p.set("from", range.start);
    p.set("to", range.end);
    return (
      '<a href="tasks.html?' +
      App.esc(p.toString()) +
      '" aria-label="' +
      App.esc(value + " việc " + what + " của " + row.name + ", xem danh sách") +
      '">' +
      value +
      "</a>"
    );
  }

  /** Trả về HTML ô tỷ lệ đúng hạn: phần trăm và thanh mảnh, hoặc gạch ngang khi mẫu số bằng 0. */
  function rateCell(row) {
    var r = rate(row);
    if (r === null) return '<span class="muted" aria-label="Chưa có việc đến hạn">–</span>';
    return (
      '<span class="kpi-rate"><span>' +
      r +
      '%</span><span class="progress" aria-hidden="true"><span style="width:' +
      r +
      '%"></span></span></span>'
    );
  }

  /** Vẽ lại hàng tổng, bảng và chú thích theo lựa chọn hiện tại. */
  function render() {
    writeState();
    var res = compute();
    var range = res.range;
    var nameLabel = GROUPS[state.group];
    document.getElementById("kpi-heading").textContent =
      range.label + " (hạn từ " + App.fmtDate(range.start) + " đến " + App.fmtDate(range.end) + ")";
    var t = res.total;
    document.getElementById("kpi-totals").innerHTML = [
      ["Được giao", t.assigned],
      ["Hoàn thành đúng hạn", t.onTime],
      ["Hoàn thành trễ hạn", t.late],
      ["Quá hạn", t.overdue],
    ]
      .map(function (s) {
        return (
          '<div class="stat"><span class="stat-label">' +
          App.esc(s[0]) +
          '</span><span class="stat-value">' +
          s[1] +
          "</span></div>"
        );
      })
      .join("");
    var columns = [
      {
        key: "name",
        label: nameLabel,
        render: function (row) {
          var u = state.group === "person" ? null : App.store.find("units", row.key);
          return (
            App.esc(row.name) +
            (u && u.retired ? ' <span class="muted small">(ngừng sử dụng)</span>' : "")
          );
        },
      },
      {
        key: "assigned",
        label: "Được giao",
        className: "num",
        render: function (row) {
          return numLink(row, row.assigned, "", "được giao", range);
        },
      },
      {
        key: "onTime",
        label: "Hoàn thành đúng hạn",
        className: "num",
        render: function (row) {
          return numLink(row, row.onTime, "done", "hoàn thành đúng hạn", range);
        },
      },
      {
        key: "late",
        label: "Hoàn thành trễ hạn",
        className: "num",
        render: function (row) {
          return numLink(row, row.late, "doneLate", "hoàn thành trễ hạn", range);
        },
      },
      {
        key: "overdue",
        label: "Quá hạn",
        className: "num",
        render: function (row) {
          return numLink(row, row.overdue, "overdue", "quá hạn", range);
        },
      },
      {
        key: "open",
        label: "Đang thực hiện",
        className: "num",
        render: function (row) {
          return numLink(row, row.open, "open", "đang thực hiện", range);
        },
      },
      { key: "rate", label: "Tỷ lệ đúng hạn", className: "num", render: rateCell },
    ];
    var empty = {
      icon: "chart-column",
      title: "Không có nhiệm vụ nào có hạn trong " + range.label,
      text:
        state.group === "person"
          ? "Hoặc các nhiệm vụ trong kỳ chưa ghi tên người phụ trách."
          : "Chọn kỳ khác hoặc bỏ bớt bộ lọc.",
    };
    // renderTable giữ cấu hình cột lúc dựng, nên mỗi lần đổi lựa chọn dựng lại trên phần tử mới.
    var old = document.getElementById("kpi-table");
    var container = old.cloneNode(false);
    old.replaceWith(container);
    App.renderTable(container, {
      columns: columns,
      rows: res.rows,
      pageSize: 100,
      // Bảng số giữ dạng bảng trên điện thoại (cuộn ngang trong khung) để còn so được các cột.
      stack: false,
      caption: "Thống kê đúng hạn theo " + nameLabel.toLowerCase() + ", " + range.label,
      empty: empty,
    });
    document.getElementById("kpi-person-note").hidden = state.group !== "person";
    document.getElementById("f-unit-kind").hidden = state.group !== "unit";
    document.getElementById("f-period").hidden = state.kind === "year";
  }

  /** Trả về các dòng CSV (tên, các số, tỷ lệ) kèm dòng tổng cộng. */
  function csvRows(rows, total) {
    return rows.concat([total]).map(function (r) {
      var v = rate(r);
      return [r.name, r.assigned, r.onTime, r.late, r.overdue, r.open, v === null ? "" : v + "%"];
    });
  }

  /** Trả về tên cột CSV, cột đầu là tên nhóm. */
  function csvHeaders(first) {
    return [
      first,
      "Được giao",
      "Hoàn thành đúng hạn",
      "Hoàn thành trễ hạn",
      "Quá hạn",
      "Đang thực hiện",
      "Tỷ lệ đúng hạn",
    ];
  }

  /** Bỏ dấu và khoảng trắng để dùng nhãn kỳ trong tên tệp, ví dụ "Quý I/2027" → "quy-i-2027". */
  function slug(text) {
    return String(text)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  /** Tải bảng đang xem (đúng nhóm, kỳ, bộ lọc, thứ tự) dưới dạng tệp mở được bằng Excel. */
  function exportTable() {
    var res = compute();
    var name = "thong-ke-dung-han_" + slug(GROUPS[state.group]) + "_" + slug(res.range.label);
    App.downloadCsv(name + ".csv", csvHeaders(GROUPS[state.group]), csvRows(res.rows, res.total));
  }

  /**
   * Tải báo cáo KPI quý: thống kê theo mọi đơn vị (đủ ba loại) trong quý đã chọn, theo thứ tự
   * danh sách đơn vị, có dòng tổng cộng.
   *
   * Vì sao: đây là báo cáo định kỳ duy nhất khách hàng nêu; chưa có mẫu nên xuất bảng thống kê
   * quý cho đến khi nhận được mẫu.
   */
  function exportQuarter(quarter) {
    var range = App.periodRange("quarter", year, quarter);
    var res = App.kpi(App.store.get().tasks, {
      groupBy: "unit",
      start: range.start,
      end: range.end,
    });
    var order = {};
    App.store.get().units.forEach(function (u, i) {
      order[u.id] = i;
    });
    var rows = res.rows.slice().sort(function (a, b) {
      return order[a.key] - order[b.key];
    });
    var headers = csvHeaders("Đơn vị");
    headers.splice(1, 0, "Loại đơn vị");
    var body = csvRows(rows, res.total).map(function (r, i) {
      var u = rows[i] ? App.store.find("units", rows[i].key) : null;
      r.splice(1, 0, u ? App.label("unitKind", u.kind) : "");
      return r;
    });
    App.downloadCsv("bao-cao-kpi_" + slug(range.label) + ".csv", headers, body);
  }

  /** Dựng nội dung trang thống kê đúng hạn. */
  function init() {
    year = App.store.get().settings.year || 2027;
    readState();
    var unitKinds = { "": "Tất cả loại đơn vị" };
    Object.keys(App.LABELS.unitKind).forEach(function (k) {
      unitKinds[k] = App.LABELS.unitKind[k];
    });
    var page = document.getElementById("page");
    page.innerHTML =
      '<div class="page-header"><div>' +
      "<p>Chỉ đếm số việc được giao, hoàn thành đúng hạn, hoàn thành trễ và quá hạn. Không chấm điểm, không xếp hạng.</p></div>" +
      '<div class="actions">' +
      '<button type="button" class="btn" data-dialog-open="quarter-dialog">' +
      App.icon("file-spreadsheet") +
      "Báo cáo KPI quý</button>" +
      '<button type="button" class="btn btn-primary" id="kpi-export">' +
      App.icon("download") +
      "Xuất Excel</button></div></div>" +
      '<div class="toolbar" role="search" aria-label="Chọn nhóm và kỳ thống kê">' +
      '<div class="field"><label for="kpi-group">Thống kê theo</label><select class="select" id="kpi-group">' +
      options(GROUPS, state.group) +
      "</select></div>" +
      '<div class="field"><label for="kpi-kind">Loại kỳ</label><select class="select" id="kpi-kind">' +
      options(KINDS, state.kind) +
      "</select></div>" +
      '<div class="field" id="f-period"><label for="kpi-period">Kỳ</label><select class="select" id="kpi-period">' +
      options(periodLabels(state.kind), state.period) +
      "</select></div>" +
      '<div class="field" id="f-unit-kind"><label for="kpi-unit-kind">Loại đơn vị</label><select class="select" id="kpi-unit-kind">' +
      options(unitKinds, state.unitKind) +
      "</select></div>" +
      '<div class="field"><label for="kpi-sort">Sắp xếp</label><select class="select" id="kpi-sort">' +
      options(SORTS, state.sort) +
      "</select></div></div>" +
      '<section aria-labelledby="kpi-heading" class="kpi-section">' +
      '<h2 class="section-title" id="kpi-heading"></h2>' +
      '<div class="stats" id="kpi-totals"></div></section>' +
      '<div class="card card-flush" id="kpi-table"></div>' +
      '<div class="kpi-notes small muted">' +
      "<p>Tỷ lệ đúng hạn = Hoàn thành đúng hạn ÷ (Hoàn thành đúng hạn + Hoàn thành trễ hạn + Quá hạn). Việc chưa đến hạn không tính vào mẫu số; không có việc nào đã đến hạn thì hiện “–”.</p>" +
      "<p>Một việc thuộc kỳ khi hạn của việc nằm trong kỳ. Việc không thời hạn không vào thống kê. Chỉ tính đơn vị chủ trì, không tính đơn vị phối hợp.</p>" +
      '<p id="kpi-person-note">Thống kê theo cá nhân chỉ gồm những việc có ghi tên người phụ trách; việc chỉ giao cho đơn vị không có trong bảng này.</p>' +
      "</div>" +
      '<dialog class="dialog dialog-sm" id="quarter-dialog" aria-labelledby="quarter-title">' +
      '<form id="quarter-form">' +
      '<div class="dialog-header"><h2 id="quarter-title">Báo cáo KPI quý</h2>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      "</button></div>" +
      '<div class="dialog-body"><div class="field"><label for="quarter-pick">Quý</label>' +
      '<select class="select" id="quarter-pick">' +
      options(periodLabels("quarter"), Math.ceil(Number(App.TODAY.slice(5, 7)) / 3)) +
      "</select>" +
      '<p class="help">Báo cáo định kỳ: thống kê đúng hạn của tất cả đơn vị trong quý, có dòng tổng cộng. Dùng bảng này cho đến khi Văn phòng gửi mẫu báo cáo riêng.</p></div></div>' +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">' +
      App.icon("download") +
      "Tải báo cáo</button></div></form></dialog>";

    var periodSel = document.getElementById("kpi-period");
    document.getElementById("kpi-group").addEventListener("change", function (e) {
      state.group = e.target.value;
      render();
    });
    document.getElementById("kpi-kind").addEventListener("change", function (e) {
      // Đổi loại kỳ: chọn kỳ chứa ngày demo của loại mới.
      var month = Number(App.TODAY.slice(5, 7));
      state.kind = e.target.value;
      state.period = {
        month: month,
        quarter: Math.ceil(month / 3),
        half: month > 6 ? 2 : 1,
        year: 1,
      }[state.kind];
      periodSel.innerHTML = options(periodLabels(state.kind), state.period);
      App.refreshSelect(periodSel);
      render();
    });
    periodSel.addEventListener("change", function (e) {
      state.period = Number(e.target.value);
      render();
    });
    document.getElementById("kpi-unit-kind").addEventListener("change", function (e) {
      state.unitKind = e.target.value;
      render();
    });
    document.getElementById("kpi-sort").addEventListener("change", function (e) {
      state.sort = e.target.value;
      render();
    });
    document.getElementById("kpi-export").addEventListener("click", exportTable);
    document
      .querySelector('[data-dialog-open="quarter-dialog"]')
      .addEventListener("click", function () {
        // Mở hộp thoại với quý đang xem (hoặc quý chứa tháng đang xem).
        var q =
          state.kind === "quarter"
            ? state.period
            : state.kind === "month"
              ? Math.ceil(state.period / 3)
              : null;
        if (q) {
          var pick = document.getElementById("quarter-pick");
          pick.value = String(q);
          App.refreshSelect(pick);
        }
      });
    document.getElementById("quarter-form").addEventListener("submit", function (e) {
      e.preventDefault();
      exportQuarter(Number(document.getElementById("quarter-pick").value));
      App.closeDialog("quarter-dialog");
    });
    render();
  }

  App.page(init);
})();
