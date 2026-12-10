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
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var arenas = [];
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
    layoutArenas();
  }

  // Each tray is its own little world. Positions use pixels; speeds use pixels/second.
  function layoutArenas() {
    arenas = collections.filter(function (collection) { return !collection.section.hidden; }).map(function (collection) {
      var floor = collection.section.querySelector(".paper-tray__beads");
      floor.classList.add("is-roaming");
      var pieces = collection.pieces.filter(function (piece) { return !piece.element.hidden; });
      var size = pieces.length ? pieces[0].element.offsetWidth : 48;
      var width = floor.clientWidth;
      var columns = Math.max(1, Math.floor(width / (size + 24)));
      var rows = Math.ceil(pieces.length / columns);
      var height = Math.max(164, rows * (size + 24));
      floor.style.height = height + "px";
      var arena = { width: width, height: height, particles: [] };
      pieces.forEach(function (piece, index) {
        var row = Math.floor(index / columns);
        var count = Math.min(columns, pieces.length - row * columns);
        var particle = {
          element: piece.element,
          bead: piece.element.querySelector(".paper-bead"),
          size: size,
          x: (index % columns + .5) * width / count - size / 2,
          y: (row + .5) * height / rows - size / 2,
          angle: Math.random() * Math.PI * 2,
          target: Math.random() * Math.PI * 2,
          speed: 10 + Math.random() * 6,
          turnIn: 2 + Math.random() * 5
        };
        arena.particles.push(particle);
        paint(particle);
      });
      return arena;
    });
  }

  function paint(particle) {
    particle.element.style.transform = "translate3d(" + particle.x.toFixed(2) + "px," + particle.y.toFixed(2) + "px,0)";
    particle.element.style.setProperty("--bead-facing", Math.cos(particle.angle) < 0 ? "-1" : "1");
  }

  function pinned(particle) {
    return particle.bead === activePeek || particle.bead === document.activeElement || particle.bead.matches(":hover");
  }

  function contain(particle, arena) {
    var maxX = Math.max(0, arena.width - particle.size);
    var maxY = Math.max(0, arena.height - particle.size);
    if ((particle.x <= 0 && Math.cos(particle.angle) < 0) || (particle.x >= maxX && Math.cos(particle.angle) > 0)) {
      particle.angle = Math.PI - particle.angle;
      particle.target = particle.angle;
    }
    if ((particle.y <= 0 && Math.sin(particle.angle) < 0) || (particle.y >= maxY && Math.sin(particle.angle) > 0)) {
      particle.angle = -particle.angle;
      particle.target = particle.angle;
    }
    particle.x = Math.max(0, Math.min(maxX, particle.x));
    particle.y = Math.max(0, Math.min(maxY, particle.y));
  }

  var previousTime = 0;
  function wander(time) {
    var dt = Math.min((time - previousTime) / 1000, .04);
    previousTime = time;
    if (!document.hidden && !reducedMotion.matches && !dialog.open && !library.classList.contains("motion-paused")) {
      arenas.forEach(function (arena) {
        arena.particles.forEach(function (particle) {
          particle.still = pinned(particle);
          if (particle.still) return;
          particle.turnIn -= dt;
          if (particle.turnIn <= 0) {
            particle.target = particle.angle + (Math.random() - .5) * Math.PI * 1.5;
            particle.turnIn = 3 + Math.random() * 5;
          }
          var difference = Math.atan2(Math.sin(particle.target - particle.angle), Math.cos(particle.target - particle.angle));
          particle.angle += Math.max(-dt * .65, Math.min(dt * .65, difference));
          particle.x += Math.cos(particle.angle) * particle.speed * dt;
          particle.y += Math.sin(particle.angle) * particle.speed * dt;
          contain(particle, arena);
        });
        // Keep the click targets apart; a hovered or focused paper never gets nudged.
        arena.particles.forEach(function (a, i) {
          arena.particles.slice(i + 1).forEach(function (b) {
            var dx = b.x - a.x;
            var dy = b.y - a.y;
            var distance = Math.hypot(dx, dy);
            var separation = (a.size + b.size) / 2 + 3;
            if (distance >= separation || (a.still && b.still)) return;
            var nx = distance ? dx / distance : 1;
            var ny = distance ? dy / distance : 0;
            var overlap = separation - distance;
            if (!a.still) {
              a.x -= nx * overlap * (b.still ? 1 : .5);
              a.y -= ny * overlap * (b.still ? 1 : .5);
              a.target = Math.atan2(-ny, -nx);
              a.angle = a.target;
              contain(a, arena);
            }
            if (!b.still) {
              b.x += nx * overlap * (a.still ? 1 : .5);
              b.y += ny * overlap * (a.still ? 1 : .5);
              b.target = Math.atan2(ny, nx);
              b.angle = b.target;
              contain(b, arena);
            }
          });
        });
        arena.particles.forEach(paint);
      });
    }
    window.requestAnimationFrame(wander);
  }

  if (typeof ResizeObserver === "function") {
    var observedWidth = 0;
    new ResizeObserver(function () {
      var width = library.clientWidth;
      if (width !== observedWidth) {
        observedWidth = width;
        hidePeek();
        layoutArenas();
      }
    }).observe(library);
  } else {
    window.addEventListener("resize", layoutArenas);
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
  window.requestAnimationFrame(wander);
}());
