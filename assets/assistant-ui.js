/*
 * "Trợ lý Đan Hải" (SPEC feat-assistant): the conversation component shared by assistant.html and
 * the chat bubble, and the bubble itself. Mock behavior only: answers are canned, nothing is sent
 * anywhere. Exposes one global, `AssistantUI`. Loaded after app.js on every page with the shell.
 */
(function () {
  "use strict";

  var esc = App.esc;
  var MAX_MESSAGES = 20;
  var MAX_FILES = 3;
  var MAX_MB = 10;
  var ANSWER_MS = 1500;
  var PANEL_KEY = "danhai-demo-assistant-panel";
  // The bubble is never offered next to petition data, on the assistant page, or without the shell.
  var NO_BUBBLE = ["petitions", "petition-detail", "assistant"];
  var DISCLAIMER = "Nội dung do AI tạo, cần đối chiếu với tệp gốc trước khi sử dụng.";
  var FAILURES = {
    timeout: "Quá thời gian chờ trả lời. Tệp có thể quá dài; gửi lại hoặc hỏi ngắn gọn hơn.",
    rate_limited: "Dịch vụ AI đang quá tải. Chờ một lúc rồi gửi lại.",
    api_error: "Dịch vụ AI đang gặp lỗi. Gửi lại sau ít phút.",
    auth_error: "Hệ thống chưa kết nối được dịch vụ AI. Báo quản trị viên kiểm tra cấu hình.",
    refusal: "Trợ lý từ chối trả lời câu hỏi này.",
    truncated: "Câu trả lời quá dài nên bị cắt. Hỏi hẹp hơn, ví dụ từng phần của tệp.",
    invalid_output: "Câu trả lời không đúng định dạng. Gửi lại câu hỏi.",
  };
  var SUGGESTIONS = [
    "Tóm tắt văn bản này",
    "Lập bảng nhiệm vụ theo đơn vị",
    "Liệt kê các mốc thời hạn trong tệp",
  ];

  var waitingId = null; // conversation waiting for an answer (one at a time in the demo)

  /* ---------------- Store ---------------- */

  /** Trả về khối dữ liệu trợ lý; dữ liệu đã lưu từ trước chưa có khối này → lấy từ dữ liệu mẫu. */
  function store() {
    var data = App.store.get();
    if (!data.assistant) {
      data.assistant = JSON.parse(JSON.stringify(window.DEMO_SEED.assistant));
      App.store.save();
    }
    return data.assistant;
  }

  /** Trả về các hội thoại đã lưu, mới trước. */
  function conversations() {
    return store()
      .conversations.slice()
      .sort(function (a, b) {
        return a.updatedAt < b.updatedAt ? 1 : -1;
      });
  }

  function findConv(id) {
    return (
      store().conversations.filter(function (c) {
        return c.id === id;
      })[0] || null
    );
  }

  /** Hội thoại nháp: chưa lưu, chỉ vào danh sách khi có câu hỏi hoặc tệp đầu tiên. */
  function newDraft() {
    return { id: null, title: "Hội thoại mới", files: [], pending: [], messages: [] };
  }

  function persist(conv, title) {
    if (!conv.id) {
      conv.id = App.store.newId("c");
      conv.title = title.slice(0, 80);
      conv.createdAt = App.nowStamp();
      store().conversations.push(conv);
    }
    conv.updatedAt = App.nowStamp();
    App.store.save();
  }

  function questionsUsed(conv) {
    return conv.messages.filter(function (m) {
      return m.role === "user";
    }).length;
  }

  /** Trả về ngày tương đối: "Hôm nay, 09:20", "Hôm qua", "3 ngày trước" hoặc dd/mm/yyyy. */
  function relDate(stamp) {
    var d = App.diffDays(stamp, App.TODAY);
    if (d <= 0) return "Hôm nay, " + stamp.slice(11, 16);
    if (d === 1) return "Hôm qua";
    if (d < 7) return d + " ngày trước";
    return App.fmtDate(stamp);
  }

  /* ---------------- Mock answers ---------------- */

  /** Trả về câu trả lời mẫu: tiêu đề, đoạn văn có chữ đậm, danh sách và một bảng. */
  function cannedAnswer(question) {
    if (/hạn|mốc/i.test(question)) {
      return [
        { type: "h", text: "Các mốc thời hạn trong tệp" },
        { type: "p", text: "Tệp nêu **5 mốc thời hạn**, trong đó 2 mốc rơi vào tháng 4/2027." },
        {
          type: "ul",
          items: ["Mốc gần nhất là **31/3/2027**: kiện toàn ban chỉ đạo.", "Một mốc ghi “hằng quý”, không có ngày cụ thể."],
        },
        {
          type: "table",
          title: "Mốc thời hạn trong tệp",
          columns: ["Thời hạn", "Nội dung", "Đơn vị chủ trì"],
          rows: [
            ["31/3/2027", "Kiện toàn ban chỉ đạo", "Ủy ban nhân dân xã"],
            ["15/4/2027", "Hoàn thành rà soát danh sách", "Ban Xây dựng Đảng"],
            ["30/4/2027", "Gửi báo cáo sơ bộ", "Văn phòng Đảng ủy"],
            ["31/5/2027", "Tổ chức hội nghị triển khai", "Ủy ban Mặt trận Tổ quốc Việt Nam xã"],
            ["Hằng quý", "Báo cáo kết quả thực hiện", "Các chi bộ trực thuộc"],
          ],
        },
      ];
    }
    return [
      { type: "h", text: "Nhiệm vụ theo đơn vị" },
      { type: "p", text: "Tệp giao **6 nhiệm vụ** cho 4 đơn vị. Văn phòng Đảng ủy chủ trì nhiều việc nhất." },
      {
        type: "ol",
        items: [
          "**Văn phòng Đảng ủy**: tham mưu triển khai và tổng hợp báo cáo.",
          "**Ủy ban nhân dân xã**: xây dựng kế hoạch thực hiện.",
          "**Hội Liên hiệp Phụ nữ xã** và **Hội Nông dân xã**: tuyên truyền đến hội viên.",
        ],
      },
      {
        type: "table",
        title: "Nhiệm vụ theo đơn vị chủ trì",
        columns: ["Đơn vị chủ trì", "Nội dung", "Đơn vị phối hợp", "Thời hạn"],
        rows: [
          ["Văn phòng Đảng ủy", "Tham mưu quán triệt, triển khai văn bản", "", "31/3/2027"],
          ["Văn phòng Đảng ủy", "Tổng hợp báo cáo kết quả", "Các chi bộ trực thuộc", "30/6/2027"],
          ["Ủy ban nhân dân xã", "Xây dựng kế hoạch thực hiện", "Ủy ban Mặt trận Tổ quốc Việt Nam xã", "15/4/2027"],
          ["Ủy ban nhân dân xã", "Bố trí kinh phí thực hiện", "", "30/4/2027"],
          ["Hội Liên hiệp Phụ nữ xã", "Tuyên truyền đến hội viên", "", "30/4/2027"],
          ["Hội Nông dân xã", "Tuyên truyền đến hội viên", "", "30/4/2027"],
        ],
      },
    ];
  }

  /* ---------------- Rendering helpers ---------------- */

  /** Chữ in đậm kiểu `**...**` thành `<strong>`, sau khi đã thoát HTML. */
  function inline(text) {
    return esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function fileChips(names) {
    return (
      '<ul class="as-files">' +
      names
        .map(function (n) {
          return '<li><span class="file-chip">' + App.icon("paperclip") + esc(n) + "</span></li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function tableHtml(block, key, prefix) {
    var id = prefix + "-tb-" + key;
    return (
      '<div class="as-table"><strong id="' +
      id +
      '">' +
      esc(block.title) +
      '</strong><div class="table-wrap" role="region" tabindex="0" aria-labelledby="' +
      id +
      '"><table class="table"><thead><tr>' +
      block.columns
        .map(function (c) {
          return '<th scope="col">' + esc(c) + "</th>";
        })
        .join("") +
      "</tr></thead><tbody>" +
      block.rows
        .map(function (r) {
          return (
            "<tr>" +
            r
              .map(function (c) {
                return (/^\d[\d.,%]*$/.test(c) ? '<td class="num tabular">' : "<td>") + esc(c) + "</td>";
              })
              .join("") +
            "</tr>"
          );
        })
        .join("") +
      '</tbody></table></div><div class="actions"><button type="button" class="btn btn-sm" data-act="xlsx" data-key="' +
      key +
      '">' +
      App.icon("download") +
      'Tải Excel</button><button type="button" class="btn btn-sm" data-act="copy" data-key="' +
      key +
      '">' +
      App.icon("copy") +
      "Sao chép</button></div></div>"
    );
  }

  function blockHtml(b, key, prefix) {
    if (b.type === "h") return "<h3>" + esc(b.text) + "</h3>";
    if (b.type === "p") return "<p>" + inline(b.text) + "</p>";
    if (b.type === "ul" || b.type === "ol") {
      return (
        "<" +
        b.type +
        ">" +
        b.items
          .map(function (i) {
            return "<li>" + inline(i) + "</li>";
          })
          .join("") +
        "</" +
        b.type +
        ">"
      );
    }
    if (b.type === "table") return tableHtml(b, key, prefix);
    return "";
  }

  function slug(text) {
    return text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
  }

  /**
   * Chép bảng vào bộ nhớ tạm ở hai dạng: HTML (dán vào Word, Excel thành bảng) và chữ cách nhau
   * bằng Tab (dán vào Excel thành ô).
   */
  function copyTable(b) {
    var cell = function (tag) {
      return function (c) {
        return "<" + tag + ">" + esc(c) + "</" + tag + ">";
      };
    };
    var html =
      "<table><thead><tr>" +
      b.columns.map(cell("th")).join("") +
      "</tr></thead><tbody>" +
      b.rows
        .map(function (r) {
          return "<tr>" + r.map(cell("td")).join("") + "</tr>";
        })
        .join("") +
      "</tbody></table>";
    var text = [b.columns]
      .concat(b.rows)
      .map(function (r) {
        return r.join("\t");
      })
      .join("\r\n");
    var copied = false;
    var onCopy = function (e) {
      e.clipboardData.setData("text/html", html);
      e.clipboardData.setData("text/plain", text);
      e.preventDefault();
      copied = true;
    };
    document.addEventListener("copy", onCopy);
    try {
      document.execCommand("copy");
    } finally {
      document.removeEventListener("copy", onCopy);
    }
    if (copied) App.toast("Đã sao chép bảng. Dán vào Word hoặc Excel để dùng.");
    else App.toast("Trình duyệt không cho sao chép. Dùng nút “Tải Excel”.", "error");
  }

  /** Trả về lỗi của tệp đã chọn, hoặc chuỗi rỗng nếu dùng được. */
  function fileError(file) {
    var ext = (file.name.split(".").pop() || "").toLowerCase();
    if (ext === "doc") {
      return "Trợ lý chưa đọc được tệp .doc (Word 97–2003). Mở tệp bằng Word, lưu lại thành .docx hoặc PDF rồi tải tệp mới lên.";
    }
    if (ext === "xls") {
      return "Trợ lý chưa đọc được tệp .xls (Excel 97–2003). Mở tệp bằng Excel, lưu lại thành .xlsx hoặc PDF rồi tải tệp mới lên.";
    }
    if (["pdf", "docx", "xlsx", "jpg", "jpeg", "png"].indexOf(ext) < 0) {
      return "Chỉ nhận tệp PDF, Word (.docx), Excel (.xlsx) hoặc ảnh JPG, PNG.";
    }
    if (file.size > MAX_MB * 1024 * 1024) return "Tệp lớn hơn 10 MB. Chọn tệp nhỏ hơn hoặc tách tệp.";
    return "";
  }

  /* ---------------- Conversation component ---------------- */

  /**
   * Dựng khung hội thoại (nội dung, khung soạn câu hỏi, hộp thoại đính kèm) vào `root`.
   *
   * @param root - Phần tử chứa, dạng cột flex; nội dung cũ bị thay.
   * @param opts - `prefix`: tiền tố `id` để không trùng; `onChange(conv)`: gọi sau mỗi lần vẽ lại,
   *   để trang cập nhật tiêu đề, danh sách, đường dẫn.
   * @returns `{ open(conv | null), current(), attachFromDoc(doc, fileName), focus() }`.
   */
  function chat(root, opts) {
    var p = opts.prefix;
    var current = newDraft();
    var fromDoc = null;
    var uploaded = false;

    root.innerHTML =
      '<div class="as-log" role="log" aria-label="Nội dung hội thoại"></div>' +
      '<div class="as-composer"></div>' +
      '<dialog class="dialog dialog-sm" aria-labelledby="' +
      p +
      '-attach-title"><form novalidate>' +
      '<div class="dialog-header"><h2 id="' +
      p +
      '-attach-title">Đính kèm tệp</h2>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      App.icon("x") +
      '</button></div><div class="dialog-body stack">' +
      '<div class="field"><span class="label">Tệp <span class="req">*</span></span>' +
      '<div class="file-pick"><label class="btn" for="' +
      p +
      '-file">' +
      App.icon("paperclip") +
      'Chọn tệp</label><input type="file" id="' +
      p +
      '-file" class="visually-hidden" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.doc,.xls" aria-describedby="' +
      p +
      "-help " +
      p +
      '-err">' +
      '<span class="small as-pick-name"></span></div>' +
      '<p class="help as-source"></p>' +
      '<p class="help" id="' +
      p +
      '-help">PDF, Word (.docx), Excel (.xlsx) hoặc ảnh JPG, PNG. Mỗi tệp tối đa 10 MB, mỗi hội thoại tối đa 3 tệp.</p>' +
      '<p class="error" id="' +
      p +
      '-err" role="alert" hidden></p></div>' +
      '<label class="check"><input type="checkbox" class="as-confirm" required>' +
      "<span>Tệp này không phải đơn thư và không chứa thông tin người khiếu nại, tố cáo</span></label></div>" +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary as-upload" disabled>' +
      App.icon("upload") +
      "Tải lên</button></div></form></dialog>";

    var log = root.querySelector(".as-log");
    var box = root.querySelector(".as-composer");
    var dialog = root.querySelector("dialog");
    var fileInput = dialog.querySelector('input[type="file"]');
    var confirmBox = dialog.querySelector(".as-confirm");
    var upload = dialog.querySelector(".as-upload");
    var q = function (cls) {
      return root.querySelector(cls);
    };

    function canAsk() {
      return !App.aiBudget().reached && questionsUsed(current) < MAX_MESSAGES && waitingId === null;
    }

    function messageHtml(m, index) {
      if (m.role === "user") {
        return (
          '<div class="as-msg-user"><span class="visually-hidden">Câu hỏi: </span>' +
          esc(m.text) +
          (m.files && m.files.length ? fileChips(m.files) : "") +
          "</div>"
        );
      }
      if (m.failureReason) {
        return (
          '<div class="card as-msg-ai as-failed"><p class="as-failed-text">' +
          App.icon("circle-alert") +
          "<span>Trợ lý Đan Hải chưa trả lời được. " +
          esc(FAILURES[m.failureReason] || FAILURES.api_error) +
          '</span></p><div><button type="button" class="btn btn-sm" data-act="retry" data-index="' +
          index +
          '"' +
          (canAsk() ? "" : " disabled") +
          ">" +
          App.icon("rotate-ccw") +
          "Gửi lại</button></div></div>"
        );
      }
      return (
        '<article class="card as-msg-ai" aria-label="Trả lời của Trợ lý Đan Hải">' +
        m.blocks
          .map(function (b, j) {
            return blockHtml(b, index + "-" + j, p);
          })
          .join("") +
        '<p class="small muted">' +
        DISCLAIMER +
        "</p></article>"
      );
    }

    function startHtml() {
      return (
        '<div class="as-start">' +
        App.emptyState({
          icon: "message-square",
          title: "Hỏi Trợ lý Đan Hải về tệp của cơ quan",
          text: "Đính kèm tệp PDF, Word, Excel hoặc ảnh, rồi đặt câu hỏi. Trợ lý chỉ đọc các tệp đính kèm trong hội thoại này.",
          action: App.aiBudget().reached
            ? ""
            : '<div class="as-suggest">' +
              SUGGESTIONS.map(function (s) {
                return '<button type="button" class="btn btn-sm" data-suggest="' + esc(s) + '">' + esc(s) + "</button>";
              }).join("") +
              "</div>",
        }) +
        "</div>"
      );
    }

    function render() {
      log.innerHTML =
        (current.files.length
          ? '<div class="as-conv-files"><span class="small muted">Tệp trong hội thoại:</span>' +
            fileChips(
              current.files.map(function (f) {
                return f.name;
              }),
            ) +
            "</div>"
          : "") +
        (current.messages.length ? current.messages.map(messageHtml).join("") : startHtml()) +
        (waitingId !== null && waitingId === current.id
          ? '<p class="as-waiting" role="status">' +
            App.icon("loader-circle", { className: "as-spin" }) +
            "Trợ lý Đan Hải đang trả lời…</p>"
          : "");
      // Show the latest message; again once the web font has loaded and heights have changed.
      log.scrollTop = log.scrollHeight;
      document.fonts.ready.then(function () {
        log.scrollTop = log.scrollHeight;
      });
      renderComposer();
      if (opts.onChange) opts.onChange(current);
    }

    /** Vẽ khung soạn, hoặc thông báo thay thế khi hết hạn mức hay đủ 20 câu hỏi. */
    function renderComposer() {
      var budget = App.aiBudget();
      if (budget.reached) {
        box.innerHTML =
          '<p class="notice notice-warning">' +
          App.icon("triangle-alert") +
          "<span>Đã dùng hết hạn mức AI của tháng này. Trợ lý Đan Hải hoạt động lại từ ngày " +
          esc(budget.resetsOn) +
          ".</span></p>";
        return;
      }
      if (questionsUsed(current) >= MAX_MESSAGES) {
        box.innerHTML =
          '<p class="notice">' +
          App.icon("info") +
          '<span>Hội thoại đã đủ 20 câu hỏi. Mở hội thoại mới để hỏi tiếp.</span></p><div><button type="button" class="btn" data-act="new">' +
          App.icon("plus") +
          "Hội thoại mới</button></div>";
        return;
      }
      if (!q(".as-input")) {
        box.innerHTML =
          '<ul class="as-pending" aria-label="Tệp sẽ gửi kèm câu hỏi"></ul>' +
          '<label class="visually-hidden" for="' +
          p +
          '-input">Câu hỏi cho Trợ lý Đan Hải</label>' +
          '<textarea class="textarea as-input" id="' +
          p +
          '-input" rows="2" maxlength="4000" placeholder="Nhập câu hỏi. Enter để gửi, Shift+Enter để xuống dòng." aria-describedby="' +
          p +
          "-left " +
          p +
          '-notice"></textarea>' +
          '<div class="as-composer-bar"><button type="button" class="btn as-attach" data-act="attach">' +
          App.icon("paperclip") +
          'Đính kèm tệp</button><span class="small muted as-left" id="' +
          p +
          '-left"></span>' +
          '<button type="button" class="btn btn-primary as-send" data-act="send">' +
          App.icon("send") +
          "Gửi</button></div>" +
          '<p class="small muted" id="' +
          p +
          '-notice">Không tải lên đơn thư hoặc thông tin người khiếu nại, tố cáo.</p>';
        var input = q(".as-input");
        input.addEventListener("input", updateComposer);
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            send(input.value);
          }
        });
      }
      updateComposer();
    }

    /** Cập nhật phần thay đổi của khung soạn mà không vẽ lại ô nhập (giữ chữ và con trỏ). */
    function updateComposer() {
      var input = q(".as-input");
      if (!input) return;
      var left = MAX_MESSAGES - questionsUsed(current);
      q(".as-left").textContent = left <= 5 ? "Còn " + left + " câu hỏi trong hội thoại này." : "";
      q(".as-send").disabled = !input.value.trim() || !canAsk();
      q(".as-attach").disabled = current.files.length + current.pending.length >= MAX_FILES;
      q(".as-pending").innerHTML = current.pending
        .map(function (f, i) {
          return (
            '<li><span class="cs-chip"><span>' +
            esc(f.name) +
            '</span><button type="button" data-remove="' +
            i +
            '" aria-label="Bỏ tệp ' +
            esc(f.name) +
            '">' +
            App.icon("x") +
            "</button></span></li>"
          );
        })
        .join("");
    }

    function focus() {
      var input = q(".as-input");
      if (input) input.focus();
    }

    /** Gửi câu hỏi: hiện ngay câu hỏi, rồi "đang trả lời…", rồi câu trả lời mẫu sau một lúc. */
    function send(raw) {
      var text = raw.trim();
      if (!text || !canAsk()) return;
      var conv = current;
      persist(conv, text);
      conv.messages.push({
        role: "user",
        at: App.nowStamp(),
        text: text,
        files: conv.pending.map(function (f) {
          return f.name;
        }),
      });
      conv.files = conv.files.concat(conv.pending);
      conv.pending = [];
      App.store.save();
      var input = q(".as-input");
      if (input) input.value = "";
      waitingId = conv.id;
      render();
      focus();
      setTimeout(function () {
        conv.messages.push({ role: "assistant", at: App.nowStamp(), blocks: cannedAnswer(text) });
        conv.updatedAt = App.nowStamp();
        App.store.save();
        waitingId = null;
        if (current === conv) {
          render();
          focus();
        }
      }, ANSWER_MS);
    }

    function blockByKey(key) {
      var parts = key.split("-");
      return current.messages[Number(parts[0])].blocks[Number(parts[1])];
    }

    /* Attach dialog */

    function updateAttach() {
      var file = fileInput.files[0];
      var err = fromDoc ? "" : file ? fileError(file) : "";
      var errBox = dialog.querySelector(".error");
      errBox.textContent = err;
      errBox.hidden = !err;
      fileInput.setAttribute("aria-invalid", err ? "true" : "false");
      dialog.querySelector(".as-pick-name").textContent = fromDoc
        ? fromDoc.file
        : file
          ? file.name
          : "Chưa chọn tệp";
      upload.disabled = !confirmBox.checked || !(fromDoc || (file && !err));
    }

    function openAttach() {
      dialog.querySelector("form").reset();
      dialog.querySelector(".file-pick label").hidden = !!fromDoc;
      dialog.querySelector(".as-source").textContent = fromDoc
        ? "Tệp của văn bản số " + fromDoc.doc.number + ". Trợ lý dùng một bản sao; sửa văn bản sau này không làm đổi hội thoại."
        : "";
      updateAttach();
      App.openDialog(dialog);
      (fromDoc ? confirmBox : fileInput).focus();
    }

    fileInput.addEventListener("change", updateAttach);
    confirmBox.addEventListener("change", updateAttach);
    dialog.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (upload.disabled) return;
      var name = fromDoc ? fromDoc.file : fileInput.files[0].name;
      // The prototype keeps only the name and when the confirmation was ticked.
      current.pending.push({ name: name, confirmedAt: App.nowStamp() });
      persist(current, name);
      fromDoc = null;
      uploaded = true;
      dialog.close();
      App.toast("Đã đính kèm tệp " + name + ".");
      render();
    });
    dialog.addEventListener("close", function () {
      fromDoc = null;
      var attach = q(".as-attach");
      if (!uploaded && attach && !attach.disabled) attach.focus();
      else focus();
      uploaded = false;
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn || btn.closest("dialog")) return;
      var act = btn.dataset.act;
      if (act === "send") send(q(".as-input").value);
      else if (act === "attach") openAttach();
      else if (act === "new") {
        api.open(null);
        focus();
      }
      else if (act === "retry") {
        var question = current.messages[Number(btn.dataset.index) - 1];
        if (question) send(question.text);
      } else if (act === "xlsx") {
        var b = blockByKey(btn.dataset.key);
        App.downloadCsv((slug(b.title) || "bang") + ".csv", b.columns, b.rows);
      } else if (act === "copy") copyTable(blockByKey(btn.dataset.key));
      else if (btn.dataset.suggest) {
        var input = q(".as-input");
        if (!input) return;
        input.value = btn.dataset.suggest;
        updateComposer();
        input.focus();
      } else if (btn.dataset.remove) {
        current.pending.splice(Number(btn.dataset.remove), 1);
        App.store.save();
        updateComposer();
        focus();
      }
    });

    var api = {
      /** Mở một hội thoại đã lưu, hoặc hội thoại nháp mới khi `conv` rỗng. */
      open: function (conv) {
        current = conv || newDraft();
        box.innerHTML = "";
        // A question left without answer (page changed while waiting): the "server" finished it.
        var last = current.messages[current.messages.length - 1];
        if (last && last.role === "user" && waitingId !== current.id) {
          current.messages.push({ role: "assistant", at: last.at, blocks: cannedAnswer(last.text) });
          App.store.save();
        }
        render();
      },
      current: function () {
        return current;
      },
      /** Mở hộp thoại đính kèm với một tệp của văn bản đã có (nút "Hỏi trợ lý"). */
      attachFromDoc: function (doc, file) {
        fromDoc = { doc: doc, file: file };
        openAttach();
      },
      focus: focus,
    };
    return api;
  }

  /* ---------------- Chat bubble ---------------- */

  function readPanel() {
    try {
      return JSON.parse(sessionStorage.getItem(PANEL_KEY)) || {};
    } catch {
      return {};
    }
  }

  function writePanel(state) {
    try {
      sessionStorage.setItem(PANEL_KEY, JSON.stringify(state));
    } catch {
      /* Private mode: the panel just does not survive navigation. */
    }
  }

  /**
   * Dựng nút tròn "Trợ lý Đan Hải" ở góc dưới phải và khung hội thoại nổi. Trạng thái mở và hội
   * thoại đang xem được giữ trong `sessionStorage` để còn nguyên khi chuyển trang.
   */
  function mountBubble() {
    var shell = document.querySelector(".shell");
    if (!shell || NO_BUBBLE.indexOf(document.body.dataset.page) >= 0) return;
    var wrap = document.createElement("div");
    wrap.className = "as-bubble-wrap";
    wrap.innerHTML =
      '<section class="card card-flush as-panel" id="as-panel" role="dialog" aria-labelledby="as-panel-title" hidden>' +
      '<div class="as-panel-header"><div class="as-panel-heading"><h2 class="section-title" id="as-panel-title">Trợ lý Đan Hải</h2>' +
      '<span class="small muted as-panel-conv"></span></div>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-panel="close" aria-label="Đóng">' +
      App.icon("x") +
      '</button></div><div class="as-panel-actions"><button type="button" class="btn btn-sm" data-panel="new">' +
      App.icon("plus") +
      'Hội thoại mới</button><a class="btn btn-sm" data-panel="expand" href="assistant.html">' +
      App.icon("maximize-2") +
      'Mở rộng' +
      '</a></div><div class="as-panel-body"></div></section>' +
      '<button type="button" class="as-bubble" aria-label="Trợ lý Đan Hải" aria-controls="as-panel" aria-expanded="false">' +
      App.icon("message-square") +
      "</button>";
    shell.appendChild(wrap);

    var panel = wrap.querySelector(".as-panel");
    var bubble = wrap.querySelector(".as-bubble");
    var expand = wrap.querySelector('[data-panel="expand"]');
    var ui = chat(wrap.querySelector(".as-panel-body"), {
      prefix: "bb",
      onChange: function (conv) {
        wrap.querySelector(".as-panel-conv").textContent = conv.title;
        expand.href = conv.id ? "assistant.html?id=" + encodeURIComponent(conv.id) : "assistant.html";
        if (!panel.hidden) writePanel({ open: true, id: conv.id });
      },
    });

    function setOpen(open, focusBubble) {
      panel.hidden = !open;
      bubble.setAttribute("aria-expanded", open ? "true" : "false");
      wrap.classList.toggle("is-open", open);
      writePanel({ open: open, id: ui.current().id });
      if (open) ui.focus();
      else if (focusBubble) bubble.focus();
    }

    var loaded = false;
    bubble.addEventListener("click", function () {
      if (panel.hidden) {
        if (!loaded) {
          var saved = readPanel();
          ui.open((saved.id && findConv(saved.id)) || conversations()[0] || null);
          loaded = true;
        }
        setOpen(true);
      } else setOpen(false, true);
    });
    wrap.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-panel]");
      if (!btn) return;
      if (btn.dataset.panel === "close") setOpen(false, true);
      else if (btn.dataset.panel === "new") {
        ui.open(null);
        ui.focus();
      }
    });
    panel.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !e.target.closest("dialog")) {
        e.preventDefault();
        setOpen(false, true);
      }
    });

    /** Đặt nút và khung lên trên thanh thao tác dính ở đáy trang (ví dụ thanh xác nhận trích xuất). */
    function liftAboveBar() {
      var lift = 0;
      document.querySelectorAll("[data-bottom-bar]").forEach(function (bar) {
        var r = bar.getBoundingClientRect();
        if (r.height && r.top < window.innerHeight && r.bottom > window.innerHeight - 120) {
          lift = Math.max(lift, window.innerHeight - r.top);
        }
      });
      wrap.style.setProperty("--as-lift", lift + "px");
    }
    window.addEventListener("scroll", liftAboveBar, { passive: true });
    window.addEventListener("resize", liftAboveBar);
    new MutationObserver(liftAboveBar).observe(document.getElementById("page"), { childList: true, subtree: true });
    liftAboveBar();

    var saved = readPanel();
    if (saved.open) {
      loaded = true;
      ui.open((saved.id && findConv(saved.id)) || conversations()[0] || null);
      panel.hidden = false;
      bubble.setAttribute("aria-expanded", "true");
      wrap.classList.add("is-open");
    }
  }

  window.AssistantUI = {
    chat: chat,
    conversations: conversations,
    findConv: findConv,
    relDate: relDate,
  };

  mountBubble();
})();
