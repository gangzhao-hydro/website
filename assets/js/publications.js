(function () {
  "use strict";

  var library = document.querySelector("[data-publication-library]");
  if (!library) return;

  var tools = library.querySelector("[data-publication-search]");
  var input = tools.querySelector("input");
  var status = tools.querySelector("[aria-live]");
  var empty = library.querySelector(".library-empty");
  var motionToggle = library.querySelector(".library-motion-toggle");
  var peek = library.querySelector(".paper-peek");
  var peekTitle = peek.querySelector("strong");
  var peekCitation = peek.querySelector("span");
  var dialog = library.querySelector(".paper-dialog");
  var detail = dialog.querySelector("[data-publication-detail]");
  var activePeek = null;
  var lastOpened = null;
  var collections = Array.from(library.querySelectorAll(".paper-collection")).map(function (section) {
    var pieces = Array.from(section.querySelectorAll(".paper-piece")).map(function (piece) {
      var bead = piece.querySelector(".paper-bead");
      var template = piece.querySelector("template");
      bead.setAttribute("title", "");
      bead.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse" || event.pointerType === "pen") showPeek(bead);
      });
      bead.addEventListener("pointerleave", function () { hidePeek(bead); });
      bead.addEventListener("focus", function () {
        if (bead.matches(":focus-visible") && !dialog.open) showPeek(bead);
      });
      bead.addEventListener("blur", function () { hidePeek(bead); });

      if (typeof dialog.showModal === "function") {
        bead.setAttribute("aria-haspopup", "dialog");
        bead.addEventListener("click", function (event) {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          lastOpened = bead;
          hidePeek();
          detail.replaceChildren(template.content.cloneNode(true));
          dialog.showModal();
        });
      }

      return { element: piece, text: template.content.textContent.toLowerCase() };
    });

    return { section: section, pieces: pieces, count: section.querySelector("[data-collection-count]") };
  });

  function showPeek(bead) {
    activePeek = bead;
    peekTitle.textContent = bead.dataset.paperTitle;
    peekCitation.textContent = bead.dataset.paperCitation;
    peek.hidden = false;

    var bounds = bead.getBoundingClientRect();
    var left = bounds.left + (bounds.width - peek.offsetWidth) / 2;
    var top = bounds.top - peek.offsetHeight - 8;
    peek.style.left = Math.max(8, Math.min(left, document.documentElement.clientWidth - peek.offsetWidth - 8)) + "px";
    peek.style.top = (top >= 8 ? top : bounds.bottom + 8) + "px";
  }

  function hidePeek(bead) {
    if (bead && activePeek !== bead) return;
    activePeek = null;
    peek.hidden = true;
  }

  function filter() {
    hidePeek();
    var terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var total = 0;

    collections.forEach(function (collection) {
      var matches = 0;
      collection.pieces.forEach(function (piece) {
        var match = terms.every(function (term) { return piece.text.includes(term); });
        piece.element.hidden = !match;
        if (match) matches += 1;
      });

      var hide = terms.length > 0 && matches === 0;
      collection.section.hidden = hide;
      collection.count.textContent = matches + (matches === 1 ? " paper" : " papers");
      total += matches;
    });

    empty.hidden = total > 0;
    status.textContent = terms.length ? total + (total === 1 ? " matching paper" : " matching papers") : "";
  }

  dialog.addEventListener("close", function () {
    detail.replaceChildren();
    if (lastOpened) lastOpened.focus({ preventScroll: true });
    hidePeek();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") hidePeek();
  });
  window.addEventListener("scroll", function () { hidePeek(); }, { passive: true });
  window.addEventListener("resize", function () { hidePeek(); });

  tools.hidden = false;
  motionToggle.hidden = false;
  motionToggle.addEventListener("click", function () {
    var paused = library.classList.toggle("motion-paused");
    motionToggle.setAttribute("aria-pressed", String(paused));
  });
  input.addEventListener("input", filter);
  filter();
}());
