/* Page script of admin-units.html. */
(function () {
  "use strict";

  var table = null;

  /** Bỏ dấu tiếng Việt và chữ hoa để so khớp tìm kiếm ("Hội Thủy" khớp "hoi thuy"). */
  function fold(text) {
    return String(text)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /** Hiện lỗi ngay dưới một ô và đánh dấu ô đó không hợp lệ (`id` lỗi là `<id>-err`). */
  function setError(id, message) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + "-err");
    err.textContent = message;
    err.hidden = false;
    var target = input._cs ? input._cs.trigger : input;
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", id + "-err");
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

  /** Trả về số việc chưa hoàn thành mà đơn vị chủ trì. */
  function openTasks(unitId) {
    return App.store.get().tasks.filter(function (t) {
      return t.leadUnitId === unitId && !t.completedAt;
    }).length;
  }

  /**
   * Kiểm tra đơn vị đã gắn với dữ liệu nào chưa (chủ trì hoặc phối hợp một việc, xử lý một đơn
   * thư).
   *
   * Vì sao: đơn vị đã có dữ liệu chỉ được ngừng sử dụng, không xóa, để việc cũ vẫn hiện tên.
   */
  function inUse(unitId) {
    var data = App.store.get();
    return (
      data.tasks.some(function (t) {
        return t.leadUnitId === unitId || (t.coordinatingUnitIds || []).indexOf(unitId) >= 0;
      }) ||
      (data.petitions || []).some(function (p) {
        return p.handlingUnitId === unitId;
      })
    );
  }

  /**
   * Trả về đơn vị khớp loại đang chọn, sắp theo tên như ứng dụng; đơn vị ngừng sử dụng chỉ hiện
   * khi bật "Hiện cả đơn vị ngừng sử dụng".
   */
  function filtered() {
    var kind = document.getElementById("n-kind").value;
    var include = document.getElementById("n-inactive").checked;
    return App.store
      .get()
      .units.filter(function (u) {
        if (kind && u.kind !== kind) return false;
        return include || !u.retired;
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name, "vi");
      });
  }

  /** Trả về HTML các nút thao tác của một đơn vị: "Sửa" và "Ngừng sử dụng" hoặc "Sử dụng lại". */
  function actionsCell(u) {
    var id = App.esc(u.id);
    return (
      '<div class="actions">' +
      '<button type="button" class="btn btn-sm" data-act="edit" data-id="' +
      id +
      '">' +
      App.icon("pencil") +
      "Sửa</button>" +
      '<button type="button" class="btn btn-sm" data-act="' +
      (u.retired ? "restore" : "retire") +
      '" data-id="' +
      id +
      '">' +
      (u.retired ? "Sử dụng lại" : "Ngừng sử dụng") +
      "</button></div>"
    );
  }

  /** Vẽ lại bảng đơn vị theo bộ lọc hiện tại và cập nhật dòng đếm. */
  function draw() {
    var rows = filtered();
    document.getElementById("n-count").textContent = "Hiển thị " + rows.length + " đơn vị";
    if (table) {
      table.update(rows);
      return;
    }
    table = App.renderTable(document.getElementById("units-table"), {
      caption: "Danh sách đơn vị",
      rows: rows,
      pageSize: 100,
      empty: { title: "Không có đơn vị nào phù hợp" },
      columns: [
        {
          key: "name",
          label: "Tên đơn vị",
          render: function (u) {
            return "<strong>" + App.esc(u.name) + "</strong>";
          },
        },
        {
          key: "kind",
          label: "Loại đơn vị",
          className: "center",
          render: function (u) {
            return App.esc(App.label("unitKind", u.kind));
          },
        },
        {
          key: "retired",
          label: "Trạng thái",
          className: "center nowrap",
          render: function (u) {
            return u.retired
              ? '<span class="badge">Ngừng sử dụng</span>'
              : '<span class="badge">' + App.icon("check") + "Đang sử dụng</span>";
          },
        },
        { key: "", label: "Thao tác", render: actionsCell },
      ],
    });
  }

  /** Mở hộp thoại thêm (không truyền đơn vị) hoặc sửa đơn vị. */
  function openForm(unit) {
    var form = document.getElementById("unit-form");
    form.reset();
    clearErrors(form);
    form.dataset.id = unit ? unit.id : "";
    document.getElementById("unit-title").textContent = unit ? "Chỉnh sửa đơn vị" : "Thêm đơn vị";
    document.getElementById("f-name").value = unit ? unit.name : "";
    var kind = document.getElementById("f-kind");
    kind.value = unit ? unit.kind : "";
    App.refreshSelect(kind);
    document.getElementById("f-rename-help").hidden = !unit;
    App.openDialog("unit-dialog");
    document.getElementById("f-name").focus();
  }

  /**
   * Kiểm tra và lưu biểu mẫu đơn vị.
   *
   * Vì sao: tên mới hiện ngay trên mọi trang vì nhiệm vụ chỉ lưu mã đơn vị.
   *
   * Tên trùng với đơn vị khác (không phân biệt dấu, hoa thường) → báo lỗi, không lưu.
   */
  function submitForm(e) {
    e.preventDefault();
    var form = e.target;
    clearErrors(form);
    var data = App.store.get();
    var id = form.dataset.id;
    var name = document.getElementById("f-name").value.trim().replace(/\s+/g, " ");
    var kind = document.getElementById("f-kind").value;
    var invalid = [];
    if (!name) {
      setError("f-name", "Nhập tên đơn vị.");
      invalid.push("f-name");
    } else if (
      data.units.some(function (u) {
        return u.id !== id && fold(u.name) === fold(name);
      })
    ) {
      setError("f-name", "Đã có đơn vị cùng tên.");
      invalid.push("f-name");
    }
    if (!kind) {
      setError("f-kind", "Chọn loại đơn vị.");
      invalid.push("f-kind");
    }
    if (invalid.length) {
      document.getElementById(invalid[0]).focus();
      return;
    }
    if (id) {
      var unit = App.store.find("units", id);
      unit.name = name;
      unit.kind = kind;
    } else {
      data.units.push({ id: App.store.newId("u"), name: name, kind: kind });
    }
    App.store.save();
    App.toast((id ? "Đã lưu " : "Đã thêm ") + name + ".");
    App.closeDialog("unit-dialog");
    draw();
  }

  /** Xử lý các nút trên dòng: sửa, ngừng sử dụng, dùng lại, xóa (đều hỏi xác nhận trừ sửa). */
  function onRowAction(e) {
    var btn = e.target.closest("button[data-act]");
    if (!btn) return;
    var unit = App.store.find("units", btn.dataset.id);
    if (!unit) return;
    var act = btn.dataset.act;
    if (act === "edit") {
      openForm(unit);
      return;
    }
    var data = App.store.get();
    var opts = {
      retire: {
        title: "Ngừng sử dụng đơn vị",
        message:
          unit.name +
          " vẫn hiện trên các nhiệm vụ cũ và trong thống kê, nhưng không còn trong danh sách chọn khi giao việc mới.",
        confirmLabel: "Ngừng sử dụng",
        danger: true,
      },
      restore: {
        title: "Dùng lại đơn vị",
        message: unit.name + " sẽ có lại trong danh sách chọn khi giao việc.",
        confirmLabel: "Dùng lại",
      },
      delete: {
        title: "Xóa đơn vị",
        message: unit.name + " chưa có nhiệm vụ hay đơn thư nào. Xóa hẳn khỏi danh sách?",
        confirmLabel: "Xóa",
        danger: true,
      },
    }[act];
    App.confirm(opts).then(function (ok) {
      if (!ok) return;
      if (act === "delete") {
        // Kiểm lại lúc xác nhận: dữ liệu có thể đã đổi ở thẻ khác.
        if (inUse(unit.id)) {
          App.toast("Đơn vị đã có nhiệm vụ, chỉ có thể ngừng sử dụng.", "error");
          return;
        }
        data.units.splice(data.units.indexOf(unit), 1);
      } else {
        unit.retired = act === "retire";
      }
      App.store.save();
      App.toast(
        (act === "delete" ? "Đã xóa " : act === "retire" ? "Đã ngừng sử dụng " : "Đã sử dụng lại ") +
          unit.name +
          ".",
      );
      draw();
    });
  }

  /** Dựng nội dung trang danh sách đơn vị. */
  function init() {
    var kinds = Object.keys(App.LABELS.unitKind)
      .map(function (k) {
        return '<option value="' + k + '">' + App.esc(App.LABELS.unitKind[k]) + "</option>";
      })
      .join("");
    document.getElementById("page").innerHTML =
      '<div class="page-header"><div class="actions"><button type="button" class="btn btn-primary" id="add-unit">' +
      App.icon("plus") +
      "Thêm đơn vị</button></div></div>" +
      '<div class="card units-filter">' +
      '<div class="field"><label for="n-kind">Loại đơn vị</label><select class="select" id="n-kind">' +
      '<option value="">Tất cả</option>' +
      kinds +
      "</select></div>" +
      '<label class="switch-label"><input type="checkbox" role="switch" class="switch" id="n-inactive">Hiện cả đơn vị ngừng sử dụng</label></div>' +
      '<p class="small muted tabular" id="n-count" aria-live="polite"></p>' +
      '<div class="card card-flush" id="units-table"></div>' +
      '<dialog class="dialog" id="unit-dialog" aria-labelledby="unit-title"><form id="unit-form" novalidate>' +
      '<div class="dialog-header"><h2 id="unit-title">Thêm đơn vị</h2>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      "</button></div>" +
      '<div class="dialog-body"><div class="form-grid">' +
      '<div class="field span-2"><label for="f-name">Tên đơn vị </label>' +
      '<input id="f-name" name="name" autocomplete="off" required>' +
      '<p class="help" id="f-rename-help" hidden>Đổi tên sẽ cập nhật ngay trên mọi nhiệm vụ của đơn vị.</p>' +
      '<p class="error" id="f-name-err" hidden></p></div>' +
      '<div class="field span-2"><label for="f-kind">Loại đơn vị </label>' +
      '<select class="select" id="f-kind" name="kind" required data-placeholder="Chọn loại…">' +
      '<option value="">Chọn loại…</option>' +
      kinds +
      '</select><p class="error" id="f-kind-err" hidden></p></div>' +
      "</div></div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></div></form></dialog>';

    document.getElementById("n-kind").addEventListener("change", draw);
    document.getElementById("n-inactive").addEventListener("change", draw);
    document.getElementById("add-unit").addEventListener("click", function () {
      openForm(null);
    });
    document.getElementById("unit-form").addEventListener("submit", submitForm);
    document.getElementById("units-table").addEventListener("click", onRowAction);
    draw();
  }

  App.page(init);
})();
