/* Page script of tasks.html: the main working list of tasks (flow 4 entry). */
(function () {
  "use strict";

  var esc = App.esc;
  var KEYS = ["q", "status", "unit", "person", "docType", "from", "to"];
  var STATUS_KEYS = App.STATUSES.map(function (s) {
    return s.key;
  });
  // Thứ tự nhóm khi sắp xếp: việc còn hạn theo hạn gần nhất, rồi không thời hạn, rồi đã xong.
  var RANK = { open: 0, noDeadline: 1, closed: 2 };

  /** Đọc bộ lọc từ URL (`?status=overdue&unit=u05`…); trạng thái lạ bị bỏ qua. */
  function readFilters() {
    var f = {};
    KEYS.forEach(function (k) {
      f[k] = App.query(k) || "";
    });
    if (!statusSet(f.status)) f.status = "";
    return f;
  }

  /**
   * Trả về danh sách khóa trạng thái của giá trị lọc, hoặc `null` nếu giá trị không hợp lệ.
   *
   * Vì sao: trang tổng quan và thống kê gửi một khóa, nhiều khóa cách nhau bằng dấu phẩy
   * (`dueToday,dueSoon`), hoặc `open` (chưa xong và chưa quá hạn).
   *
   * Chuỗi rỗng → mảng rỗng (không lọc). Có khóa lạ → `null`.
   */
  function statusSet(value) {
    if (!value) return [];
    var keys = [];
    var ok = value.split(",").every(function (k) {
      if (k === "open") {
        keys.push("dueToday", "dueSoon", "inProgress");
        return true;
      }
      keys.push(k);
      return STATUS_KEYS.indexOf(k) >= 0;
    });
    return ok ? keys : null;
  }

  /** Trả về nhãn của một giá trị lọc trạng thái nhiều khóa, ví dụ "Đến hạn, Sắp đến hạn". */
  function statusSetLabel(value) {
    if (value === "open") return "Chưa xong, chưa quá hạn";
    return value
      .split(",")
      .map(function (k) {
        return k === "open" ? "Chưa xong, chưa quá hạn" : App.statusInfo(k).label;
      })
      .join(", ");
  }

  /** Ghi bộ lọc lên URL không tải lại trang, để trang tổng quan và người dùng gửi được liên kết. */
  function writeFilters(f) {
    var params = new URLSearchParams();
    KEYS.forEach(function (k) {
      if (f[k]) params.set(k, f[k]);
    });
    var qs = params.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
  }

  /** Trả về khóa loại nguồn của nhiệm vụ: loại văn bản, `program`, hoặc `none`. */
  function sourceKind(t) {
    if (t.documentId) {
      var d = App.store.find("documents", t.documentId);
      return d ? d.type : "none";
    }
    return t.programItemId ? "program" : "none";
  }

  /**
   * Lọc nhiệm vụ theo mọi điều kiện, trừ trạng thái nếu `skipStatus`.
   *
   * Vì sao: số đếm trên các nút trạng thái nhanh tính theo các bộ lọc khác đang áp dụng.
   *
   * Có lọc theo khoảng hạn → việc không thời hạn bị loại.
   */
  function filterTasks(f, skipStatus) {
    var q = TaskCommon.fold(f.q.trim());
    var statuses = statusSet(f.status) || [];
    return App.store.get().tasks.filter(function (t) {
      if (!skipStatus && statuses.length && statuses.indexOf(App.getTaskStatus(t)) < 0) {
        return false;
      }
      if (f.unit && t.leadUnitId !== f.unit) return false;
      if (f.person && t.assignee !== f.person) return false;
      if (f.docType && sourceKind(t) !== f.docType) return false;
      if ((f.from || f.to) && !t.deadline) return false;
      if (f.from && t.deadline < f.from) return false;
      if (f.to && t.deadline > f.to) return false;
      if (q) {
        var d = t.documentId ? App.store.find("documents", t.documentId) : null;
        var hay = [t.content, d ? d.number : "", App.unitName(t.leadUnitId), t.assignee].join(" ");
        if (TaskCommon.fold(hay).indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  /**
   * Sắp nhiệm vụ: việc chưa xong có hạn theo hạn tăng dần (quá hạn lên đầu), rồi việc không thời
   * hạn, cuối cùng việc đã xong theo hạn mới nhất trước.
   */
  function sortTasks(list) {
    var group = function (t) {
      if (t.completedAt) return RANK.closed;
      return t.deadline ? RANK.open : RANK.noDeadline;
    };
    return list.slice().sort(function (a, b) {
      var ga = group(a);
      var gb = group(b);
      if (ga !== gb) return ga - gb;
      var da = a.deadline || "";
      var db = b.deadline || "";
      if (da === db) return a.content.localeCompare(b.content, "vi");
      return ga === RANK.closed ? (da < db ? 1 : -1) : da < db ? -1 : 1;
    });
  }

  /**
   * Trả về danh sách tên người phụ trách khác nhau, sắp theo tiếng Việt.
   *
   * @param extra - Tên lấy từ URL; được thêm vào nếu không có nhiệm vụ nào mang tên này, để ô
   *   chọn vẫn hiện đúng bộ lọc đang áp dụng.
   */
  function people(extra) {
    var seen = {};
    if (extra) seen[extra] = true;
    App.store.get().tasks.forEach(function (t) {
      if (t.assignee) seen[t.assignee] = true;
    });
    return Object.keys(seen).sort(function (a, b) {
      return a.localeCompare(b, "vi");
    });
  }

  /** Trả về HTML `<option>` từ danh sách `[value, label]`, chọn sẵn `selected`. */
  function options(pairs, selected) {
    return pairs
      .map(function (p) {
        return (
          '<option value="' +
          esc(p[0]) +
          '"' +
          (p[0] === selected ? " selected" : "") +
          ">" +
          esc(p[1]) +
          "</option>"
        );
      })
      .join("");
  }

  /** Dựng trang danh sách nhiệm vụ: bộ lọc, nút trạng thái nhanh, bảng, xuất Excel, thêm mới. */
  function init() {
    var f = readFilters();
    var page = document.getElementById("page");
    var sourcePairs = [["", "Tất cả"]]
      .concat(
        Object.keys(App.LABELS.docType).map(function (k) {
          return [k, App.label("docType", k)];
        }),
      )
      .concat([
        ["program", "Chương trình công tác năm"],
        ["none", "Nhiệm vụ độc lập"],
      ]);

    page.innerHTML =
      '<div class="page-header"><p>Mọi nhiệm vụ đang theo dõi. Lọc theo trạng thái, đơn vị, người phụ trách, nguồn giao và thời hạn; liên kết trên thanh địa chỉ giữ nguyên bộ lọc.</p>' +
      '<div class="actions"><button type="button" class="btn" id="export">' +
      App.icon("download") +
      "Xuất Excel</button>" +
      '<button type="button" class="btn btn-primary" id="add-task" data-requires="edit">' +
      App.icon("plus") +
      "Thêm nhiệm vụ</button></div></div>" +
      '<form class="toolbar" id="task-filters" role="search">' +
      '<div class="field field-grow"><label for="f-q">Tìm kiếm</label><input type="search" id="f-q" placeholder="Nội dung, số văn bản, đơn vị, người phụ trách" value="' +
      esc(f.q) +
      '"></div>' +
      '<div class="field"><label for="f-status">Trạng thái</label><select class="select" id="f-status">' +
      options(
        [["", "Tất cả"]].concat(
          App.STATUSES.map(function (s) {
            return [s.key, s.label];
          }),
          [["open", statusSetLabel("open")]],
          // Giá trị nhiều khóa từ liên kết ngoài được giữ thành một lựa chọn riêng.
          f.status && f.status.indexOf(",") >= 0 ? [[f.status, statusSetLabel(f.status)]] : [],
        ),
        f.status,
      ) +
      "</select></div>" +
      '<div class="field"><label for="f-unit">Đơn vị chủ trì</label><select class="select" id="f-unit">' +
      App.unitOptions(f.unit, { placeholder: "Tất cả" }) +
      "</select></div>" +
      '<div class="field"><label for="f-person">Người phụ trách</label><select class="select" id="f-person">' +
      options(
        [["", "Tất cả"]].concat(
          people(f.person).map(function (p) {
            return [p, p];
          }),
        ),
        f.person,
      ) +
      "</select></div>" +
      '<div class="field"><label for="f-docType">Nguồn giao</label><select class="select" id="f-docType">' +
      options(sourcePairs, f.docType) +
      "</select></div>" +
      '<div class="field"><label for="f-from">Hạn từ ngày</label><input type="date" id="f-from" value="' +
      esc(f.from) +
      '"></div>' +
      '<div class="field"><label for="f-to">Đến ngày</label><input type="date" id="f-to" value="' +
      esc(f.to) +
      '"></div>' +
      '<div class="actions"><button type="reset" class="btn">Xóa bộ lọc</button></div>' +
      "</form>" +
      '<div class="status-chips" id="chips" role="group" aria-label="Lọc nhanh theo trạng thái"></div>' +
      '<section class="card card-flush" aria-labelledby="task-count"><div class="card-header"><h2 class="section-title tabular" id="task-count"></h2><span class="small muted">Sắp theo hạn, việc quá hạn lên đầu</span></div><div id="task-table"></div></section>';
    App.upgradeSelects(page);

    var rows = [];
    var table = App.renderTable(document.getElementById("task-table"), {
      caption: "Danh sách nhiệm vụ",
      rows: [],
      columns: columns(),
      empty: {
        title: "Không có nhiệm vụ nào phù hợp",
        text: "Thử bỏ bớt điều kiện lọc.",
        action: '<button type="button" class="btn" data-clear>Xóa bộ lọc</button>',
      },
    });

    var form = document.getElementById("task-filters");

    /** Áp bộ lọc hiện tại: cập nhật URL, nút trạng thái nhanh, tiêu đề đếm và bảng. */
    function apply() {
      writeFilters(f);
      var base = filterTasks(f, true);
      var count = {};
      base.forEach(function (t) {
        var s = App.getTaskStatus(t);
        count[s] = (count[s] || 0) + 1;
      });
      document.getElementById("chips").innerHTML =
        chip("", "Tất cả", base.length, f.status === "") +
        App.STATUSES.map(function (s) {
          return chip(s.key, s.label, count[s.key] || 0, f.status === s.key, s);
        }).join("");
      rows = sortTasks(filterTasks(f, false));
      document.getElementById("task-count").textContent = rows.length + " nhiệm vụ";
      table.update(rows);
    }

    /** Đọc lại giá trị các ô lọc vào `f` rồi áp dụng. */
    function readForm() {
      KEYS.forEach(function (k) {
        f[k] = document.getElementById("f-" + k).value;
      });
      apply();
    }

    /** Đặt trạng thái lọc từ nút lọc nhanh và đồng bộ ô chọn trạng thái. */
    function setStatus(key) {
      var sel = document.getElementById("f-status");
      sel.value = key;
      App.refreshSelect(sel);
      readForm();
    }

    /** Xóa mọi bộ lọc. */
    function clearAll() {
      form.reset();
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
    });
    form.addEventListener("input", readForm);
    form.addEventListener("change", readForm);
    form.addEventListener("reset", function () {
      setTimeout(function () {
        form.querySelectorAll("select.select").forEach(function (sel) {
          sel.selectedIndex = 0;
          App.refreshSelect(sel);
        });
        form.querySelectorAll("input").forEach(function (i) {
          i.value = "";
        });
        readForm();
      });
    });
    document.getElementById("chips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-status]");
      if (b) setStatus(b.dataset.status);
    });
    document.getElementById("task-table").addEventListener("click", function (e) {
      if (e.target.closest("[data-clear]")) clearAll();
    });
    document.getElementById("export").addEventListener("click", function () {
      exportRows(rows);
    });
    var add = document.getElementById("add-task");
    if (add) {
      add.addEventListener("click", function () {
        TaskCommon.openTaskDialog({
          onSaved: function (task) {
            apply();
            App.toast("Đã thêm nhiệm vụ. Mở nhiệm vụ để cập nhật tiến độ.", "info");
            return task;
          },
        });
      });
    }
    apply();
  }

  /** Trả về HTML một nút lọc nhanh theo trạng thái, có số đếm. */
  function chip(key, label, n, on, status) {
    return (
      '<button type="button" class="badge status-chip' +
      (status ? " " + status.cls : "") +
      '" data-status="' +
      key +
      '" aria-pressed="' +
      on +
      '">' +
      (status ? App.icon(status.icon) : "") +
      esc(label) +
      ' <span class="tabular">' +
      n +
      "</span></button>"
    );
  }

  /** Trả về định nghĩa các cột của bảng nhiệm vụ. */
  function columns() {
    return [
      {
        label: "Nội dung",
        className: "col-wide",
        render: function (t) {
          return (
            '<a href="task-detail.html?id=' +
            encodeURIComponent(t.id) +
            '">' +
            esc(t.content) +
            "</a>" +
            (t.assignee ? '<div class="small muted">' + esc(t.assignee) + "</div>" : "")
          );
        },
      },
      {
        label: "Văn bản",
        className: "nowrap",
        render: function (t) {
          var d = t.documentId ? App.store.find("documents", t.documentId) : null;
          if (d) {
            return (
              '<a href="document-detail.html?id=' +
              encodeURIComponent(d.id) +
              '">' +
              esc(d.number) +
              "</a>"
            );
          }
          return '<span class="muted">' + (t.programItemId ? "Chương trình năm" : "–") + "</span>";
        },
      },
      {
        label: "Đơn vị chủ trì",
        render: function (t) {
          return esc(App.unitName(t.leadUnitId));
        },
      },
      {
        label: "Hạn",
        className: "num",
        render: function (t) {
          return t.deadline ? esc(App.fmtDate(t.deadline)) : '<span class="muted">Không</span>';
        },
      },
      {
        label: "Thời gian",
        className: "num",
        render: function (t) {
          return esc(App.daysLeftText(t));
        },
      },
      {
        label: "Trạng thái",
        render: function (t) {
          return App.statusBadge(App.getTaskStatus(t));
        },
      },
      {
        label: "Tiến độ",
        className: "num",
        render: function (t) {
          return TaskCommon.progressOf(t) + "%";
        },
      },
      {
        label: "Gia hạn",
        className: "num",
        render: function (t) {
          var n = TaskCommon.approvedExtensions(t);
          return n ? n + " lần" : "";
        },
      },
    ];
  }

  /** Tải xuống các dòng đang lọc dưới dạng CSV mở được bằng Excel. */
  function exportRows(rows) {
    if (!rows.length) {
      App.toast("Không có nhiệm vụ nào để xuất.", "info");
      return;
    }
    App.downloadCsv(
      "nhiem-vu-" + App.TODAY + ".csv",
      [
        "Nội dung",
        "Văn bản",
        "Loại văn bản",
        "Đơn vị chủ trì",
        "Đơn vị phối hợp",
        "Người phụ trách",
        "Ngày giao",
        "Hạn",
        "Trạng thái",
        "Thời gian",
        "Tiến độ (%)",
        "Số lần gia hạn",
        "Ngày hoàn thành",
      ],
      rows.map(function (t) {
        var d = t.documentId ? App.store.find("documents", t.documentId) : null;
        return [
          t.content,
          d ? d.number : "",
          d ? App.label("docType", d.type) : t.programItemId ? "Chương trình công tác năm" : "",
          App.unitName(t.leadUnitId),
          App.unitNames(t.coordinatingUnitIds),
          t.assignee,
          App.fmtDate(t.assignedDate),
          t.deadline ? App.fmtDate(t.deadline) : "Không thời hạn",
          App.statusInfo(App.getTaskStatus(t)).label,
          App.daysLeftText(t),
          TaskCommon.progressOf(t),
          TaskCommon.approvedExtensions(t),
          App.fmtDate(t.completedAt),
        ];
      }),
    );
  }

  App.page(init);
})();
