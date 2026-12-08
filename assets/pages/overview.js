/* Page script of overview.html. */
(function () {
  "use strict";

  var esc = App.esc;

  /** Sắp hai nhiệm vụ theo hạn tăng dần, cùng hạn thì theo nội dung. */
  function byDeadline(a, b) {
    if (a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1;
    return a.content.localeCompare(b.content, "vi");
  }

  /**
   * Trả về các cột chung của hai bảng nhiệm vụ trên trang tổng quan.
   *
   * Nội dung là liên kết sang trang chi tiết; hạn và số ngày dùng chữ số đều cột.
   */
  function taskColumns() {
    return [
      {
        key: "content",
        label: "Nội dung",
        render: function (t) {
          return (
            '<a href="task-detail.html?id=' +
            encodeURIComponent(t.id) +
            '">' +
            esc(t.content) +
            "</a>"
          );
        },
      },
      {
        key: "lead",
        label: "Đơn vị chủ trì",
        render: function (t) {
          return esc(App.unitName(t.leadUnitId) || "Chưa xác định");
        },
      },
      {
        key: "deadline",
        label: "Hạn",
        className: "center nowrap",
        render: function (t) {
          return '<time datetime="' + esc(t.deadline) + '">' + App.fmtDate(t.deadline) + "</time>";
        },
      },
      {
        key: "days",
        label: "Số ngày",
        className: "center nowrap",
        render: function (t) {
          return esc(App.daysLeftText(t));
        },
      },
      {
        key: "status",
        label: "Trạng thái",
        className: "center nowrap",
        render: function (t) {
          return App.statusBadge(App.getTaskStatus(t));
        },
      },
    ];
  }

  /**
   * Trả về HTML hàng số đếm theo bảy trạng thái, mỗi ô dẫn tới danh sách nhiệm vụ đã lọc.
   *
   * Vì sao: nhãn trạng thái là biểu tượng và chữ theo màu trạng thái, không dùng huy hiệu dạng
   * viên thuốc vì nhãn dài bị xuống dòng trong ô hẹp.
   *
   * @param counts - Số nhiệm vụ theo khóa trạng thái.
   */
  function statsHtml(counts) {
    return App.STATUSES.map(function (s) {
      return (
        '<a class="stat stat-row" href="tasks.html?status=' +
        s.key +
        '"><span class="stat-icon ' +
        s.cls +
        '">' +
        App.icon(s.icon) +
        '</span><span class="stat-text"><span class="stat-label">' +
        esc(s.label) +
        '</span><span class="stat-value">' +
        (counts[s.key] || 0) +
        '</span></span><span class="visually-hidden">nhiệm vụ, xem danh sách</span></a>'
      );
    }).join("");
  }

  /**
   * Trả về HTML một thẻ bảng có tiêu đề, số dòng và liên kết "Xem trong danh sách".
   *
   * @param id - `id` của vùng chứa bảng bên trong thẻ.
   * @param href - Trang danh sách nhiệm vụ đã lọc.
   */
  function tableCard(id, title, count, href) {
    return (
      '<section class="card card-flush" aria-labelledby="' +
      id +
      '-title"><div class="card-header"><h2 class="section-title" id="' +
      id +
      '-title">' +
      esc(title) +
      ' <span class="muted tabular">(' +
      count +
      ')</span></h2><a href="' +
      href +
      '">Xem trong danh sách nhiệm vụ</a></div><div id="' +
      id +
      '"></div></section>'
    );
  }

  /**
   * Trả về HTML thẻ "Lịch hôm nay": các mục lịch của ngày demo, sắp theo giờ (mục cả ngày lên đầu),
   * kèm liên kết sang lịch cả tuần như trong ứng dụng.
   *
   * Hôm nay không có lịch → dòng "Hôm nay chưa có lịch công tác."
   */
  function todayAgenda() {
    var date = App.TODAY;
    var entries = App.store
      .get()
      .schedule.filter(function (s) {
        return s.date === date;
      })
      .sort(function (a, b) {
        var x = a.time || "";
        var y = b.time || "";
        return x < y ? -1 : x > y ? 1 : 0;
      });
    var body = entries.length
      ? '<ul class="agenda">' +
        entries
          .map(function (s) {
            return (
              '<li><span class="agenda-time tabular">' +
              esc(s.time || "Cả ngày") +
              '</span><div class="agenda-body"><strong>' +
              esc(s.content) +
              "</strong>" +
              (s.place ? '<span class="muted small">Địa điểm: ' + esc(s.place) + "</span>" : "") +
              (s.chair ? '<span class="muted small">Chủ trì: ' + esc(s.chair) + "</span>" : "") +
              (s.participants
                ? '<span class="muted small">Thành phần: ' + esc(s.participants) + "</span>"
                : "") +
              "</div></li>"
            );
          })
          .join("") +
        "</ul>"
      : '<p class="muted">Hôm nay chưa có lịch công tác.</p>';
    return (
      '<section class="card"><div class="card-header"><h2 class="section-title">Lịch hôm nay ' +
      '<span class="muted tabular" style="font-weight:400">' +
      esc(App.fmtDate(date)) +
      '</span></h2><a href="schedule.html">Xem lịch công tác cả tuần</a></div>' +
      body +
      "</section>"
    );
  }

  /**
   * Dựng trang tổng quan như ứng dụng: số nhiệm vụ theo trạng thái, bảng quá hạn, bảng đến hạn và
   * sắp đến hạn, lịch công tác hôm nay.
   *
   * Vì sao: trạng thái suy ra từ `App.getTaskStatus` tại ngày demo, nên số liệu luôn khớp với
   * danh sách nhiệm vụ và đổi ngay khi trang khác nộp sản phẩm hoặc gia hạn.
   *
   * Không có việc quá hạn hoặc sắp đến hạn → trạng thái rỗng thay cho bảng trống.
   */
  function init() {
    var page = document.getElementById("page");
    var tasks = App.store.get().tasks;
    var counts = {};
    var overdue = [];
    var dueSoon = [];
    tasks.forEach(function (t) {
      var st = App.getTaskStatus(t);
      counts[st] = (counts[st] || 0) + 1;
      if (st === "overdue") overdue.push(t);
      else if (st === "dueToday" || st === "dueSoon") dueSoon.push(t);
    });
    overdue.sort(byDeadline);
    dueSoon.sort(byDeadline);

    page.innerHTML =
      '<section aria-labelledby="stats-title"><h2 class="visually-hidden" id="stats-title">Số nhiệm vụ theo trạng thái</h2><div class="stats overview-stats">' +
      statsHtml(counts) +
      "</div></section>" +
      tableCard("overdue-table", "Nhiệm vụ quá hạn", overdue.length, "tasks.html?status=overdue") +
      tableCard(
        "due-table",
        "Đến hạn hôm nay và trong " + App.DUE_SOON_DAYS + " ngày tới",
        dueSoon.length,
        "tasks.html?status=dueToday,dueSoon",
      ) +
      todayAgenda();

    App.renderTable(document.getElementById("overdue-table"), {
      columns: taskColumns(),
      rows: overdue,
      pageSize: 10,
      caption: "Nhiệm vụ quá hạn",
      empty: {
        icon: "circle-check",
        title: "Không có nhiệm vụ quá hạn",
      },
    });
    App.renderTable(document.getElementById("due-table"), {
      columns: taskColumns(),
      rows: dueSoon,
      pageSize: 10,
      caption: "Nhiệm vụ đến hạn và sắp đến hạn",
      empty: {
        icon: "circle-check",
        title: "Không có nhiệm vụ đến hạn",
        text: "Không có nhiệm vụ nào hết hạn trong " + App.DUE_SOON_DAYS + " ngày tới.",
      },
    });
  }

  App.page(init);
})();
