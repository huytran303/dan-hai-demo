/* Page script of index.html. */
(function () {
  "use strict";

  var DEMO_PASSWORD = "matkhau";

  /**
   * Hiện hoặc xóa lỗi ngay dưới một ô nhập.
   *
   * @param input - Ô nhập có `aria-describedby` trỏ tới phần tử lỗi.
   * @param message - Câu lỗi tiếng Việt; rỗng → xóa lỗi.
   */
  function setFieldError(input, message) {
    var el = document.getElementById(input.id + "-error");
    el.textContent = message || "";
    el.hidden = !message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  /**
   * Hiện hoặc ẩn thông báo lỗi chung của biểu mẫu (sai tài khoản, tài khoản bị khóa).
   *
   * @param message - Câu lỗi; rỗng → ẩn.
   */
  function setFormError(message) {
    var el = document.getElementById("login-error");
    el.textContent = message || "";
    el.hidden = !message;
  }

  /**
   * Kiểm tra hai ô bắt buộc, hiện lỗi cạnh ô trống và đưa tiêu điểm về ô trống đầu tiên.
   *
   * @returns `true` khi cả hai ô đã có giá trị.
   */
  function validate(username, password) {
    var firstInvalid = null;
    [
      [username, "Nhập tên đăng nhập."],
      [password, "Nhập mật khẩu."],
    ].forEach(function (pair) {
      var empty = !pair[0].value.trim();
      setFieldError(pair[0], empty ? pair[1] : "");
      if (empty && !firstInvalid) firstInvalid = pair[0];
    });
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  /**
   * Gắn hành vi cho trang đăng nhập: kiểm tra ô trống, đăng nhập qua `App.login`, nút hiện mật
   * khẩu, và các nút điền sẵn tài khoản dùng thử.
   *
   * Vì sao: `App.login` ghi người dùng và vai trò hiện tại, nên sau khi đăng nhập mọi trang
   * trong khung đều hiện đúng tên và quyền.
   *
   * Sai tên đăng nhập hoặc tài khoản bị khóa → câu lỗi chung ở đầu biểu mẫu, tiêu điểm về ô tên.
   */
  function init() {
    var form = document.getElementById("login-form");
    var username = document.getElementById("username");
    var password = document.getElementById("password");
    var toggle = document.getElementById("password-toggle");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      setFormError("");
      if (!validate(username, password)) return;
      var result = App.login(username.value, password.value);
      if (!result.ok) {
        setFormError(result.message);
        username.setAttribute("aria-invalid", "true");
        username.focus();
        username.select();
        return;
      }
      window.location.href = "overview.html";
    });

    [username, password].forEach(function (input) {
      input.addEventListener("input", function () {
        if (input.value.trim()) setFieldError(input, "");
      });
    });

    toggle.addEventListener("click", function () {
      var show = password.type === "password";
      password.type = show ? "text" : "password";
      toggle.textContent = show ? "Ẩn" : "Hiện";
      toggle.setAttribute("aria-pressed", show ? "true" : "false");
      toggle.setAttribute("aria-label", show ? "Ẩn mật khẩu" : "Hiện mật khẩu");
    });
    toggle.setAttribute("aria-label", "Hiện mật khẩu");

    document.querySelectorAll("[data-demo-user]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        username.value = btn.dataset.demoUser;
        password.value = DEMO_PASSWORD;
        setFieldError(username, "");
        setFieldError(password, "");
        setFormError("");
        form.querySelector(".login-submit").focus();
      });
    });

    username.focus();
  }

  App.page(init);
})();
