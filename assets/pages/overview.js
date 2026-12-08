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
        className: "num",
        render: function (t) {
          return '<time datetime="' + esc(t.deadline) + '">' + App.fmtDate(t.deadline) + "</time>";
        },
      },
      {
        key: "days",
        label: "Số ngày",
        className: "num",
        render: function (t) {
          return esc(App.daysLeftText(t));
        },
      },
      {
        key: "status",
        label: "Trạng thái",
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
        '<a class="stat" href="tasks.html?status=' +
        s.key +
        '"><span class="stat-label stat-status ' +
        s.cls +
        '">' +
        App.icon(s.icon) +
        esc(s.label) +
        '</span><span class="stat-value">' +
        (counts[s.key] || 0) +
        '</span><span class="visually-hidden">nhiệm vụ, xem danh sách</span></a>'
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
   * Trả về HTML danh sách lịch công tác của một ngày, sắp theo giờ.
   *
   * Ngày không có lịch → dòng "Không có lịch công tác".
   */
  function dayAgenda(date, heading) {
    var entries = App.store
      .get()
      .schedule.filter(function (s) {
        return s.date === date;
      })
      .sort(function (a, b) {
        return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
      });
    var body = entries.length
      ? '<ul class="agenda">' +
        entries
          .map(function (s) {
            return (
              '<li><time class="agenda-time" datetime="' +
              esc(s.date + "T" + s.time) +
              '">' +
              esc(s.time) +
              (s.endTime ? "–" + esc(s.endTime) : "") +
              '</time><div class="agenda-body"><strong>' +
              esc(s.content) +
              "</strong>" +
              (s.place ? '<span class="muted small">Địa điểm: ' + esc(s.place) + "</span>" : "") +
              (s.chair ? '<span class="muted small">Chủ trì: ' + esc(s.chair) + "</span>" : "") +
              "</div></li>"
            );
          })
          .join("") +
        "</ul>"
      : '<p class="muted">Không có lịch công tác.</p>';
    return (
      '<section class="card"><div class="card-header"><h2 class="section-title">' +
      esc(heading) +
      ' <span class="muted tabular">' +
      esc(App.fmtDay(date)) +
      "</span></h2></div>" +
      body +
      "</section>"
    );
  }

  /**
   * Trả về HTML thẻ đề nghị gia hạn chờ duyệt, chỉ cho vai trò được duyệt (Văn phòng, quản trị).
   *
   * Vì sao: đánh dấu `data-requires="edit"` để cơ chế chung gỡ thẻ khi vai trò chỉ xem.
   *
   * Không có đề nghị nào → chuỗi rỗng (không hiện thẻ).
   */
  function extensionsHtml(tasks) {
    var pending = [];
    tasks.forEach(function (t) {
      (t.extensions || []).forEach(function (x) {
        if (x.status === "pending") pending.push({ task: t, ext: x });
      });
    });
    if (!pending.length) return "";
    return (
      '<section class="card" data-requires="edit" aria-labelledby="ext-title">' +
      '<div class="card-header"><h2 class="section-title" id="ext-title">Đề nghị gia hạn chờ duyệt <span class="muted tabular">(' +
      pending.length +
      ")</span></h2></div>" +
      '<ul class="ext-list">' +
      pending
        .map(function (p) {
          return (
            '<li><a href="task-detail.html?id=' +
            encodeURIComponent(p.task.id) +
            '">' +
            esc(p.task.content) +
            '</a><span class="muted small tabular">' +
            esc(App.unitName(p.task.leadUnitId)) +
            ". Hạn " +
            App.fmtDate(p.ext.previousDeadline) +
            " → đề nghị " +
            App.fmtDate(p.ext.newDeadline) +
            "</span></li>"
          );
        })
        .join("") +
      "</ul></section>"
    );
  }

  /**
   * Dựng trang tổng quan: số nhiệm vụ theo trạng thái, bảng quá hạn, bảng đến hạn và sắp đến
   * hạn, đề nghị gia hạn chờ duyệt (Văn phòng), lịch công tác hôm nay và ngày làm việc kế tiếp.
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
    // Ngày làm việc kế tiếp: bỏ qua thứ Bảy, Chủ nhật và ngày nghỉ lễ quản trị viên đã nhập.
    var nextDay = App.addWorkingDays(App.TODAY, 1);

    page.innerHTML =
      '<section aria-labelledby="stats-title"><h2 class="visually-hidden" id="stats-title">Số nhiệm vụ theo trạng thái</h2><div class="stats overview-stats">' +
      statsHtml(counts) +
      "</div></section>" +
      extensionsHtml(tasks) +
      tableCard("overdue-table", "Nhiệm vụ quá hạn", overdue.length, "tasks.html?status=overdue") +
      tableCard(
        "due-table",
        "Đến hạn hôm nay và trong " + App.DUE_SOON_DAYS + " ngày tới",
        dueSoon.length,
        "tasks.html?status=dueToday,dueSoon",
      ) +
      '<div class="grid">' +
      dayAgenda(App.TODAY, "Lịch hôm nay") +
      dayAgenda(nextDay, "Ngày làm việc tiếp theo") +
      "</div>" +
      '<p><a href="schedule.html">Xem lịch công tác cả tuần</a></p>';

    App.renderTable(document.getElementById("overdue-table"), {
      columns: taskColumns(),
      rows: overdue,
      pageSize: 10,
      caption: "Nhiệm vụ quá hạn",
      empty: {
        icon: "circle-check",
        title: "Không có nhiệm vụ quá hạn",
        text: "Mọi nhiệm vụ có hạn đều đang trong thời hạn hoặc đã hoàn thành.",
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
