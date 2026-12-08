/*
 * Task helpers shared by the document and task pages: form validation with inline errors,
 * the task fields (also used by the extraction draft cards), the "add task" dialog, and small
 * read helpers. Loaded after app.js and before the page script. Exposes `TaskCommon`.
 */
(function () {
  "use strict";

  var esc = App.esc;

  /**
   * Trả về chuỗi đã bỏ dấu, chữ thường để tìm kiếm tiếng Việt gõ có dấu hay không dấu.
   *
   * Vì sao: `App` có hàm tương tự cho ô chọn nhưng không công khai.
   */
  function fold(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /** Trả về `true` nếu nhiệm vụ đã nộp sản phẩm (hoàn thành đúng hạn hoặc trễ hạn). */
  function isDone(task) {
    return Boolean(task.completedAt);
  }

  /**
   * Trả về phần trăm tiến độ hiện tại của nhiệm vụ.
   *
   * Đã hoàn thành → 100. Chưa có lần cập nhật nào → 0.
   */
  function progressOf(task) {
    if (task.completedAt) return 100;
    var list = task.progress || [];
    return list.length ? Number(list[list.length - 1].percent) || 0 : 0;
  }

  /** Trả về số lần gia hạn đã được duyệt của nhiệm vụ. */
  function approvedExtensions(task) {
    return (task.extensions || []).filter(function (x) {
      return x.status === "approved";
    }).length;
  }

  /**
   * Ghi một dòng vào lịch sử thay đổi của nhiệm vụ, với người dùng hiện tại và thời điểm demo.
   *
   * Vì sao: dữ liệu mẫu không có trường `history`; trường này chỉ giữ các thay đổi không tự
   * mang người nhập và thời điểm (mở lại, đổi lặp lại, tạo kỳ tiếp theo). Việc tạo, cập nhật
   * tiến độ, gia hạn, nộp sản phẩm đã có người và thời điểm trong bản ghi riêng nên không ghi
   * lặp ở đây. Không tự lưu.
   */
  function addHistory(task, text) {
    if (!task.history) task.history = [];
    task.history.push({ at: App.nowStamp(), by: App.currentUser().fullName, text: text });
  }

  /** Trả về HTML một cặp nhãn và giá trị của danh sách định nghĩa; giá trị rỗng → "Không có". */
  function dlRow(label, html) {
    return (
      "<dt>" + esc(label) + "</dt><dd>" + (html || '<span class="muted">Không có</span>') + "</dd>"
    );
  }

  /** Trả về HTML các `<option>` loại văn bản, có lựa chọn rỗng đầu tiên nếu truyền `placeholder`. */
  function docTypeOptions(selected, placeholder) {
    var html =
      placeholder !== undefined ? '<option value="">' + esc(placeholder) + "</option>" : "";
    Object.keys(App.LABELS.docType).forEach(function (k) {
      html +=
        '<option value="' +
        k +
        '"' +
        (k === selected ? " selected" : "") +
        ">" +
        esc(App.label("docType", k)) +
        "</option>";
    });
    return html;
  }

  /** Trả về HTML các `<option>` chế độ lặp lại: không lặp, hằng tháng, hằng quý. */
  function recurrenceOptions(selected) {
    return [
      ["", "Không lặp lại"],
      ["monthly", "Hằng tháng"],
      ["quarterly", "Hằng quý"],
    ]
      .map(function (o) {
        return (
          '<option value="' +
          o[0] +
          '"' +
          (o[0] === (selected || "") ? " selected" : "") +
          ">" +
          o[1] +
          "</option>"
        );
      })
      .join("");
  }

  /* ---------------- Validation ---------------- */

  /** Xóa mọi thông báo lỗi trong một vùng và bỏ đánh dấu ô không hợp lệ. */
  function clearErrors(root) {
    root.querySelectorAll(".error[data-for]").forEach(function (el) {
      el.remove();
    });
    root.querySelectorAll('[aria-invalid="true"]').forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
  }

  /**
   * Hiện lỗi ngay dưới ô nhập và đánh dấu ô không hợp lệ cho trình đọc màn hình.
   *
   * Vì sao: ô chọn đã nâng cấp được người dùng thao tác qua nút kích hoạt, nên đánh dấu và
   * mô tả lỗi phải gắn lên nút đó chứ không phải lên `select` gốc đang ẩn.
   */
  function showError(el, message) {
    var target = el._cs ? el._cs.trigger : el;
    var field = el.closest(".field") || el.parentNode;
    var p = document.createElement("p");
    p.className = "error";
    p.id = el.id + "-error";
    p.dataset.for = el.id;
    p.textContent = message;
    field.appendChild(p);
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", p.id);
  }

  /**
   * Kiểm tra một loạt điều kiện, hiện lỗi cạnh từng ô sai và đưa tiêu điểm tới ô sai đầu tiên.
   *
   * @param root - Vùng chứa các ô (form, hộp thoại, thẻ bản nháp); lỗi cũ trong vùng bị xóa.
   * @param checks - Mảng `[element, message]`; `message` rỗng nghĩa là ô hợp lệ.
   * @returns `true` khi mọi ô hợp lệ.
   */
  function validate(root, checks) {
    clearErrors(root);
    var first = null;
    checks.forEach(function (c) {
      if (!c[1] || !c[0]) return;
      if (c[0].id && root.querySelector('.error[data-for="' + c[0].id + '"]')) return;
      showError(c[0], c[1]);
      if (!first) first = c[0];
    });
    if (first) (first._cs ? first._cs.trigger : first).focus();
    return !first;
  }

  // Ô "Không thời hạn" khóa ô ngày tương ứng (`data-disables` là `id` của ô ngày).
  document.addEventListener("change", function (e) {
    var box = e.target.closest && e.target.closest("input[data-disables]");
    if (!box) return;
    var date = document.getElementById(box.dataset.disables);
    if (!date) return;
    date.disabled = box.checked;
    if (box.checked) {
      date.removeAttribute("aria-invalid");
      var err = document.getElementById(date.id + "-error");
      if (err) err.remove();
    }
  });

  /* ---------------- Document fields ---------------- */

  /** Trả về HTML một ô nhập chữ có nhãn, có dấu sao nếu bắt buộc. */
  function textField(id, label, value, opts) {
    opts = opts || {};
    return (
      '<div class="field' +
      (opts.wide ? " span-2" : "") +
      '"><label for="' +
      id +
      '">' +
      esc(label) +
      (opts.required ? ' <span class="req" aria-hidden="true">*</span>' : "") +
      "</label>" +
      '<input type="' +
      (opts.type || "text") +
      '" id="' +
      id +
      '" autocomplete="off" value="' +
      esc(value || "") +
      '"' +
      (opts.required ? " required" : "") +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") +
      "></div>"
    );
  }

  /**
   * Trả về HTML các ô thông tin văn bản được lưu và tìm kiếm: chiều, loại, số, ngày ban hành,
   * cơ quan ban hành, người ký, trích yếu.
   *
   * Vì sao: trang nhập văn bản và hộp thoại sửa thông tin dùng chung một bộ ô.
   *
   * @param prefix - Tiền tố `id` của các ô.
   * @param d - Văn bản đang sửa, hoặc `{}` khi nhập mới.
   */
  function docFieldsHtml(prefix, d) {
    var req = ' <span class="req" aria-hidden="true">*</span>';
    return (
      '<div class="form-grid">' +
      '<div class="field"><label for="' +
      prefix +
      '-direction">Văn bản đến, đi' +
      req +
      '</label><select class="select" id="' +
      prefix +
      '-direction">' +
      ["incoming", "issued"]
        .map(function (k) {
          return (
            '<option value="' +
            k +
            '"' +
            (d.direction === k ? " selected" : "") +
            ">" +
            App.label("direction", k) +
            "</option>"
          );
        })
        .join("") +
      "</select></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-type">Loại văn bản' +
      req +
      '</label><select class="select" id="' +
      prefix +
      '-type">' +
      docTypeOptions(d.type || "", "Chọn loại văn bản") +
      "</select></div>" +
      textField(prefix + "-number", "Số, ký hiệu", d.number, {
        required: true,
      }) +
      textField(prefix + "-date", "Ngày ban hành", d.issueDate, { required: true, type: "date" }) +
      textField(prefix + "-body", "Cơ quan ban hành", d.issuingBody, { required: true }) +
      textField(prefix + "-signer", "Người ký", d.signer) +
      '<div class="field span-2"><label for="' +
      prefix +
      '-summary">Trích yếu' +
      req +
      '</label><textarea id="' +
      prefix +
      '-summary" rows="3" required>' +
      esc(d.summary || "") +
      "</textarea></div></div>"
    );
  }

  /** Đọc các ô thông tin văn bản do `docFieldsHtml` dựng. */
  function readDoc(prefix) {
    var get = function (s) {
      return document.getElementById(prefix + "-" + s).value.trim();
    };
    return {
      direction: get("direction"),
      type: get("type"),
      number: get("number"),
      issueDate: get("date"),
      issuingBody: get("body"),
      signer: get("signer"),
      summary: get("summary"),
    };
  }

  /**
   * Trả về danh sách kiểm tra cho các ô thông tin văn bản, dùng với `validate`.
   *
   * Trùng số và cơ quan ban hành với một văn bản khác trong sổ → lỗi ở ô số.
   *
   * @param selfId - Mã văn bản đang sửa (bỏ qua chính nó khi kiểm tra trùng).
   */
  function docChecks(prefix, selfId) {
    var v = readDoc(prefix);
    var get = function (s) {
      return document.getElementById(prefix + "-" + s);
    };
    var duplicate = App.store.get().documents.some(function (d) {
      return (
        d.id !== selfId &&
        d.number.toLowerCase() === v.number.toLowerCase() &&
        d.issuingBody.toLowerCase() === v.issuingBody.toLowerCase()
      );
    });
    return [
      [get("type"), v.type ? "" : "Chọn loại văn bản."],
      [
        get("number"),
        !v.number
          ? "Nhập số, ký hiệu văn bản."
          : duplicate
            ? "Sổ đã có văn bản số này của cùng cơ quan ban hành."
            : "",
      ],
      [get("date"), v.issueDate ? "" : "Chọn ngày ban hành."],
      [get("body"), v.issuingBody ? "" : "Nhập cơ quan ban hành."],
      [get("summary"), v.summary ? "" : "Nhập trích yếu."],
    ];
  }

  /* ---------------- Task fields ---------------- */

  /**
   * Trả về HTML các ô của một nhiệm vụ: nội dung, đơn vị chủ trì, đơn vị phối hợp, người phụ
   * trách (tùy chọn), hạn hoặc "không thời hạn", lặp lại.
   *
   * Vì sao: hộp thoại thêm nhiệm vụ và thẻ bản nháp trích xuất dùng chung một bộ ô, nên nhập
   * tay hay sửa bản nháp AI đều cho ra cùng một kiểu nhiệm vụ.
   *
   * @param prefix - Tiền tố `id` để nhiều bộ ô cùng nằm trên một trang.
   * @param v - Giá trị ban đầu: `content`, `leadUnitId`, `coordinatingUnitIds`, `assignee`,
   *   `deadline` (`null` → đánh dấu "không thời hạn"), `recurrence`.
   * @param opts - `assignee: false` để bỏ ô người phụ trách; `noDeadline`: bắt đầu ở trạng thái
   *   không thời hạn dù `deadline` rỗng (mặc định chỉ khi `deadline === null`); `intro`: một
   *   dòng giải thích đầu bộ ô.
   */
  function fieldsHtml(prefix, v, opts) {
    v = v || {};
    opts = opts || {};
    var none = opts.noDeadline !== undefined ? opts.noDeadline : v.deadline === null;
    return (
      '<div class="form-grid">' +
      (opts.intro ? '<p class="help span-2">' + esc(opts.intro) + "</p>" : "") +
      '<div class="field span-2"><label for="' +
      prefix +
      '-content">Nội dung nhiệm vụ <span class="req" aria-hidden="true">*</span></label>' +
      '<textarea id="' +
      prefix +
      '-content" rows="3" required>' +
      esc(v.content || "") +
      "</textarea></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-lead">Đơn vị chủ trì <span class="req" aria-hidden="true">*</span></label>' +
      '<select class="select" id="' +
      prefix +
      '-lead">' +
      App.unitOptions(v.leadUnitId || "", { placeholder: "Chọn đơn vị chủ trì" }) +
      "</select></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-coord">Đơn vị phối hợp</label>' +
      '<select class="select" id="' +
      prefix +
      '-coord" multiple data-placeholder="Không có">' +
      App.unitOptions(v.coordinatingUnitIds || []) +
      "</select></div>" +
      (opts.assignee === false
        ? ""
        : '<div class="field"><label for="' +
          prefix +
          '-assignee">Người phụ trách</label>' +
          '<input type="text" id="' +
          prefix +
          '-assignee" autocomplete="off" value="' +
          esc(v.assignee || "") +
          '" placeholder="Không bắt buộc">' +
          '<p class="help">Ghi tên khi giao cho một người cụ thể; có tên thì mới có thống kê theo cá nhân.</p></div>') +
      '<div class="field"><label for="' +
      prefix +
      '-recurrence">Lặp lại</label>' +
      '<select class="select" id="' +
      prefix +
      '-recurrence">' +
      recurrenceOptions(v.recurrence) +
      "</select></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-deadline">Hạn hoàn thành</label>' +
      '<input type="date" id="' +
      prefix +
      '-deadline" value="' +
      esc(v.deadline || "") +
      '"' +
      (none ? " disabled" : "") +
      ">" +
      '<label class="check"><input type="checkbox" id="' +
      prefix +
      '-nodeadline" data-disables="' +
      prefix +
      '-deadline"' +
      (none ? " checked" : "") +
      ">Không thời hạn</label></div>" +
      "</div>"
    );
  }

  /** Đọc giá trị các ô nhiệm vụ do `fieldsHtml` dựng, theo cùng tiền tố. */
  function readFields(prefix) {
    var get = function (s) {
      return document.getElementById(prefix + "-" + s);
    };
    var none = get("nodeadline").checked;
    var assignee = get("assignee");
    return {
      content: get("content").value.trim(),
      leadUnitId: get("lead").value || null,
      coordinatingUnitIds: Array.prototype.filter
        .call(get("coord").options, function (o) {
          return o.selected && o.value;
        })
        .map(function (o) {
          return o.value;
        }),
      assignee: assignee ? assignee.value.trim() : "",
      deadline: none ? null : get("deadline").value || "",
      recurrence: get("recurrence").value || null,
    };
  }

  /**
   * Trả về danh sách kiểm tra `[element, message]` cho các ô nhiệm vụ, dùng với `validate`.
   *
   * Thiếu nội dung, đơn vị chủ trì, hoặc hạn (khi không chọn "không thời hạn") → lỗi.
   * Đơn vị chủ trì đồng thời là đơn vị phối hợp → lỗi ở ô phối hợp.
   */
  function fieldChecks(prefix) {
    var v = readFields(prefix);
    var get = function (s) {
      return document.getElementById(prefix + "-" + s);
    };
    return [
      [get("content"), v.content ? "" : "Nhập nội dung nhiệm vụ."],
      [get("lead"), v.leadUnitId ? "" : "Chọn đơn vị chủ trì."],
      [
        get("coord"),
        v.leadUnitId && v.coordinatingUnitIds.indexOf(v.leadUnitId) >= 0
          ? "Đơn vị chủ trì không đồng thời là đơn vị phối hợp."
          : "",
      ],
      [
        get("deadline"),
        v.deadline === "" ? "Chọn hạn hoàn thành, hoặc đánh dấu “Không thời hạn”." : "",
      ],
    ];
  }

  /**
   * Tạo và lưu một nhiệm vụ mới từ các giá trị đã kiểm tra.
   *
   * @param v - Kết quả `readFields`, có thể thêm `documentId`, `programItemId`, `sourceSentence`.
   * @param createdVia - Cách tạo, hiện ở dòng đầu lịch sử thay đổi (mặc định "Tạo nhiệm vụ").
   * @returns Nhiệm vụ vừa tạo (đã có trong kho dữ liệu, chưa gọi `save`).
   */
  function createTask(v, createdVia) {
    var user = App.currentUser();
    var task = {
      id: App.store.newId("t"),
      content: v.content,
      documentId: v.documentId || null,
      programItemId: v.programItemId || null,
      leadUnitId: v.leadUnitId,
      coordinatingUnitIds: v.coordinatingUnitIds || [],
      assignee: v.assignee || "",
      assignedDate: v.assignedDate || App.TODAY,
      deadline: v.deadline || null,
      completedAt: null,
      deliverable: null,
      progress: [],
      extensions: [],
      recurrence: v.recurrence || null,
      createdBy: user.fullName,
      createdAt: App.nowStamp(),
      history: [],
    };
    if (v.sourceSentence) task.sourceSentence = v.sourceSentence;
    if (createdVia) task.createdVia = createdVia;
    App.store.get().tasks.push(task);
    return task;
  }

  /* ---------------- Task form (as in the app) ---------------- */

  /**
   * Trả về HTML biểu mẫu nhiệm vụ giống trang "Thêm nhiệm vụ" của ứng dụng: nội dung, đơn vị chủ
   * trì và người phụ trách, đơn vị phối hợp dạng ô đánh dấu, ngày giao và hạn, định kỳ.
   *
   * Vì sao: trang thêm nhiệm vụ và hộp thoại sửa nhiệm vụ dùng chung một bộ ô như ứng dụng.
   *
   * @param prefix - Tiền tố `id` của các ô.
   * @param v - Giá trị ban đầu (`content`, `leadUnitId`, `assignee`, `coordinatingUnitIds`,
   *   `assignedDate`, `deadline`, `recurrence`).
   */
  function appFormHtml(prefix, v) {
    v = v || {};
    var coord = v.coordinatingUnitIds || [];
    var units = App.store
      .get()
      .units.filter(function (u) {
        return !u.retired;
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name, "vi");
      });
    var rec = v.recurrence || "";
    return (
      '<div class="form-grid">' +
      '<div class="field span-2"><label for="' +
      prefix +
      '-content">Nội dung nhiệm vụ</label><textarea id="' +
      prefix +
      '-content" rows="4" required>' +
      esc(v.content || "") +
      "</textarea></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-lead">Đơn vị chủ trì</label><select class="select" id="' +
      prefix +
      '-lead">' +
      App.unitOptions(v.leadUnitId || "", { placeholder: "Chọn đơn vị" }) +
      "</select></div>" +
      '<div class="field"><label for="' +
      prefix +
      '-assignee">Người phụ trách</label><input type="text" id="' +
      prefix +
      '-assignee" autocomplete="off" value="' +
      esc(v.assignee || "") +
      '"></div>' +
      '<fieldset class="field span-2 unit-checks"><legend>Đơn vị phối hợp</legend><div class="check-grid">' +
      units
        .map(function (u) {
          return (
            '<label class="check"><input type="checkbox" name="' +
            prefix +
            '-coord" value="' +
            esc(u.id) +
            '"' +
            (coord.indexOf(u.id) >= 0 ? " checked" : "") +
            ">" +
            esc(u.name) +
            "</label>"
          );
        })
        .join("") +
      "</div></fieldset>" +
      textField(prefix + "-assigned", "Ngày giao", v.assignedDate || App.TODAY, { type: "date" }) +
      textField(prefix + "-deadline", "Hạn hoàn thành", v.deadline || "", { type: "date" }) +
      '<div class="field"><label for="' +
      prefix +
      '-recurrence">Định kỳ</label><select class="select" id="' +
      prefix +
      '-recurrence">' +
      [
        ["", "Không định kỳ"],
        ["monthly", "Hằng tháng"],
        ["quarterly", "Hằng quý"],
      ]
        .map(function (o) {
          return (
            '<option value="' +
            o[0] +
            '"' +
            (o[0] === rec ? " selected" : "") +
            ">" +
            o[1] +
            "</option>"
          );
        })
        .join("") +
      "</select></div></div>"
    );
  }

  /** Đọc các ô do `appFormHtml` dựng; hạn để trống → nhiệm vụ không thời hạn (`null`). */
  function readAppForm(prefix) {
    var get = function (s) {
      return document.getElementById(prefix + "-" + s);
    };
    return {
      content: get("content").value.trim(),
      leadUnitId: get("lead").value || null,
      assignee: get("assignee").value.trim(),
      coordinatingUnitIds: Array.prototype.map.call(
        document.querySelectorAll('input[name="' + prefix + '-coord"]:checked'),
        function (i) {
          return i.value;
        },
      ),
      assignedDate: get("assigned").value || App.TODAY,
      deadline: get("deadline").value || null,
      recurrence: get("recurrence").value || null,
    };
  }

  /**
   * Trả về danh sách kiểm tra cho biểu mẫu `appFormHtml`, với câu báo lỗi của ứng dụng.
   *
   * Thiếu nội dung hoặc đơn vị chủ trì → lỗi. Hạn trước ngày giao → lỗi ở ô hạn.
   */
  function appFormChecks(prefix) {
    var v = readAppForm(prefix);
    var get = function (s) {
      return document.getElementById(prefix + "-" + s);
    };
    return [
      [get("content"), v.content ? "" : "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại."],
      [get("lead"), v.leadUnitId ? "" : "Vui lòng chọn đơn vị chủ trì."],
      [
        get("deadline"),
        v.deadline && v.deadline < v.assignedDate
          ? "Hạn hoàn thành không được trước ngày giao (" + App.fmtDate(v.assignedDate) + ")."
          : "",
      ],
    ];
  }

  /* ---------------- Dialogs ---------------- */

  /**
   * Tạo một hộp thoại có biểu mẫu, gắn vào trang và tự gỡ khi đóng.
   *
   * @param opts - `title`, `body` (HTML đã thoát), `submitLabel`, `size` (`sm` cho hộp nhỏ),
   *   `onSubmit(dialog)` trả `true` để đóng hộp thoại.
   * @returns Phần tử hộp thoại đã mở.
   */
  function formDialog(opts) {
    var dialog = document.createElement("dialog");
    var titleId = App.store.newId("dlg");
    dialog.className = "dialog" + (opts.size === "sm" ? " dialog-sm" : "");
    dialog.setAttribute("aria-labelledby", titleId);
    dialog.innerHTML =
      '<form novalidate><div class="dialog-header"><h2 id="' +
      titleId +
      '">' +
      esc(opts.title) +
      '</h2><button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      "</button></div>" +
      '<div class="dialog-body">' +
      opts.body +
      "</div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">' +
      esc(opts.submitLabel || "Lưu") +
      "</button></div></form>";
    document.body.appendChild(dialog);
    dialog.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (opts.onSubmit(dialog)) dialog.close();
    });
    dialog.addEventListener("close", function () {
      dialog.remove();
    });
    App.openDialog(dialog);
    var first = dialog.querySelector(".dialog-body textarea, .dialog-body input");
    if (first) first.focus();
    return dialog;
  }

  /**
   * Mở hộp thoại "Thêm nhiệm vụ" và tạo nhiệm vụ khi lưu.
   *
   * @param opts - `documentId`: gắn nhiệm vụ với văn bản (bỏ trống → nhiệm vụ độc lập);
   *   `onSaved(task)`: gọi sau khi đã lưu.
   */
  function openTaskDialog(opts) {
    opts = opts || {};
    var doc = opts.documentId ? App.store.find("documents", opts.documentId) : null;
    formDialog({
      title: "Thêm nhiệm vụ",
      submitLabel: "Lưu nhiệm vụ",
      body: fieldsHtml(
        "nt",
        { deadline: "" },
        {
          noDeadline: false,
          intro: doc
            ? "Nhiệm vụ thuộc văn bản số " + doc.number + "."
            : "Nhiệm vụ độc lập, không gắn với văn bản nào.",
        },
      ),
      onSubmit: function () {
        var dialog = document.getElementById("nt-content").closest("dialog");
        if (!validate(dialog, fieldChecks("nt"))) return false;
        var v = readFields("nt");
        v.documentId = doc ? doc.id : null;
        var task = createTask(v);
        if (!App.store.save()) return false;
        App.toast("Đã thêm nhiệm vụ.");
        if (opts.onSaved) opts.onSaved(task);
        return true;
      },
    });
  }

  window.TaskCommon = {
    fold: fold,
    dlRow: dlRow,
    docFieldsHtml: docFieldsHtml,
    readDoc: readDoc,
    docChecks: docChecks,
    isDone: isDone,
    progressOf: progressOf,
    approvedExtensions: approvedExtensions,
    addHistory: addHistory,
    docTypeOptions: docTypeOptions,
    recurrenceOptions: recurrenceOptions,
    validate: validate,
    clearErrors: clearErrors,
    fieldsHtml: fieldsHtml,
    readFields: readFields,
    fieldChecks: fieldChecks,
    createTask: createTask,
    formDialog: formDialog,
    openTaskDialog: openTaskDialog,
    appFormHtml: appFormHtml,
    readAppForm: readAppForm,
    appFormChecks: appFormChecks,
  };
})();
