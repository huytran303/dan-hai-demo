/* Page script of program.html: the 2027 annual work program (flow 6). */
(function () {
  "use strict";

  var esc = App.esc;
  var ROMAN = ["I", "II", "III", "IV"];

  // Page state; `view` is mirrored in the URL (?view=quarter) so a reload keeps it.
  var state = { view: "month", unit: "", search: "" };
  var editingId = null; // null → the item dialog adds a new item
  var removingId = null;
  var taskItemId = null;

  /** Trả về dữ liệu chương trình công tác trong kho (sửa trực tiếp rồi `App.store.save`). */
  function program() {
    return App.store.get().program;
  }

  /**
   * Chuẩn hóa chuỗi để tìm không phân biệt dấu và hoa thường.
   *
   * Vì sao: `app.js` có hàm này nhưng không xuất ra `App`; người dùng hay gõ không dấu.
   */
  function fold(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /** Trả về nhãn quý, ví dụ "Quý II/2027". */
  function quarterLabel(q) {
    return "Quý " + ROMAN[q - 1] + "/" + program().year;
  }

  /**
   * Trả về nhãn thời gian thực hiện của một mục, ví dụ "Tháng 5/2027" hoặc "Quý III/2027".
   *
   * Mục không gắn tháng → nhãn quý.
   */
  function periodText(item) {
    return item.month ? "Tháng " + item.month + "/" + program().year : quarterLabel(item.quarter);
  }

  /**
   * Trả về khoảng ngày `{ start, end }` của kỳ thực hiện một mục (tháng, hoặc cả quý khi mục
   * không gắn tháng).
   */
  function itemRange(item) {
    return item.month
      ? App.periodRange("month", program().year, item.month)
      : App.periodRange("quarter", program().year, item.quarter);
  }

  /**
   * Chọn ngày gợi ý cho lịch công tác trong kỳ của một mục.
   *
   * Vì sao: gợi ý ngày làm việc gần nhất từ hôm nay nếu kỳ chưa qua, để lịch không rơi vào quá
   * khứ hay cuối tuần; kỳ đã qua → ngày đầu kỳ (người dùng tự sửa).
   */
  function suggestScheduleDate(item) {
    var r = itemRange(item);
    if (r.end < App.TODAY) return r.start;
    var d = r.start < App.TODAY ? App.TODAY : r.start;
    while (!App.isWorkingDay(d) && d < r.end) d = App.addDays(d, 1);
    return d;
  }

  /** Trả về các nhiệm vụ đã tạo từ một mục chương trình. */
  function tasksOf(itemId) {
    return App.store.get().tasks.filter(function (t) {
      return t.programItemId === itemId;
    });
  }

  /**
   * Trả về các mục lịch công tác đã tạo từ một mục chương trình.
   *
   * Vì sao: trang lịch lưu `programItemId` khi được mở bằng tham số `program`; mục lịch không
   * có trường này thì không đếm.
   */
  function scheduleOf(itemId) {
    return (App.store.get().schedule || []).filter(function (s) {
      return s.programItemId === itemId;
    });
  }

  /** Trả về lịch sử điều chỉnh của một mục (hoặc cả chương trình khi `itemId` rỗng), mới nhất trước. */
  function amendmentsOf(itemId) {
    return program()
      .amendments.filter(function (a) {
        return !itemId || a.itemId === itemId;
      })
      .sort(function (a, b) {
        return a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
      });
  }

  /* ---------------------------------------------------------------- */
  /* List                                                             */
  /* ---------------------------------------------------------------- */

  /** Lọc các mục theo đơn vị chủ trì và chuỗi tìm (nội dung, ghi chú, tên đơn vị). */
  function filteredItems() {
    var q = fold(state.search.trim());
    return program().items.filter(function (item) {
      if (state.unit && item.leadUnitId !== state.unit) return false;
      if (!q) return true;
      return (
        fold(item.content + " " + item.note + " " + App.unitName(item.leadUnitId)).indexOf(q) >= 0
      );
    });
  }

  /**
   * Chia các mục thành nhóm theo kỳ của chế độ xem hiện tại, theo thứ tự thời gian.
   *
   * Xem theo tháng: mục chỉ gắn quý đứng thành nhóm "Trong quý" sau tháng cuối của quý đó.
   *
   * @returns Mảng `{ key, label, current, items }`, không có nhóm rỗng.
   */
  function groupItems(items) {
    var year = program().year;
    var todayMonth = Number(App.TODAY.slice(5, 7));
    var todayQuarter = Math.ceil(todayMonth / 3);
    var groups = [];
    for (var q = 1; q <= 4; q += 1) {
      var inQuarter = items.filter(function (i) {
        return i.quarter === q;
      });
      if (state.view === "quarter") {
        groups.push({
          key: "q" + q,
          label: App.periodRange("quarter", year, q).label,
          current: q === todayQuarter,
          items: inQuarter,
        });
        continue;
      }
      for (var m = (q - 1) * 3 + 1; m <= q * 3; m += 1) {
        groups.push({
          key: "m" + m,
          label: App.periodRange("month", year, m).label,
          current: m === todayMonth,
          items: inQuarter.filter(function (i) {
            return i.month === m;
          }),
        });
      }
      groups.push({
        key: "q" + q + "-none",
        label: "Trong " + quarterLabel(q) + " (chưa định tháng)",
        current: false,
        items: inQuarter.filter(function (i) {
          return !i.month;
        }),
      });
    }
    return groups.filter(function (g) {
      return g.items.length;
    });
  }

  /** Trả về HTML ô nội dung: nội dung mục kèm nhãn "Đã điều chỉnh", "Bổ sung", "Đã bỏ". */
  function contentCell(item) {
    var amends = amendmentsOf(item.id);
    var marks = "";
    if (item.withdrawn) marks += '<span class="badge">' + App.icon("x") + "Đã bỏ</span>";
    if (
      amends.some(function (a) {
        return a.action === "add";
      })
    ) {
      marks += '<span class="badge">' + App.icon("plus") + "Bổ sung giữa năm</span>";
    }
    if (
      amends.some(function (a) {
        return a.action === "edit";
      })
    ) {
      marks += '<span class="badge">' + App.icon("pencil") + "Đã điều chỉnh</span>";
    }
    return (
      '<div class="' +
      (item.withdrawn ? "item-withdrawn" : "") +
      '">' +
      esc(item.content) +
      "</div>" +
      (state.view === "quarter"
        ? '<div class="muted small">' + esc(periodText(item)) + "</div>"
        : "") +
      (marks ? '<div class="item-marks">' + marks + "</div>" : "")
    );
  }

  /** Trả về HTML ô "Đã tạo": số nhiệm vụ và lịch đã tạo từ mục, bấm để xem danh sách. */
  function createdCell(item) {
    var nt = tasksOf(item.id).length;
    var ns = scheduleOf(item.id).length;
    var text = nt + " nhiệm vụ<br>" + ns + " lịch";
    if (!nt && !ns) return '<span class="muted">' + text + "</span>";
    return (
      '<button type="button" class="link-btn tabular" data-links="' +
      esc(item.id) +
      '">' +
      text +
      "</button>"
    );
  }

  /** Trả về HTML các nút thao tác của một mục; nút ghi có `data-requires="edit"`. */
  function actionsCell(item) {
    var id = esc(item.id);
    var write = item.withdrawn
      ? ""
      : '<button type="button" class="btn btn-sm" data-requires="edit" data-create-task="' +
        id +
        '">' +
        App.icon("plus") +
        "Tạo nhiệm vụ</button>" +
        '<button type="button" class="btn btn-sm" data-requires="edit" data-create-schedule="' +
        id +
        '">' +
        App.icon("calendar-plus") +
        "Tạo lịch</button>" +
        '<button type="button" class="btn btn-sm btn-icon" data-requires="edit" title="Điều chỉnh" aria-label="Điều chỉnh" data-edit="' +
        id +
        '">' +
        App.icon("pencil") +
        "</button>" +
        '<button type="button" class="btn btn-sm btn-icon" data-requires="edit" title="Bỏ mục" aria-label="Bỏ mục" data-remove="' +
        id +
        '">' +
        App.icon("trash-2") +
        "</button>";
    return (
      '<div class="actions item-actions">' +
      write +
      '<button type="button" class="btn btn-sm btn-icon" title="Lịch sử điều chỉnh" aria-label="Lịch sử điều chỉnh" data-history="' +
      id +
      '">' +
      App.icon("history") +
      "</button></div>"
    );
  }

  var COLUMNS = [
    { key: "content", label: "Nội dung", render: contentCell, className: "col-content" },
    {
      key: "lead",
      label: "Đơn vị chủ trì",
      className: "col-unit",
      render: function (item) {
        var coord = App.unitNames(item.coordinatingUnitIds);
        return (
          esc(App.unitName(item.leadUnitId)) +
          (coord ? '<div class="muted small">Phối hợp: ' + esc(coord) + "</div>" : "")
        );
      },
    },
    {
      key: "note",
      label: "Sản phẩm, ghi chú",
      render: function (item) {
        return esc(item.note);
      },
      className: "col-note",
    },
    { key: "created", label: "Đã tạo", render: createdCell, className: "col-created" },
    { key: "actions", label: "", render: actionsCell, className: "col-actions" },
  ];

  /** Vẽ lại các nhóm kỳ theo bộ lọc và chế độ xem hiện tại. */
  function render() {
    var items = filteredItems();
    var groups = groupItems(items);
    var host = document.getElementById("groups");
    var active = items.filter(function (i) {
      return !i.withdrawn;
    }).length;
    document.getElementById("result-count").textContent =
      items.length === program().items.length && !state.unit && !state.search
        ? program().items.length + " mục, " + active + " mục đang thực hiện."
        : "Tìm thấy " + items.length + " mục.";
    if (!groups.length) {
      host.innerHTML =
        '<div class="card">' +
        App.emptyState({
          title: "Không có mục nào phù hợp",
          text: "Thử bỏ bớt điều kiện lọc hoặc tìm với từ khác.",
          action: '<button type="button" class="btn" data-clear-filters>Xóa lọc</button>',
        }) +
        "</div>";
      return;
    }
    host.innerHTML = groups
      .map(function (g) {
        return (
          '<section class="card card-flush" aria-labelledby="g-' +
          g.key +
          '"><div class="card-header"><h2 class="section-title" id="g-' +
          g.key +
          '">' +
          esc(g.label) +
          (g.current ? ' <span class="badge">Kỳ hiện tại</span>' : "") +
          '</h2><span class="muted small tabular">' +
          g.items.length +
          ' mục</span></div><div data-group="' +
          g.key +
          '"></div></section>'
        );
      })
      .join("");
    groups.forEach(function (g) {
      App.renderTable(host.querySelector('[data-group="' + g.key + '"]'), {
        columns: COLUMNS,
        rows: g.items,
        pageSize: 100,
        caption: "Các mục " + g.label,
      });
    });
  }

  /** Ghi chế độ xem vào URL (không tải lại trang) để tải lại hoặc gửi liên kết vẫn giữ. */
  function syncUrl() {
    var url = new URL(window.location.href);
    if (state.view === "quarter") url.searchParams.set("view", "quarter");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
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
   * Kiểm tra các ô bắt buộc còn trống; hiện lỗi cạnh từng ô và đưa tiêu điểm tới ô đầu tiên.
   *
   * @param extra - Danh sách `[control, message]` lỗi nghiệp vụ thêm (đã kiểm ở nơi gọi).
   * @returns `true` khi không có lỗi.
   */
  function validate(form, extra) {
    clearErrors(form);
    var errors = [];
    form.querySelectorAll("[required]").forEach(function (el) {
      if (!String(el.value).trim()) errors.push([el, "Vui lòng nhập mục này."]);
    });
    (extra || []).forEach(function (e) {
      if (
        e &&
        !errors.some(function (x) {
          return x[0] === e[0];
        })
      )
        errors.push(e);
    });
    // Keep the on-screen order so focus goes to the first invalid field from the top.
    errors.sort(function (a, b) {
      return a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    errors.forEach(function (e) {
      setError(e[0], e[1]);
    });
    if (errors.length) {
      var first = errors[0][0];
      (first._cs ? first._cs.trigger : first).focus();
    }
    return !errors.length;
  }

  /** Đổ danh sách tháng của quý đang chọn vào ô "Tháng" (kèm lựa chọn "Cả quý"). */
  function fillMonths(quarter, selected) {
    var sel = document.getElementById("i-month");
    var html = '<option value="">Cả quý (chưa định tháng)</option>';
    for (var m = (quarter - 1) * 3 + 1; m <= quarter * 3; m += 1) {
      html +=
        '<option value="' +
        m +
        '"' +
        (m === selected ? " selected" : "") +
        ">Tháng " +
        m +
        "</option>";
    }
    sel.innerHTML = html;
    App.refreshSelect(sel);
  }

  /**
   * Mở hộp thoại điều chỉnh một mục, hoặc bổ sung mục mới khi `itemId` rỗng.
   *
   * Mục mới mặc định ở quý hiện tại, không gắn tháng.
   */
  function openItemDialog(itemId) {
    var item = itemId
      ? program().items.filter(function (i) {
          return i.id === itemId;
        })[0]
      : null;
    if (itemId && !item) return;
    editingId = item ? item.id : null;
    var form = document.getElementById("item-form");
    form.reset();
    clearErrors(form);
    var quarter = item ? item.quarter : Math.ceil(Number(App.TODAY.slice(5, 7)) / 3);
    document.getElementById("item-dialog-title").textContent = item
      ? "Điều chỉnh mục"
      : "Bổ sung mục vào chương trình";
    document.getElementById("item-submit").textContent = item ? "Lưu điều chỉnh" : "Bổ sung mục";
    document.querySelector('label[for="i-reason"]').firstChild.textContent = item
      ? "Lý do điều chỉnh "
      : "Lý do bổ sung ";
    form.content.value = item ? item.content : "";
    form.quarter.value = String(quarter);
    App.refreshSelect(form.quarter);
    fillMonths(quarter, item ? item.month : null);
    var unit = document.getElementById("i-unit");
    unit.innerHTML = App.unitOptions(item ? item.leadUnitId : "", { placeholder: "Chọn đơn vị…" });
    App.refreshSelect(unit);
    form.note.value = item ? item.note : "";
    App.openDialog("item-dialog");
  }

  /**
   * Lưu hộp thoại mục: bổ sung mục mới, hoặc ghi từng thay đổi (nội dung, thời gian, đơn vị
   * chủ trì, ghi chú) thành một dòng lịch sử có người, thời điểm và lý do.
   *
   * Không có gì thay đổi → báo lỗi ở ô nội dung, không ghi lịch sử rỗng.
   */
  function saveItem(e) {
    e.preventDefault();
    var form = e.target;
    var next = {
      content: form.content.value.trim(),
      quarter: Number(form.quarter.value),
      month: form.month.value ? Number(form.month.value) : null,
      leadUnitId: form.leadUnitId.value,
      note: form.note.value.trim(),
    };
    var reason = form.reason.value.trim();
    var item = editingId
      ? program().items.filter(function (i) {
          return i.id === editingId;
        })[0]
      : null;
    var changes = [];
    if (item) {
      if (item.content !== next.content) changes.push(["Đổi nội dung", item.content, next.content]);
      if (item.quarter !== next.quarter || item.month !== next.month)
        changes.push(["Đổi thời gian thực hiện", periodText(item), periodText(next)]);
      if (item.leadUnitId !== next.leadUnitId)
        changes.push([
          "Đổi đơn vị chủ trì",
          App.unitName(item.leadUnitId),
          App.unitName(next.leadUnitId),
        ]);
      if (item.note !== next.note)
        changes.push(["Đổi sản phẩm, ghi chú", item.note || "(trống)", next.note || "(trống)"]);
    }
    var extra = [];
    if (item && !changes.length && next.content)
      extra.push([form.content, "Chưa có thay đổi nào so với mục hiện tại."]);
    if (!validate(form, extra)) return;

    var user = App.currentUser();
    var by = user ? user.fullName : "";
    var at = App.nowStamp();
    if (item) {
      Object.assign(item, next);
      changes.forEach(function (c) {
        program().amendments.push({
          id: App.store.newId("am"),
          itemId: item.id,
          at: at,
          by: by,
          action: "edit",
          summary: c[0],
          before: c[1],
          after: c[2],
          reason: reason,
        });
      });
    } else {
      item = Object.assign({ id: App.store.newId("p"), coordinatingUnitIds: [] }, next);
      program().items.push(item);
      program().amendments.push({
        id: App.store.newId("am"),
        itemId: item.id,
        at: at,
        by: by,
        action: "add",
        summary: "Bổ sung mục mới",
        before: "",
        after: item.content + " (" + periodText(item) + ")",
        reason: reason,
      });
    }
    if (!App.store.save()) return;
    App.closeDialog("item-dialog");
    render();
    App.toast(editingId ? "Đã lưu điều chỉnh và ghi lịch sử." : "Đã bổ sung mục vào chương trình.");
  }

  /** Mở hộp thoại bỏ một mục khỏi chương trình (bắt buộc ghi lý do). */
  function openRemoveDialog(itemId) {
    var item = program().items.filter(function (i) {
      return i.id === itemId;
    })[0];
    if (!item) return;
    removingId = itemId;
    var form = document.getElementById("remove-form");
    form.reset();
    clearErrors(form);
    document.getElementById("remove-content").textContent = item.content;
    App.openDialog("remove-dialog");
  }

  /**
   * Đánh dấu mục đã bỏ và ghi lịch sử.
   *
   * Vì sao: không xóa hẳn để lịch sử điều chỉnh và các nhiệm vụ đã tạo vẫn còn nguồn.
   */
  function saveRemove(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form)) return;
    var item = program().items.filter(function (i) {
      return i.id === removingId;
    })[0];
    if (!item) return;
    var user = App.currentUser();
    item.withdrawn = true;
    program().amendments.push({
      id: App.store.newId("am"),
      itemId: item.id,
      at: App.nowStamp(),
      by: user ? user.fullName : "",
      action: "remove",
      summary: "Bỏ mục khỏi chương trình",
      before: item.content,
      after: "",
      reason: form.reason.value.trim(),
    });
    if (!App.store.save()) return;
    App.closeDialog("remove-dialog");
    render();
    App.toast("Đã bỏ mục và ghi lịch sử.");
  }

  /**
   * Mở hộp thoại tạo nhiệm vụ, điền sẵn từ mục: nội dung, đơn vị chủ trì, hạn là ngày cuối kỳ
   * của mục; đơn vị phối hợp để trống.
   */
  function openTaskDialog(itemId) {
    var item = program().items.filter(function (i) {
      return i.id === itemId;
    })[0];
    if (!item) return;
    taskItemId = itemId;
    var form = document.getElementById("task-form");
    form.reset();
    clearErrors(form);
    document.getElementById("task-source").textContent =
      "Từ mục chương trình " + periodText(item) + ". Kiểm tra lại nội dung và hạn trước khi tạo.";
    form.content.value = item.content;
    var lead = document.getElementById("t-lead");
    lead.innerHTML = App.unitOptions(item.leadUnitId, { placeholder: "Chọn đơn vị…" });
    App.refreshSelect(lead);
    var coord = document.getElementById("t-coord");
    coord.innerHTML = App.unitOptions([]);
    App.refreshSelect(coord);
    var end = itemRange(item).end;
    form.deadline.value = end;
    document.getElementById("t-deadline-help").textContent =
      "Mặc định: ngày cuối " + periodText(item).toLowerCase() + ".";
    App.openDialog("task-dialog");
  }

  /** Tạo nhiệm vụ gắn với mục chương trình, lưu và cập nhật số đã tạo trên mục. */
  function saveTask(e) {
    e.preventDefault();
    var form = e.target;
    if (!validate(form)) return;
    var user = App.currentUser();
    var coord = Array.prototype.filter
      .call(form.coordinatingUnitIds.options, function (o) {
        return o.selected && o.value;
      })
      .map(function (o) {
        return o.value;
      });
    var task = {
      id: App.store.newId("t"),
      content: form.content.value.trim(),
      documentId: null,
      programItemId: taskItemId,
      leadUnitId: form.leadUnitId.value,
      coordinatingUnitIds: coord.filter(function (id) {
        return id !== form.leadUnitId.value;
      }),
      assignee: form.assignee.value.trim(),
      assignedDate: App.TODAY,
      deadline: form.deadline.value,
      completedAt: null,
      deliverable: null,
      progress: [],
      extensions: [],
      recurrence: null,
      createdBy: user ? user.fullName : "",
      createdAt: App.nowStamp(),
    };
    App.store.get().tasks.push(task);
    if (!App.store.save()) return;
    App.closeDialog("task-dialog");
    render();
    App.toast("Đã tạo nhiệm vụ. Nhiệm vụ đã có trong danh sách nhiệm vụ.");
  }

  /**
   * Chuyển sang trang lịch công tác với nội dung và ngày điền sẵn, hộp thoại tạo lịch mở sẵn.
   *
   * Tham số: `new=1`, `content`, `date` (`yyyy-MM-dd`), `program` (mã mục để lịch ghi nguồn).
   */
  function goCreateSchedule(itemId) {
    var item = program().items.filter(function (i) {
      return i.id === itemId;
    })[0];
    if (!item) return;
    var params = new URLSearchParams({
      new: "1",
      content: item.content,
      date: suggestScheduleDate(item),
      program: item.id,
    });
    window.location.href = "schedule.html?" + params.toString();
  }

  /** Trả về HTML dòng thời gian lịch sử điều chỉnh; `withItem` ghi kèm nội dung mục. */
  function historyHtml(list, withItem) {
    if (!list.length) {
      return App.emptyState({
        icon: "history",
        title: "Chưa có điều chỉnh nào",
        text: "Mục này giữ nguyên như khi ban hành chương trình.",
      });
    }
    return (
      '<ol class="timeline">' +
      list
        .map(function (a) {
          var item = program().items.filter(function (i) {
            return i.id === a.itemId;
          })[0];
          return (
            "<li><div><strong>" +
            esc(App.label("programAction", a.action)) +
            ":</strong> " +
            esc(a.summary) +
            "</div>" +
            (withItem && item
              ? '<div class="small wrap-anywhere">Mục: ' + esc(item.content) + "</div>"
              : "") +
            (a.before || a.after
              ? '<div class="small wrap-anywhere history-change">' +
                (a.before ? '<span class="muted">Trước:</span> ' + esc(a.before) : "") +
                (a.before && a.after ? "<br>" : "") +
                (a.after ? '<span class="muted">Sau:</span> ' + esc(a.after) : "") +
                "</div>"
              : "") +
            '<div class="small wrap-anywhere"><span class="muted">Lý do:</span> ' +
            esc(a.reason) +
            '</div><div class="timeline-meta"><time datetime="' +
            esc(a.at) +
            '">' +
            esc(App.fmtDateTime(a.at)) +
            "</time> · " +
            esc(a.by) +
            "</div></li>"
          );
        })
        .join("") +
      "</ol>"
    );
  }

  /** Mở hộp thoại lịch sử điều chỉnh của một mục, hoặc của cả chương trình khi `itemId` rỗng. */
  function openHistory(itemId) {
    var item = itemId
      ? program().items.filter(function (i) {
          return i.id === itemId;
        })[0]
      : null;
    document.getElementById("history-dialog-title").textContent = item
      ? "Lịch sử điều chỉnh của mục"
      : "Lịch sử điều chỉnh chương trình năm " + program().year;
    document.getElementById("history-body").innerHTML =
      (item
        ? '<p class="wrap-anywhere form-intro"><strong>' + esc(item.content) + "</strong></p>"
        : "") + historyHtml(amendmentsOf(item ? item.id : ""), !item);
    App.openDialog("history-dialog");
  }

  /** Mở hộp thoại liệt kê nhiệm vụ và lịch đã tạo từ một mục, mỗi dòng là liên kết. */
  function openLinks(itemId) {
    var item = program().items.filter(function (i) {
      return i.id === itemId;
    })[0];
    if (!item) return;
    var tasks = tasksOf(itemId);
    var entries = scheduleOf(itemId);
    var html = '<p class="wrap-anywhere form-intro"><strong>' + esc(item.content) + "</strong></p>";
    html +=
      '<h3 class="section-title">Nhiệm vụ (' +
      tasks.length +
      ")</h3>" +
      (tasks.length
        ? '<ul class="link-list">' +
          tasks
            .map(function (t) {
              return (
                '<li><a href="task-detail.html?id=' +
                encodeURIComponent(t.id) +
                '">' +
                esc(t.content) +
                '</a><div class="link-meta">' +
                App.statusBadge(App.getTaskStatus(t)) +
                '<span class="muted small tabular">' +
                (t.deadline ? "Hạn " + esc(App.fmtDate(t.deadline)) : "Không thời hạn") +
                "</span></div></li>"
              );
            })
            .join("") +
          "</ul>"
        : '<p class="muted small">Chưa tạo nhiệm vụ nào.</p>');
    html +=
      '<h3 class="section-title links-gap">Lịch công tác (' +
      entries.length +
      ")</h3>" +
      (entries.length
        ? '<ul class="link-list">' +
          entries
            .map(function (s) {
              return (
                '<li><a href="schedule.html?date=' +
                encodeURIComponent(s.date) +
                '">' +
                esc(s.content) +
                '</a><div class="muted small tabular">' +
                esc(App.fmtDay(s.date)) +
                (s.time ? ", " + esc(s.time) : "") +
                "</div></li>"
              );
            })
            .join("") +
          "</ul>"
        : '<p class="muted small">Chưa tạo lịch nào.</p>');
    document.getElementById("links-body").innerHTML = html;
    App.openDialog("links-dialog");
  }

  /* ---------------------------------------------------------------- */
  /* Init                                                             */
  /* ---------------------------------------------------------------- */

  /** Dựng nội dung trang chương trình công tác năm 2027 và gắn các thao tác. */
  function init() {
    document.querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = App.icon(el.getAttribute("data-icon"));
    });
    if (App.query("view") === "quarter") state.view = "quarter";
    var unitSel = document.getElementById("f-unit");
    unitSel.innerHTML = App.unitOptions("", { placeholder: "Tất cả đơn vị" });
    App.refreshSelect(unitSel);
    var search = document.getElementById("f-search");

    unitSel.addEventListener("change", function () {
      state.unit = unitSel.value;
      render();
    });
    search.addEventListener("input", function () {
      state.search = search.value;
      render();
    });

    /** Xóa mọi điều kiện lọc và vẽ lại. */
    function clearFilters() {
      state.unit = "";
      state.search = "";
      unitSel.value = "";
      App.refreshSelect(unitSel);
      search.value = "";
      render();
    }
    document.getElementById("f-clear").addEventListener("click", clearFilters);

    var tabs = App.tabs(document.getElementById("view-tabs"), function (key) {
      state.view = key;
      syncUrl();
      render();
    });
    if (state.view === "quarter") tabs.select("quarter");

    document.getElementById("history-all").addEventListener("click", function () {
      openHistory("");
    });
    var addBtn = document.getElementById("add-item");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        openItemDialog(null);
      });
    }
    var itemForm = document.getElementById("item-form");
    if (itemForm) {
      itemForm.addEventListener("submit", saveItem);
      itemForm.quarter.addEventListener("change", function () {
        fillMonths(Number(itemForm.quarter.value), null);
      });
      document.getElementById("remove-form").addEventListener("submit", saveRemove);
      document.getElementById("task-form").addEventListener("submit", saveTask);
    }

    document.getElementById("page").addEventListener("click", function (e) {
      var el = e.target.closest(
        "[data-create-task],[data-create-schedule],[data-edit],[data-remove],[data-history],[data-links],[data-clear-filters]",
      );
      if (!el) return;
      var d = el.dataset;
      if (d.createTask) openTaskDialog(d.createTask);
      else if (d.createSchedule) goCreateSchedule(d.createSchedule);
      else if (d.edit) openItemDialog(d.edit);
      else if (d.remove) openRemoveDialog(d.remove);
      else if (d.history) openHistory(d.history);
      else if (d.links) openLinks(d.links);
      else if (el.hasAttribute("data-clear-filters")) clearFilters();
    });

    render();
  }

  App.page(init);
})();
