/* Page script of admin-users.html. */
(function () {
  "use strict";

  var ROLES = ["admin", "office", "standing"];
  var USERNAME_RE = /^[a-z0-9._]{3,32}$/;
  var MIN_PASSWORD = 8;
  var table = null;

  /**
   * Hiện lỗi ngay dưới một ô nhập (hoặc ô chọn) và đánh dấu ô đó không hợp lệ.
   *
   * @param id - `id` của ô; đoạn lỗi có `id` là `<id>-err`.
   */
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

  /** Trả về số quản trị viên đang hoạt động (không bị khóa). */
  function activeAdmins() {
    return App.store.get().accounts.filter(function (a) {
      return a.role === "admin" && !a.locked;
    }).length;
  }

  /**
   * Trả về lý do không được khóa (hoặc hạ quyền) một tài khoản, hoặc chuỗi rỗng nếu được.
   *
   * Vì sao: hệ thống luôn phải còn ít nhất một quản trị viên mở được màn hình quản trị, và
   * người đang dùng không tự khóa mình ra ngoài.
   */
  function protectReason(account) {
    var me = App.currentUser();
    if (me && me.id === account.id) return "Không thể tự khóa hoặc hạ quyền tài khoản đang dùng.";
    if (account.role === "admin" && !account.locked && activeAdmins() <= 1) {
      return "Đây là quản trị viên duy nhất đang hoạt động.";
    }
    return "";
  }

  /**
   * Sinh mật khẩu tạm 10 ký tự, bỏ các ký tự dễ nhầm (0/O, 1/l/I).
   *
   * Vì sao: người dùng đọc mật khẩu qua điện thoại hoặc giấy, nên tránh ký tự giống nhau.
   */
  function tempPassword() {
    var chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
    var bytes = new Uint32Array(10);
    crypto.getRandomValues(bytes);
    return Array.prototype.map
      .call(bytes, function (b) {
        return chars[b % chars.length];
      })
      .join("");
  }

  /** Trả về danh sách tài khoản khớp ô tìm kiếm (không phân biệt dấu) và bộ lọc vai trò. */
  function filtered() {
    var q = fold(document.getElementById("u-search").value.trim());
    var role = document.getElementById("u-role").value;
    return App.store.get().accounts.filter(function (a) {
      if (role && a.role !== role) return false;
      return !q || fold(a.fullName + " " + a.username + " " + a.position).indexOf(q) >= 0;
    });
  }

  /** Bỏ dấu tiếng Việt và chữ hoa để so khớp tìm kiếm ("Đức" khớp "duc"). */
  function fold(text) {
    return String(text)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /** Trả về HTML các nút thao tác của một dòng; nút khóa bị vô hiệu kèm lý do khi cần. */
  function actionsCell(a) {
    var reason = a.locked ? "" : protectReason(a);
    var lockBtn = a.locked
      ? '<button type="button" class="btn btn-sm" data-act="unlock" data-id="' +
        App.esc(a.id) +
        '">' +
        App.icon("lock-open") +
        "Mở khóa</button>"
      : '<button type="button" class="btn btn-sm" data-act="lock" data-id="' +
        App.esc(a.id) +
        '"' +
        (reason ? ' disabled aria-describedby="why-' + App.esc(a.id) + '"' : "") +
        ">" +
        App.icon("lock") +
        "Khóa</button>";
    return (
      '<div class="actions">' +
      '<button type="button" class="btn btn-sm" data-act="edit" data-id="' +
      App.esc(a.id) +
      '">' +
      App.icon("pencil") +
      "Sửa</button>" +
      lockBtn +
      '<button type="button" class="btn btn-sm" data-act="reset" data-id="' +
      App.esc(a.id) +
      '">' +
      App.icon("key-round") +
      "Đặt lại mật khẩu</button></div>" +
      (reason
        ? '<p class="small muted users-why" id="why-' +
          App.esc(a.id) +
          '">' +
          App.esc(reason) +
          "</p>"
        : "")
    );
  }

  /** Vẽ lại bảng tài khoản theo bộ lọc hiện tại. */
  function draw() {
    var rows = filtered();
    if (table) {
      table.update(rows);
      return;
    }
    var me = App.currentUser();
    table = App.renderTable(document.getElementById("users-table"), {
      caption: "Danh sách tài khoản",
      rows: rows,
      pageSize: 50,
      empty: {
        title: "Không có tài khoản nào phù hợp",
        text: "Thử bỏ bộ lọc vai trò hoặc tìm bằng từ khóa khác.",
      },
      columns: [
        {
          key: "fullName",
          label: "Họ và tên",
          render: function (a) {
            return (
              "<strong>" +
              App.esc(a.fullName) +
              "</strong>" +
              (me && me.id === a.id ? ' <span class="muted small">(tài khoản đang dùng)</span>' : "") +
              (a.mustChangePassword
                ? '<br><span class="small muted">Chờ đổi mật khẩu lần đầu</span>'
                : "")
            );
          },
        },
        {
          key: "username",
          label: "Tên đăng nhập",
          render: function (a) {
            return '<span translate="no">' + App.esc(a.username) + "</span>";
          },
        },
        {
          key: "role",
          label: "Vai trò",
          render: function (a) {
            return App.esc(App.label("role", a.role));
          },
        },
        { key: "position", label: "Chức vụ" },
        {
          key: "locked",
          label: "Trạng thái",
          render: function (a) {
            return a.locked
              ? '<span class="badge">' + App.icon("lock") + "Đã khóa</span>"
              : '<span class="badge">' + App.icon("check") + "Đang hoạt động</span>";
          },
        },
        {
          key: "lastLoginAt",
          label: "Đăng nhập gần nhất",
          className: "num",
          render: function (a) {
            return a.lastLoginAt
              ? App.esc(App.fmtDateTime(a.lastLoginAt))
              : '<span class="muted">Chưa đăng nhập</span>';
          },
        },
        { key: "", label: "Thao tác", render: actionsCell },
      ],
    });
  }

  /**
   * Mở hộp thoại thêm (không truyền tài khoản) hoặc sửa tài khoản.
   *
   * Sửa: tên đăng nhập không đổi được, không có ô mật khẩu; ô vai trò bị khóa kèm lý do khi
   * tài khoản được bảo vệ (chính mình hoặc quản trị viên cuối cùng).
   */
  function openForm(account) {
    var form = document.getElementById("user-form");
    form.reset();
    clearErrors(form);
    form.dataset.id = account ? account.id : "";
    document.getElementById("user-title").textContent = account
      ? "Sửa tài khoản"
      : "Thêm tài khoản";
    var username = document.getElementById("f-username");
    var role = document.getElementById("f-role");
    document.getElementById("f-fullname").value = account ? account.fullName : "";
    username.value = account ? account.username : "";
    username.disabled = !!account;
    document.getElementById("f-username-help").textContent = account
      ? "Tên đăng nhập không đổi được sau khi tạo."
      : "Chữ thường không dấu, số, dấu chấm; ví dụ: nam.nv";
    document.getElementById("f-position").value = account ? account.position : "";
    role.value = account ? account.role : "office";
    var reason = account && account.role === "admin" ? protectReason(account) : "";
    role.disabled = !!reason;
    var roleHelp = document.getElementById("f-role-help");
    roleHelp.textContent = reason ? reason + " Không đổi được vai trò." : "";
    roleHelp.hidden = !reason;
    App.refreshSelect(role);
    document.getElementById("f-password-row").hidden = !!account;
    App.openDialog("user-dialog");
    document.getElementById("f-fullname").focus();
  }

  /**
   * Kiểm tra và lưu biểu mẫu tài khoản; lỗi hiện cạnh ô và đưa con trỏ về ô sai đầu tiên.
   *
   * Tên đăng nhập trùng (không phân biệt hoa thường) → báo lỗi, không lưu.
   */
  function submitForm(e) {
    e.preventDefault();
    var form = e.target;
    clearErrors(form);
    var data = App.store.get();
    var id = form.dataset.id;
    var fullName = document.getElementById("f-fullname").value.trim();
    var username = document.getElementById("f-username").value.trim().toLowerCase();
    var position = document.getElementById("f-position").value.trim();
    var role = document.getElementById("f-role").value;
    var password = document.getElementById("f-password").value;
    var invalid = [];
    if (!fullName) {
      setError("f-fullname", "Nhập họ và tên.");
      invalid.push("f-fullname");
    }
    if (!id) {
      if (!username) {
        setError("f-username", "Nhập tên đăng nhập.");
        invalid.push("f-username");
      } else if (!USERNAME_RE.test(username)) {
        setError("f-username", "Chỉ dùng chữ thường không dấu, số, dấu chấm; từ 3 ký tự.");
        invalid.push("f-username");
      } else if (
        data.accounts.some(function (a) {
          return a.username.toLowerCase() === username;
        })
      ) {
        setError("f-username", "Tên đăng nhập này đã có người dùng.");
        invalid.push("f-username");
      }
    }
    if (!role) {
      setError("f-role", "Chọn vai trò.");
      invalid.push("f-role");
    }
    if (!position) {
      setError("f-position", "Nhập chức vụ.");
      invalid.push("f-position");
    }
    if (!id && password.length < MIN_PASSWORD) {
      setError(
        "f-password",
        password ? "Mật khẩu cần ít nhất " + MIN_PASSWORD + " ký tự." : "Nhập mật khẩu ban đầu.",
      );
      invalid.push("f-password");
    }
    if (invalid.length) {
      document.getElementById(invalid[0]).focus();
      return;
    }
    if (id) {
      var acc = App.store.find("accounts", id);
      acc.fullName = fullName;
      acc.position = position;
      // Ô vai trò bị khóa với tài khoản được bảo vệ, nên vai trò cũ giữ nguyên.
      if (!document.getElementById("f-role").disabled) acc.role = role;
      App.store.save();
      App.toast("Đã lưu tài khoản " + acc.username + ".");
    } else {
      data.accounts.push({
        id: App.store.newId("a"),
        username: username,
        fullName: fullName,
        position: position,
        role: role,
        locked: false,
        lastLoginAt: null,
        mustChangePassword: true,
      });
      App.store.save();
      App.toast("Đã tạo tài khoản " + username + ".");
    }
    App.closeDialog("user-dialog");
    draw();
  }

  /** Khóa hoặc mở khóa một tài khoản sau khi người dùng xác nhận. */
  function toggleLock(account, lock) {
    if (lock && protectReason(account)) return;
    App.confirm({
      title: lock ? "Khóa tài khoản" : "Mở khóa tài khoản",
      message: lock
        ? account.fullName +
          " sẽ không đăng nhập được cho đến khi được mở khóa. Dữ liệu đã nhập vẫn giữ nguyên."
        : account.fullName + " sẽ đăng nhập lại được bằng mật khẩu hiện có.",
      confirmLabel: lock ? "Khóa" : "Mở khóa",
      danger: lock,
    }).then(function (ok) {
      if (!ok) return;
      account.locked = lock;
      App.store.save();
      App.toast((lock ? "Đã khóa " : "Đã mở khóa ") + account.username + ".");
      draw();
    });
  }

  /**
   * Đặt lại mật khẩu sau khi xác nhận, rồi hiện mật khẩu tạm đúng một lần.
   *
   * Vì sao: bản thật chỉ lưu mã băm, nên sau khi đóng hộp thoại không xem lại được mật khẩu
   * tạm; người dùng phải đổi mật khẩu ở lần đăng nhập kế tiếp.
   */
  function resetPassword(account) {
    App.confirm({
      title: "Đặt lại mật khẩu",
      message:
        "Mật khẩu hiện tại của " +
        account.fullName +
        " sẽ không dùng được nữa. Hệ thống tạo một mật khẩu tạm để chuyển cho người dùng.",
      confirmLabel: "Đặt lại",
    }).then(function (ok) {
      if (!ok) return;
      account.mustChangePassword = true;
      App.store.save();
      document.getElementById("pw-user").textContent =
        account.fullName + " (" + account.username + ")";
      document.getElementById("pw-value").textContent = tempPassword();
      App.openDialog("pw-dialog");
      draw();
    });
  }

  /** Dựng nội dung trang quản lý tài khoản. */
  function init() {
    var roleOptions = ROLES.map(function (r) {
      return '<option value="' + r + '">' + App.esc(App.label("role", r)) + "</option>";
    }).join("");
    document.getElementById("page").innerHTML =
      '<div class="page-header"><div><p>Tài khoản đăng nhập của Thường trực và Văn phòng Đảng ủy. Quản trị viên tạo tài khoản, khóa khi người dùng nghỉ việc và đặt lại mật khẩu khi người dùng quên.</p></div>' +
      '<div class="actions"><button type="button" class="btn btn-primary" id="add-user">' +
      App.icon("plus") +
      "Thêm tài khoản</button></div></div>" +
      '<div class="toolbar" role="search" aria-label="Lọc tài khoản">' +
      '<div class="field field-grow"><label for="u-search">Tìm kiếm</label>' +
      '<input type="search" id="u-search" autocomplete="off" spellcheck="false" placeholder="Họ tên, tên đăng nhập, chức vụ…"></div>' +
      '<div class="field"><label for="u-role">Vai trò</label><select class="select" id="u-role">' +
      '<option value="">Tất cả vai trò</option>' +
      roleOptions +
      "</select></div></div>" +
      '<div class="card card-flush" id="users-table"></div>' +
      // Add / edit dialog
      '<dialog class="dialog" id="user-dialog" aria-labelledby="user-title"><form id="user-form" novalidate>' +
      '<div class="dialog-header"><h2 id="user-title">Thêm tài khoản</h2>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      "</button></div>" +
      '<div class="dialog-body"><div class="form-grid">' +
      '<div class="field span-2"><label for="f-fullname">Họ và tên <span class="req">*</span></label>' +
      '<input id="f-fullname" name="fullName" autocomplete="off" required><p class="error" id="f-fullname-err" hidden></p></div>' +
      '<div class="field"><label for="f-username">Tên đăng nhập <span class="req">*</span></label>' +
      '<input id="f-username" name="username" autocomplete="off" spellcheck="false" autocapitalize="none" required translate="no">' +
      '<p class="help" id="f-username-help"></p><p class="error" id="f-username-err" hidden></p></div>' +
      '<div class="field"><label for="f-role">Vai trò <span class="req">*</span></label>' +
      '<select class="select" id="f-role" name="role" required>' +
      roleOptions +
      '</select><p class="help" id="f-role-help" hidden></p><p class="error" id="f-role-err" hidden></p></div>' +
      '<div class="field span-2"><label for="f-position">Chức vụ <span class="req">*</span></label>' +
      '<input id="f-position" name="position" autocomplete="off" required placeholder="Ví dụ: Chuyên viên Văn phòng Đảng ủy…"><p class="error" id="f-position-err" hidden></p></div>' +
      '<div class="field span-2" id="f-password-row"><label for="f-password">Mật khẩu ban đầu <span class="req">*</span></label>' +
      '<input type="password" id="f-password" name="password" autocomplete="new-password" minlength="' +
      MIN_PASSWORD +
      '" required>' +
      '<p class="help">Ít nhất ' +
      MIN_PASSWORD +
      " ký tự. Người dùng phải đổi mật khẩu này ở lần đăng nhập đầu tiên.</p>" +
      '<p class="error" id="f-password-err" hidden></p></div>' +
      "</div></div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></div></form></dialog>' +
      // Temporary password dialog
      '<dialog class="dialog dialog-sm" id="pw-dialog" aria-labelledby="pw-title"><form method="dialog">' +
      '<div class="dialog-header"><h2 id="pw-title">Mật khẩu tạm</h2></div>' +
      '<div class="dialog-body users-pw"><p>Mật khẩu tạm của <strong id="pw-user"></strong>:</p>' +
      '<p class="users-pw-value" translate="no"><code id="pw-value"></code></p>' +
      '<p class="notice notice-warning">' +
      App.icon("triangle-alert") +
      "<span>Mật khẩu này chỉ hiện một lần. Ghi lại và chuyển cho người dùng; họ phải đổi mật khẩu ở lần đăng nhập kế tiếp.</span></p></div>" +
      '<div class="dialog-footer"><button class="btn btn-primary" value="ok">Đã ghi lại</button></div></form></dialog>';

    document.getElementById("u-search").addEventListener("input", draw);
    document.getElementById("u-role").addEventListener("change", draw);
    document.getElementById("add-user").addEventListener("click", function () {
      openForm(null);
    });
    document.getElementById("user-form").addEventListener("submit", submitForm);
    document.getElementById("pw-dialog").addEventListener("close", function () {
      // Xóa mật khẩu tạm khỏi DOM sau khi đóng để không xem lại được.
      document.getElementById("pw-value").textContent = "";
    });
    document.getElementById("users-table").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var account = App.store.find("accounts", btn.dataset.id);
      if (!account) return;
      if (btn.dataset.act === "edit") openForm(account);
      else if (btn.dataset.act === "lock") toggleLock(account, true);
      else if (btn.dataset.act === "unlock") toggleLock(account, false);
      else if (btn.dataset.act === "reset") resetPassword(account);
    });
    draw();
  }

  App.page(init);
})();
