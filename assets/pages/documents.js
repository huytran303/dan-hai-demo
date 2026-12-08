/* Page script of documents.html: the document register. */
(function () {
  "use strict";

  var esc = App.esc;
  var TYPES = ["all"].concat(Object.keys(App.LABELS.docType));

  var fold = TaskCommon.fold;

  /** Đọc bộ lọc từ URL; loại văn bản lạ → tab "Tất cả". */
  function readFilters() {
    var type = App.query("type") || "all";
    return {
      type: TYPES.indexOf(type) >= 0 ? type : "all",
      q: App.query("q") || "",
      direction: App.query("direction") || "",
    };
  }

  /**
   * Ghi bộ lọc hiện tại lên URL (không tải lại trang) để gửi được liên kết đã lọc.
   *
   * Giá trị rỗng và tab "Tất cả" không ghi lên URL.
   */
  function writeFilters(f) {
    var params = new URLSearchParams();
    Object.keys(f).forEach(function (k) {
      if (f[k] && !(k === "type" && f[k] === "all")) params.set(k, f[k]);
    });
    var qs = params.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
  }

  /**
   * Lọc văn bản theo mọi điều kiện trừ loại, rồi sắp theo ngày ban hành mới nhất trước.
   *
   * Vì sao: số đếm trên các tab phải phản ánh tìm kiếm và bộ lọc đang áp dụng.
   */
  function filterBase(f) {
    var q = fold(f.q.trim());
    return App.store
      .get()
      .documents.filter(function (d) {
        if (f.direction && d.direction !== f.direction) return false;
        if (q && fold([d.number, d.summary, d.issuingBody, d.signer].join(" ")).indexOf(q) < 0)
          return false;
        return true;
      })
      .sort(function (a, b) {
        return a.issueDate < b.issueDate ? 1 : a.issueDate > b.issueDate ? -1 : 0;
      });
  }

  /** Trả về `{ total, done }` số nhiệm vụ tách từ mỗi văn bản, theo mã văn bản. */
  function taskCounts() {
    var map = {};
    App.store.get().tasks.forEach(function (t) {
      if (!t.documentId) return;
      var c = map[t.documentId] || (map[t.documentId] = { total: 0, done: 0 });
      c.total += 1;
      if (t.completedAt) c.done += 1;
    });
    return map;
  }

  /** Dựng nội dung trang sổ văn bản: tab theo loại, bộ lọc, bảng, phân trang. */
  function init() {
    var f = readFilters();
    var page = document.getElementById("page");
    page.innerHTML =
      '<div class="page-header"><div class="actions"><a class="btn btn-primary" href="document-new.html" data-requires="edit">' +
      App.icon("plus") +
      "Nhập văn bản</a></div></div>" +
      '<div class="tabs" id="doc-tabs" aria-label="Loại văn bản">' +
      TYPES.map(function (t) {
        return (
          '<button class="tab" data-tab="' +
          t +
          '" aria-selected="' +
          (t === f.type) +
          '">' +
          esc(t === "all" ? "Tất cả" : App.label("docType", t)) +
          "</button>"
        );
      }).join("") +
      "</div>" +
      '<form class="filter-card doc-filters" id="doc-filters" role="search">' +
      '<div class="field"><label for="f-q">Tìm kiếm</label><input type="search" id="f-q" value="' +
      esc(f.q) +
      '"></div>' +
      '<div class="field"><label for="f-direction">Văn bản đến, đi</label><select class="select" id="f-direction">' +
      '<option value="">Tất cả</option><option value="incoming">Văn bản đến</option><option value="issued">Văn bản đi</option></select></div>' +
      App.filterActions("inline") +
      "</form>" +
      '<section class="card card-flush" aria-labelledby="doc-count"><div class="card-header"><h2 class="section-title" id="doc-count"></h2></div><div id="doc-table"></div></section>';

    var dirSel = document.getElementById("f-direction");
    dirSel.value = f.direction;
    App.upgradeSelects(page);

    var counts = taskCounts();
    var table = App.renderTable(document.getElementById("doc-table"), {
      caption: "Sổ văn bản",
      rows: [],
      columns: [
        {
          label: "Số, ký hiệu",
          render: function (d) {
            return (
              '<a href="document-detail.html?id=' +
              encodeURIComponent(d.id) +
              '">' +
              esc(d.number) +
              "</a>"
            );
          },
          className: "nowrap",
        },
        {
          label: "Ngày ban hành",
          className: "center nowrap",
          render: function (d) {
            return esc(App.fmtDate(d.issueDate));
          },
        },
        {
          label: "Cơ quan ban hành",
          render: function (d) {
            return esc(d.issuingBody);
          },
        },
        {
          label: "Loại",
          className: "center",
          render: function (d) {
            return (
              esc(App.label("docType", d.type)) +
              '<div class="small muted">' +
              esc(App.label("direction", d.direction)) +
              "</div>"
            );
          },
        },
        {
          label: "Trích yếu",
          className: "col-summary",
          render: function (d) {
            return esc(d.summary);
          },
        },
        {
          label: "Nhiệm vụ",
          className: "center nowrap",
          render: function (d) {
            var c = counts[d.id];
            return String(c ? c.total : 0);
          },
        },
      ],
      empty: { icon: "search", title: "Không có dữ liệu phù hợp" },
    });

    /** Đọc lại bộ lọc, cập nhật số đếm trên tab, bảng và URL. */
    function apply() {
      writeFilters(f);
      var base = filterBase(f);
      var rows =
        f.type === "all"
          ? base
          : base.filter(function (d) {
              return d.type === f.type;
            });
      document.getElementById("doc-count").textContent = rows.length + " văn bản";
      table.update(rows);
    }

    App.tabs(document.getElementById("doc-tabs"), function (key) {
      f.type = key;
      apply();
    });
    var form = document.getElementById("doc-filters");
    /** Đọc lại các ô lọc rồi áp dụng (khi bấm "Lọc" hoặc "Bỏ lọc", như ứng dụng). */
    function readForm() {
      f.q = document.getElementById("f-q").value;
      f.direction = dirSel.value;
      apply();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      readForm();
    });
    form.addEventListener("reset", function () {
      setTimeout(function () {
        App.refreshSelect(dirSel);
        readForm();
      });
    });
    apply();
  }

  App.page(init);
})();
