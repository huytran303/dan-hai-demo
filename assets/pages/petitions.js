/* Page script of petitions.html: the petition register and the receive dialog (flow 7). */
(function () {
  "use strict";

  var esc = App.esc;
  var TYPES = ["complaint", "denunciation", "recommendation", "feedback"];
  var table = null;

  /**
   * Chuẩn hóa chuỗi để tìm không phân biệt dấu và hoa thường.
   *
   * Vì sao: `app.js` có hàm này nhưng không xuất ra `App`.
   */
  function fold(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /**
   * Trả về trạng thái hiển thị của một đơn (đóng hồ sơ được coi như hoàn thành); đơn đang mở đã
   * chuyển cho cơ quan ngoài xã → "forwarded", như ứng dụng.
   */
  function statusOf(p) {
    if (p.handlingBody && !p.closedDate) return "forwarded";
    return App.getTaskStatus({ deadline: p.deadline, completedAt: p.closedDate });
  }

  /** Trả về HTML huy hiệu tình trạng của một đơn. */
  function badgeOf(p) {
    var st = statusOf(p);
    return st === "forwarded"
      ? App.statusBadge("noDeadline", "Đã chuyển ngoài xã")
      : App.petitionBadge(st);
  }

  /** Trả về nơi đang xử lý đơn: cơ quan ngoài xã nếu đã chuyển ra ngoài, nếu không là đơn vị. */
  function handlerText(p) {
    return p.handlingBody || App.unitName(p.handlingUnitId) || "";
  }

  /** Tìm một đơn theo mã. */
  function petition(id) {
    return App.store.find("petitions", id);
  }

  /**
   * Trả về câu giải thích cách tính hạn, ví dụ "15 ngày làm việc kể từ 10/03/2027, trừ thứ
   * Bảy, Chủ nhật và ngày nghỉ lễ", kèm các ngày nghỉ lễ rơi vào khoảng tính.
   *
   * Loại đơn chưa có trong bảng cấu hình → `workingDays` 0, câu báo chưa cấu hình.
   */
  function explainDeadline(type, received) {
    var r = App.petitionDeadline(type, received);
    if (!r.workingDays) {
      return {
        deadline: received,
        text: "Loại đơn này chưa có số ngày giải quyết trong cấu hình; nhờ quản trị viên bổ sung.",
      };
    }
    var holidays = App.store.get().settings.holidays.filter(function (h) {
      var day = new Date(Date.parse(h.date)).getUTCDay();
      return h.date > received && h.date <= r.deadline && day !== 0 && day !== 6;
    });
    var text =
      r.workingDays +
      " ngày làm việc kể từ " +
      App.fmtDate(received) +
      ", trừ thứ Bảy, Chủ nhật và ngày nghỉ lễ";
    if (holidays.length) {
      text +=
        " (trong khoảng này có " +
        holidays.length +
        " ngày nghỉ lễ: " +
        holidays
          .map(function (h) {
            return App.fmtDate(h.date) + " " + h.name;
          })
          .join("; ") +
        ")";
    }
    return { deadline: r.deadline, workingDays: r.workingDays, text: text + "." };
  }

  /* ---------------------------------------------------------------- */
  /* Register                                                         */
  /* ---------------------------------------------------------------- */

  /** Đọc bộ lọc hiện tại từ thanh lọc. */
  function filters() {
    return {
      search: fold(document.getElementById("f-search").value.trim()),
      type: document.getElementById("f-type").value,
      status: document.getElementById("f-status").value,
      from: document.getElementById("f-from").value,
      to: document.getElementById("f-to").value,
    };
  }

  /**
   * Trả về các đơn khớp bộ lọc, mới tiếp nhận trước.
   *
   * "Đang xử lý" = chưa đóng hồ sơ; "Đến hạn, sắp đến hạn" gồm cả hạn hôm nay.
   */
  function filteredRows() {
    var f = filters();
    return App.store
      .get()
      .petitions.filter(function (p) {
        if (f.search && fold(p.logNumber + " " + p.summary).indexOf(f.search) < 0) return false;
        if (f.type && p.type !== f.type) return false;
        if (f.from && p.receivedDate < f.from) return false;
        if (f.to && p.receivedDate > f.to) return false;
        var st = statusOf(p);
        if (f.status === "open" && p.closedDate) return false;
        if (f.status === "closed" && !p.closedDate) return false;
        if (f.status === "duplicate" && !p.duplicateOfId) return false;
        if (
          ["open", "closed", "duplicate", ""].indexOf(f.status) < 0 &&
          st !== f.status
        )
          return false;
        return true;
      })
      .sort(function (a, b) {
        if (a.receivedDate !== b.receivedDate) return a.receivedDate < b.receivedDate ? 1 : -1;
        return a.logNumber < b.logNumber ? 1 : -1;
      });
  }

  var COLUMNS = [
    {
      key: "logNumber",
      label: "Số vào sổ",
      className: "nowrap",
      render: function (p) {
        return (
          '<a href="petition-detail.html?id=' +
          encodeURIComponent(p.id) +
          '" class="tabular">' +
          esc(p.logNumber) +
          "</a>"
        );
      },
    },
    {
      key: "receivedDate",
      label: "Ngày nhận",
      className: "center nowrap",
      render: function (p) {
        return esc(App.fmtDate(p.receivedDate));
      },
    },
    {
      key: "type",
      label: "Loại",
      className: "nowrap",
      render: function (p) {
        return esc(App.label("petitionType", p.type));
      },
    },
    {
      key: "summary",
      label: "Nội dung tóm tắt",
      className: "col-summary",
      render: function (p) {
        var dup = p.duplicateOfId ? petition(p.duplicateOfId) : null;
        return (
          esc(p.summary) +
          (dup
            ? '<div><span class="badge">' +
              App.icon("copy") +
              "Trùng đơn " +
              esc(dup.logNumber) +
              "</span></div>"
            : "")
        );
      },
    },
    {
      key: "handler",
      label: "Đơn vị xử lý",
      className: "col-handler",
      render: function (p) {
        var last = p.forwards && p.forwards.length ? p.forwards[p.forwards.length - 1] : null;
        var who = handlerText(p);
        return (
          (who ? esc(who) : '<span class="muted">Chưa giao</span>') +
          (last
            ? '<div class="muted small tabular">Đã chuyển ' + esc(App.fmtDate(last.date)) + "</div>"
            : "")
        );
      },
    },
    {
      key: "deadline",
      label: "Hạn giải quyết",
      className: "center",
      render: function (p) {
        var ext = (p.extensions || []).length;
        return (
          esc(App.fmtDate(p.deadline)) +
          '<div class="muted small">' +
          esc(p.workingDays) +
          " ngày làm việc" +
          (ext ? ", gia hạn " + ext + " lần" : "") +
          "</div>"
        );
      },
    },
    {
      key: "left",
      label: "Còn lại",
      className: "center nowrap",
      render: function (p) {
        if (p.closedDate || statusOf(p) === "forwarded") return "";
        return esc(App.daysLeftText({ deadline: p.deadline, completedAt: p.closedDate }));
      },
    },
    {
      key: "status",
      label: "Tình trạng",
      className: "nowrap",
      render: function (p) {
        return (
          badgeOf(p) +
          (p.closedDate
            ? '<div class="muted small tabular">Đóng ' + esc(App.fmtDate(p.closedDate)) + "</div>"
            : "")
        );
      },
    },
  ];

  /** Vẽ lại bảng theo bộ lọc và cập nhật dòng đếm kết quả. */
  function render() {
    var rows = filteredRows();
    document.getElementById("result-count").textContent = rows.length + " đơn";
    table.update(rows);
  }

  /** Xuất các đơn đang lọc ra tệp Excel (CSV); không xuất họ tên, địa chỉ người gửi. */
  function exportCsv() {
    var rows = filteredRows().map(function (p) {
      var dup = p.duplicateOfId ? petition(p.duplicateOfId) : null;
      return [
        p.logNumber,
        App.fmtDate(p.receivedDate),
        App.label("petitionType", p.type),
        p.summary,
        handlerText(p),
        p.workingDays,
        App.fmtDate(p.deadline),
        (p.extensions || []).length,
        App.daysLeftText({ deadline: p.deadline, completedAt: p.closedDate }),
        App.statusInfo(statusOf(p)).label,
        dup ? dup.logNumber : "",
        App.fmtDate(p.closedDate),
        p.result || "",
      ];
    });
    App.downloadCsv(
      "so-don-thu-" + App.TODAY + ".csv",
      [
        "Số vào sổ",
        "Ngày tiếp nhận",
        "Loại đơn",
        "Nội dung tóm tắt",
        "Đơn vị xử lý",
        "Số ngày làm việc",
        "Hạn giải quyết",
        "Số lần gia hạn",
        "Thời gian còn lại",
        "Tình trạng",
        "Trùng với đơn",
        "Ngày đóng hồ sơ",
        "Kết quả",
      ],
      rows,
    );
  }

  /* ---------------------------------------------------------------- */
  /* Receive dialog                                                   */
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
    form.querySelectorAll("[required]").forEach(function (el) {
      if (!el.closest("[hidden]") && !String(el.value).trim()) {
        errors.push([el, "Vui lòng nhập mục này."]);
      }
    });
    (extra || []).forEach(function (e) {
      if (
        e &&
        !errors.some(function (x) {
          return x[0] === e[0];
        })
      ) {
        errors.push(e);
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

  /**
   * Gợi ý số vào sổ tiếp theo: số thứ tự lớn nhất trong năm cộng một, ví dụ "17/2027".
   *
   * Vì sao: Văn phòng vẫn ghi sổ giấy; gợi ý chỉ để đỡ gõ, người nhập sửa nếu khác sổ.
   */
  function nextLogNumber() {
    var year = String(App.store.get().settings.year || App.TODAY.slice(0, 4));
    var max = 0;
    App.store.get().petitions.forEach(function (p) {
      var m = /^(\d+)\/(\d{4})$/.exec(p.logNumber);
      if (m && m[2] === year) max = Math.max(max, Number(m[1]));
    });
    return String(max + 1).padStart(2, "0") + "/" + year;
  }

  /** Cập nhật hộp thoại theo loại đơn: ẩn ô người gửi với đơn tố cáo, tính lại hạn. */
  function onTypeOrDateChange() {
    var form = document.getElementById("receive-form");
    var isDen = form.type.value === "denunciation";
    document.getElementById("r-denunciation").hidden = !isDen;
    form.querySelectorAll("[data-sender]").forEach(function (el) {
      el.hidden = isDen;
    });
    if (isDen) {
      // Identity of a denouncer must never be kept, even if typed before switching type.
      form.senderName.value = "";
      form.senderAddress.value = "";
    }
    var text = document.getElementById("r-deadline-text");
    if (!form.type.value || !form.receivedDate.value) {
      text.className = "muted";
      text.textContent = "Chọn loại đơn và ngày tiếp nhận để tính hạn.";
      return;
    }
    var d = explainDeadline(form.type.value, form.receivedDate.value);
    text.className = "";
    text.innerHTML =
      '<strong class="tabular">' + esc(App.fmtDay(d.deadline)) + "</strong><br>" + esc(d.text);
  }

  /** Mở hộp thoại tiếp nhận đơn với số vào sổ gợi ý và ngày tiếp nhận là hôm nay. */
  function openReceive() {
    var form = document.getElementById("receive-form");
    form.reset();
    clearErrors(form);
    form.logNumber.value = nextLogNumber();
    form.receivedDate.value = App.TODAY;
    form.receivedDate.max = App.TODAY;
    var type = document.getElementById("r-type");
    type.innerHTML =
      '<option value="">Chọn loại đơn…</option>' +
      TYPES.map(function (t) {
        return '<option value="' + t + '">' + esc(App.label("petitionType", t)) + "</option>";
      }).join("");
    App.refreshSelect(type);
    var unit = document.getElementById("r-unit");
    unit.innerHTML = App.unitOptions("", { placeholder: "Chưa giao" });
    App.refreshSelect(unit);
    document.getElementById("r-override-fields").hidden = true;
    onTypeOrDateChange();
    App.openDialog("receive-dialog");
  }

  /**
   * Vào sổ một đơn mới rồi mở trang chi tiết của đơn.
   *
   * Số vào sổ trùng, ngày tiếp nhận sau hôm nay, hạn đặt riêng trước ngày tiếp nhận → lỗi tại ô.
   * Đơn tố cáo → không lưu họ tên, địa chỉ người gửi.
   */
  function saveReceive(e) {
    e.preventDefault();
    var form = e.target;
    var log = form.logNumber.value.trim();
    var received = form.receivedDate.value;
    var override = form.override.checked;
    var dupLog = App.store.get().petitions.filter(function (p) {
      return p.logNumber === log;
    })[0];
    form.customDeadline.required = override;
    form.customReason.required = override;
    var ok = validate(form, [
      dupLog ? [form.logNumber, "Số " + log + " đã có trong sổ, kiểm tra lại sổ giấy."] : null,
      received && received > App.TODAY
        ? [
            form.receivedDate,
            "Ngày tiếp nhận không được sau hôm nay (" + App.fmtDate(App.TODAY) + ").",
          ]
        : null,
      override && form.customDeadline.value && received && form.customDeadline.value < received
        ? [form.customDeadline, "Hạn không được trước ngày tiếp nhận."]
        : null,
    ]);
    if (!ok) return;

    var user = App.currentUser();
    var by = user ? user.fullName : "";
    var computed = explainDeadline(form.type.value, received);
    var isDen = form.type.value === "denunciation";
    var name = isDen ? "" : form.senderName.value.trim();
    var p = {
      id: App.store.newId("pe"),
      logNumber: log,
      type: form.type.value,
      receivedDate: received,
      summary: form.summary.value.trim(),
      senderLabel: name || null,
      senderName: name,
      senderAddress: isDen ? "" : form.senderAddress.value.trim(),
      handlingUnitId: form.handlingUnitId.value || null,
      handlingBody: "",
      workingDays: computed.workingDays || 0,
      computedDeadline: computed.deadline,
      deadline: override ? form.customDeadline.value : computed.deadline,
      deadlineOverride: override ? { reason: form.customReason.value.trim() } : null,
      forwards: [],
      extensions: [],
      duplicateOfId: null,
      closedDate: null,
      result: "",
      history: [
        {
          at: App.nowStamp(),
          action: "receive",
          note:
            "Vào sổ tiếp nhận, số " +
            log +
            ". Hạn " +
            (override
              ? "đặt riêng " +
                App.fmtDate(form.customDeadline.value) +
                ": " +
                form.customReason.value.trim()
              : "tính tự động " + App.fmtDate(computed.deadline)) +
            ".",
          by: by,
        },
      ],
    };
    App.store.get().petitions.push(p);
    if (!App.store.save()) return;
    window.location.href = "petition-detail.html?id=" + encodeURIComponent(p.id) + "&created=1";
  }

  /* ---------------------------------------------------------------- */
  /* Init                                                             */
  /* ---------------------------------------------------------------- */

  /** Dựng sổ đơn thư: bộ lọc (đọc sẵn `type`, `status`, `q` trên URL), bảng, hộp thoại tiếp nhận. */
  function init() {
    document.querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = App.icon(el.getAttribute("data-icon"));
    });
    document.getElementById("export").insertAdjacentHTML("afterbegin", App.icon("download"));
    document.querySelector("[data-filter-toggle]").insertAdjacentHTML("afterbegin", App.icon("filter"));
    var receive = document.getElementById("receive");
    if (receive) receive.insertAdjacentHTML("afterbegin", App.icon("plus"));
    var typeSel = document.getElementById("f-type");
    typeSel.innerHTML =
      '<option value="">Tất cả</option>' +
      TYPES.map(function (t) {
        return '<option value="' + t + '">' + esc(App.label("petitionType", t)) + "</option>";
      }).join("");
    var statusSel = document.getElementById("f-status");
    if (TYPES.indexOf(App.query("type")) >= 0) typeSel.value = App.query("type");
    if (App.query("status")) statusSel.value = App.query("status");
    if (App.query("q")) document.getElementById("f-search").value = App.query("q");
    App.refreshSelect(typeSel);
    App.refreshSelect(statusSel);

    table = App.renderTable(document.getElementById("table"), {
      columns: COLUMNS,
      rows: [],
      pageSize: 10,
      caption: "Sổ đơn thư",
      empty: { icon: "search", title: "Không có dữ liệu phù hợp" },
    });

    /** Xóa mọi điều kiện lọc và vẽ lại. */
    function clearFilters() {
      ["f-search", "f-from", "f-to"].forEach(function (id) {
        document.getElementById(id).value = "";
      });
      [typeSel, statusSel].forEach(function (s) {
        s.value = "";
        App.refreshSelect(s);
      });
      render();
    }

    var filterForm = document.getElementById("pet-filters");
    filterForm.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
    });
    filterForm.addEventListener("reset", function (e) {
      e.preventDefault();
      clearFilters();
    });
    document.getElementById("export").addEventListener("click", exportCsv);

    var receiveBtn = document.getElementById("receive");
    if (receiveBtn) {
      receiveBtn.addEventListener("click", openReceive);
      var form = document.getElementById("receive-form");
      form.addEventListener("submit", saveReceive);
      form.type.addEventListener("change", onTypeOrDateChange);
      form.receivedDate.addEventListener("input", onTypeOrDateChange);
      form.override.addEventListener("change", function () {
        document.getElementById("r-override-fields").hidden = !form.override.checked;
        if (form.override.checked && !form.customDeadline.value) {
          form.customDeadline.value = document.getElementById("r-date").value
            ? explainDeadline(form.type.value, form.receivedDate.value).deadline
            : "";
        }
      });
    }
    render();
  }

  App.page(init);
})();
