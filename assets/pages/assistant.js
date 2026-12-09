/*
 * Page script of assistant.html: list of the user's conversations beside the open conversation
 * (the component in assistant-ui.js, shared with the chat bubble).
 *
 * URL: `?id=c01` opens a conversation; `?doc=d01&file=name` starts a new one holding a file of a
 * registered document (from "Hỏi trợ lý" on document-detail.html).
 */
(function () {
  "use strict";

  var esc = App.esc;
  var layout = null;
  var ui = null;

  function renderList() {
    var hadFocus = document.activeElement && document.activeElement.closest("#as-items");
    var current = ui.current();
    var list = AssistantUI.conversations();
    document.getElementById("as-items").innerHTML = list.length
      ? list
          .map(function (c) {
            return (
              '<li><button type="button" class="as-item" data-id="' +
              esc(c.id) +
              '"' +
              (c.id === current.id ? ' aria-current="true"' : "") +
              '><span class="as-item-title">' +
              esc(c.title) +
              '</span><span class="small muted tabular">' +
              esc(AssistantUI.relDate(c.updatedAt)) +
              "</span></button></li>"
            );
          })
          .join("")
      : "<li>" + App.emptyState({ icon: "message-square", title: "Chưa có hội thoại nào" }) + "</li>";
    if (hadFocus) focusCurrentItem();
  }

  function focusCurrentItem() {
    var id = ui.current().id;
    var btn = (id && document.querySelector('.as-item[data-id="' + CSS.escape(id) + '"]')) || document.getElementById("as-new");
    btn.focus();
  }

  /** Sau mỗi lần khung hội thoại vẽ lại: tiêu đề, danh sách và đường dẫn theo hội thoại đang mở. */
  function onChange(conv) {
    document.getElementById("as-title").textContent = conv.title;
    history.replaceState(null, "", conv.id ? "assistant.html?id=" + encodeURIComponent(conv.id) : "assistant.html");
    renderList();
  }

  /** Giữ khung trang vừa màn hình: hai cột cuộn riêng, khung soạn luôn ở đáy. */
  function fit() {
    layout.style.setProperty("--as-top", layout.getBoundingClientRect().top + window.scrollY + "px");
  }

  function init() {
    document.getElementById("page").innerHTML =
      '<div class="as-layout" id="as-layout" data-view="list">' +
      '<section class="card card-flush as-list" aria-labelledby="as-list-title"><div class="card-header">' +
      '<h2 class="section-title" id="as-list-title">Hội thoại của tôi</h2>' +
      '<button type="button" class="btn btn-primary" id="as-new">' +
      App.icon("plus") +
      'Hội thoại mới</button></div><ul class="as-items" id="as-items"></ul></section>' +
      '<section class="card card-flush as-conv" aria-labelledby="as-title"><div class="card-header as-conv-header">' +
      '<button type="button" class="btn btn-sm as-back" id="as-back">' +
      App.icon("arrow-left") +
      'Danh sách hội thoại</button><h2 class="section-title" id="as-title" tabindex="-1"></h2></div>' +
      '<div class="as-chat" id="as-chat"></div></section></div>';
    layout = document.getElementById("as-layout");
    ui = AssistantUI.chat(document.getElementById("as-chat"), { prefix: "pg", onChange: onChange });

    document.getElementById("as-new").addEventListener("click", function () {
      layout.dataset.view = "conv";
      ui.open(null);
      ui.focus();
    });
    document.getElementById("as-back").addEventListener("click", function () {
      layout.dataset.view = "list";
      focusCurrentItem();
    });
    document.getElementById("as-items").addEventListener("click", function (e) {
      var item = e.target.closest(".as-item");
      if (!item) return;
      layout.dataset.view = "conv";
      ui.open(AssistantUI.findConv(item.dataset.id));
      if (window.innerWidth < 1024) document.getElementById("as-title").focus();
      else focusCurrentItem();
    });
    window.addEventListener("resize", fit);
    fit();

    // Read the URL before the first render: opening a conversation rewrites it.
    var doc = App.query("doc") ? App.store.find("documents", App.query("doc")) : null;
    var file = App.query("file");
    var byId = AssistantUI.findConv(App.query("id"));
    if (doc && file) {
      ui.open(null);
      layout.dataset.view = "conv";
      ui.attachFromDoc(doc, file);
    } else if (byId) {
      layout.dataset.view = "conv";
      ui.open(byId);
    } else {
      ui.open(AssistantUI.conversations()[0] || null);
    }
  }

  App.page(init);
})();
