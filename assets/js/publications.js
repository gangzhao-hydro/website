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
      floor.querySelectorAll(".tray-fruit").forEach(function (fruit) { fruit.remove(); });
      var pieces = collection.pieces.filter(function (piece) { return !piece.element.hidden; });
      var size = pieces.length ? pieces[0].element.offsetWidth : 48;
      var width = floor.clientWidth;
      var columns = Math.max(1, Math.floor(width / (size + 24)));
      var rows = Math.ceil(pieces.length / columns);
      var height = Math.max(164, rows * (size + 24));
      floor.style.height = height + "px";
      var arena = { width: width, height: height, particles: [], fruits: [] };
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
          turnIn: 2 + Math.random() * 5,
          growth: 1,
          targetGrowth: 1,
          hunger: 0,
          resetIn: 0,
          fedFor: 0
        };
        arena.particles.push(particle);
        paint(particle);
      });
      for (var i = 0; i < Math.min(3, Math.ceil(pieces.length / 4)); i += 1) {
        var fruitElement = document.createElement("span");
        fruitElement.className = "tray-fruit";
        fruitElement.setAttribute("aria-hidden", "true");
        fruitElement.hidden = true;
        floor.appendChild(fruitElement);
        arena.fruits.push({ element: fruitElement, active: false, timer: i * 2 + Math.random() * 2, hunter: null });
      }
      return arena;
    });
  }

  function spawnFruit(fruit, arena) {
    // Leave space around a new fruit so it can be seen before someone eats it.
    var margin = Math.min(32, arena.width / 2);
    var point = null;
    for (var attempt = 0; attempt < 24; attempt += 1) {
      var x = margin + Math.random() * Math.max(0, arena.width - margin * 2);
      var y = 30 + Math.random() * Math.max(0, arena.height - 60);
      var clear = arena.particles.every(function (particle) {
        return Math.hypot(x - particle.x - particle.size / 2, y - particle.y - particle.size / 2) > bodyRadius(particle) + 22;
      }) && arena.fruits.every(function (other) {
        return !other.active || Math.hypot(x - other.x, y - other.y) > 55;
      });
      if (clear) { point = { x: x, y: y }; break; }
    }
    if (!point) { fruit.timer = 1; return; }
    fruit.x = point.x;
    fruit.y = point.y;
    fruit.active = true;
    fruit.hideIn = 0;
    fruit.hunter = null;
    fruit.element.textContent = ["🍓", "🍒", "🍊", "🍇", "🍎"][Math.floor(Math.random() * 5)];
    fruit.element.style.left = fruit.x + "px";
    fruit.element.style.top = fruit.y + "px";
    fruit.element.classList.remove("is-eaten");
    fruit.element.hidden = false;
  }

  function findFruit(arena, dt) {
    arena.particles.forEach(function (particle) { particle.food = null; particle.still = pinned(particle); });
    arena.fruits.forEach(function (fruit) {
      if (!fruit.active) {
        if (fruit.hideIn > 0) {
          fruit.hideIn = Math.max(0, fruit.hideIn - dt);
          if (fruit.hideIn === 0) fruit.element.hidden = true;
        }
        fruit.timer -= dt;
        if (fruit.timer <= 0) spawnFruit(fruit, arena);
      }
      if (!fruit.active) return;
      if (!fruit.hunter || fruit.hunter.still || fruit.hunter.food || fruit.hunter.resetIn > 0) {
        var nearest = Infinity;
        fruit.hunter = null;
        arena.particles.forEach(function (particle) {
          if (particle.still || particle.food || particle.resetIn > 0) return;
          var distance = Math.hypot(fruit.x - particle.x - particle.size / 2, fruit.y - particle.y - particle.size / 2);
          if (distance < nearest) { nearest = distance; fruit.hunter = particle; }
        });
      }
      if (fruit.hunter) fruit.hunter.food = fruit;
    });
  }

  function paint(particle) {
    particle.element.style.transform = "translate3d(" + particle.x.toFixed(2) + "px," + particle.y.toFixed(2) + "px,0)";
    particle.element.style.setProperty("--bead-facing", Math.cos(particle.angle) < 0 ? "-1" : "1");
    particle.element.style.setProperty("--bead-growth", particle.growth.toFixed(3));
    particle.element.classList.toggle("is-fed", particle.fedFor > 0);
    particle.element.classList.toggle("is-full", particle.resetIn > 0);
  }

  function bodyRadius(particle) {
    return particle.size * .42 * particle.growth;
  }

  function updateGrowth(particle, dt) {
    particle.hunger += dt;
    particle.fedFor = Math.max(0, particle.fedFor - dt);
    if (particle.resetIn > 0) {
      particle.resetIn = Math.max(0, particle.resetIn - dt);
      if (particle.resetIn === 0) { particle.targetGrowth = 1; particle.hunger = 0; }
    } else if (particle.hunger > 18) {
      particle.targetGrowth = Math.max(.72, particle.targetGrowth - dt * .012);
    }
    var change = particle.targetGrowth - particle.growth;
    particle.growth += Math.max(-dt * .8, Math.min(dt * .8, change));
  }

  function feed(particle) {
    particle.hunger = 0;
    particle.fedFor = 1.1;
    particle.targetGrowth = Math.min(1.66, particle.targetGrowth + .22);
    if (particle.targetGrowth >= 1.66) particle.resetIn = 1.6;
  }

  function pinned(particle) {
    return particle.bead === activePeek || particle.bead === document.activeElement || particle.bead.matches(":hover");
  }

  function contain(particle, arena) {
    var inset = Math.max(0, bodyRadius(particle) - particle.size / 2) + 3;
    var maxX = Math.max(inset, arena.width - particle.size - inset);
    var maxY = Math.max(inset, arena.height - particle.size - inset);
    if ((particle.x <= inset && Math.cos(particle.angle) < 0) || (particle.x >= maxX && Math.cos(particle.angle) > 0)) {
      particle.angle = Math.PI - particle.angle;
      particle.target = particle.angle;
    }
    if ((particle.y <= inset && Math.sin(particle.angle) < 0) || (particle.y >= maxY && Math.sin(particle.angle) > 0)) {
      particle.angle = -particle.angle;
      particle.target = particle.angle;
    }
    particle.x = Math.max(inset, Math.min(maxX, particle.x));
    particle.y = Math.max(inset, Math.min(maxY, particle.y));
  }

  var previousTime = 0;
  function wander(time) {
    var dt = Math.min((time - previousTime) / 1000, .04);
    previousTime = time;
    if (!document.hidden && !reducedMotion.matches && !dialog.open && !library.classList.contains("motion-paused")) {
      arenas.forEach(function (arena) {
        findFruit(arena, dt);
        arena.particles.forEach(function (particle) {
          if (particle.still) return;
          updateGrowth(particle, dt);
          particle.turnIn -= dt;
          if (particle.food) {
            particle.target = Math.atan2(particle.food.y - particle.y - particle.size / 2, particle.food.x - particle.x - particle.size / 2);
          } else if (particle.turnIn <= 0) {
            particle.target = particle.angle + (Math.random() - .5) * Math.PI * 1.5;
            particle.turnIn = 3 + Math.random() * 5;
          }
          var difference = Math.atan2(Math.sin(particle.target - particle.angle), Math.cos(particle.target - particle.angle));
          var turnSpeed = particle.food ? 1.3 : .65;
          particle.angle += Math.max(-dt * turnSpeed, Math.min(dt * turnSpeed, difference));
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
            var separation = Math.max(a.size / 2, bodyRadius(a)) + Math.max(b.size / 2, bodyRadius(b)) + 3;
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
        arena.fruits.forEach(function (fruit) {
          if (!fruit.active) return;
          var eater = arena.particles.find(function (particle) {
            return !particle.still && particle.resetIn === 0 && Math.hypot(fruit.x - particle.x - particle.size / 2, fruit.y - particle.y - particle.size / 2) < bodyRadius(particle) + 2;
          });
          if (eater) {
            feed(eater);
            fruit.active = false;
            fruit.hunter = null;
            fruit.timer = 4 + Math.random() * 5;
            fruit.hideIn = .24;
            fruit.element.classList.add("is-eaten");
          }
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
