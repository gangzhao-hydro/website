(function () {
  "use strict";

  var library = document.querySelector("[data-publication-library]");
  if (!library) return;

  var tools = library.querySelector("[data-publication-search]");
  var input = tools.querySelector("input");
  var status = tools.querySelector("[aria-live]");
  var empty = library.querySelector(".library-empty");
  var viewToggle = library.querySelector(".library-view-toggle");
  var hint = library.querySelector(".library-view-hint");
  var pondHint = hint.textContent;
  var list = library.querySelector(".paper-list");
  var key = library.querySelector(".pond-key");
  var peek = library.querySelector(".paper-peek");
  var peekTitle = peek.querySelector("strong");
  var peekCitation = peek.querySelector("span");
  var dialog = library.querySelector(".paper-dialog");
  var detail = dialog.querySelector("[data-publication-detail]");
  var activePeek = null;
  var lastOpened = null;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var arenas = [];
  var garden = library.querySelector(".paper-collections");
  var collections = Array.from(library.querySelectorAll(".paper-collection")).map(function (section) {
    var pieces = Array.from(section.querySelectorAll(".paper-fish")).map(function (piece) {
      var link = piece.querySelector(".fish-link");
      var template = piece.querySelector("template");
      link.setAttribute("title", "");
      link.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse" || event.pointerType === "pen") showPeek(link);
      });
      link.addEventListener("pointerleave", function () { hidePeek(link); });
      link.addEventListener("focus", function () {
        if (link.matches(":focus-visible") && !dialog.open) showPeek(link);
      });
      link.addEventListener("blur", function () { hidePeek(link); });

      if (typeof dialog.showModal === "function") {
        link.setAttribute("aria-haspopup", "dialog");
        link.addEventListener("click", function (event) {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          lastOpened = link;
          hidePeek();
          detail.replaceChildren(template.content.cloneNode(true));
          dialog.showModal();
        });
      }

      return { element: piece, text: template.content.textContent.toLowerCase() };
    });

    return { section: section, pieces: pieces, count: section.querySelector("[data-collection-count]") };
  });

  function showPeek(link) {
    activePeek = link;
    peekTitle.textContent = link.dataset.paperTitle;
    peekCitation.textContent = link.dataset.paperCitation;
    peek.hidden = false;

    var bounds = link.getBoundingClientRect();
    var left = bounds.left + (bounds.width - peek.offsetWidth) / 2;
    var top = bounds.top - peek.offsetHeight - 8;
    peek.style.left = Math.max(8, Math.min(left, document.documentElement.clientWidth - peek.offsetWidth - 8)) + "px";
    peek.style.top = (top >= 8 ? top : bounds.bottom + 8) + "px";
  }

  function hidePeek(link) {
    if (link && activePeek !== link) return;
    activePeek = null;
    peek.hidden = true;
  }

  // Reuse each fish's citation and destination so both views stay in sync
  // as the curated and ORCID records change.
  function citation(piece) {
    var link = piece.element.querySelector(".fish-link");
    var record = piece.element.querySelector("template").content;
    var item = document.createElement("li");
    var title = document.createElement("a");
    title.className = "paper-title";
    title.href = link.href;
    title.target = "_blank";
    title.rel = "noopener noreferrer";
    title.textContent = link.dataset.paperTitle;
    item.appendChild(title);

    var authors = record.querySelector(".paper-authors");
    if (authors) {
      var container = item;
      if (authors.textContent.length > 360) {
        container = document.createElement("details");
        var summary = document.createElement("summary");
        summary.textContent = "Show all authors";
        container.appendChild(summary);
        item.appendChild(container);
      }
      container.appendChild(authors.cloneNode(true));
    }
    var source = record.querySelector(".paper-dialog__venue").cloneNode(true);
    source.className = "paper-source";
    var doi = record.querySelector(".paper-dialog__doi");
    var destination = title.cloneNode(false);
    destination.className = "";
    destination.textContent = doi ? doi.textContent : record.querySelector("a").textContent.trim();
    source.appendChild(destination);
    item.appendChild(source);
    return item;
  }

  function renderList() {
    var years = new Map();
    collections.forEach(function (collection) {
      collection.pieces.forEach(function (piece) {
        if (piece.element.hidden) return;
        var year = piece.element.querySelector(".fish-link").dataset.paperYear;
        if (!years.has(year)) years.set(year, []);
        if (!piece.citation) piece.citation = citation(piece);
        years.get(year).push(piece.citation);
      });
    });
    var fragment = document.createDocumentFragment();
    Array.from(years.keys()).sort().reverse().forEach(function (year) {
      var section = document.createElement("section");
      var heading = document.createElement("h2");
      heading.textContent = year;
      var entries = document.createElement("ol");
      entries.append(...years.get(year));
      section.append(heading, entries);
      fragment.appendChild(section);
    });
    list.replaceChildren(fragment);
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
    if (list.hidden) layoutArenas();
    else renderList();
  }

  // Bend the fan tail at the caudal peduncle. Precompute one cycle per colour,
  // so swimming costs only a single draw per fish and the face stays rigid.
  var cycles = new Map();
  function prepareFish(piece) {
    if (piece.fish) return piece.fish;
    var image = piece.element.querySelector("img.goldfish");
    var canvas = document.createElement("canvas");
    canvas.width = 176; canvas.height = 144; canvas.className = "goldfish";
    var ctx = canvas.getContext("2d");
    var fish = { ctx: ctx, frame: -1, cycle: null };
    piece.fish = fish;
    function ready() {
      if (!image.naturalWidth) return;
      var cycle = cycles.get(image.src);
      if (!cycle) {
        cycle = [];
        for (var i=0; i<24; i++) {
          var tile = document.createElement("canvas");
          tile.width = 176; tile.height = 144;
          var pen = tile.getContext("2d");
          var phase = i * 2 * Math.PI / 24;
          // The head and gills occupy the fixed front half. At the flexible
          // tail, phase lag and foreshortening follow a travelling fin wave.
          // The rightmost 5% is atlas padding, outside the nose of every fish.
          // Leave it transparent to avoid sampling a neighbouring sprite.
          for (var x=0; x<152; x++) {
            var f = Math.max(0, 1-x/116);
            var bend = Math.sin(phase-2.35*f)*f*f;
            var half = 64*(1-.27*Math.abs(bend));
            pen.drawImage(image,x*image.naturalWidth/160,0,image.naturalWidth/160,image.naturalHeight,
              x+8,72-half+25*bend,1,2*half);
          }
          cycle.push(tile);
        }
        cycles.set(image.src,cycle);
      }
      fish.cycle=cycle;
      ctx.drawImage(cycle[0],0,0);
      image.replaceWith(canvas);
    }
    if (image.complete) ready(); else image.addEventListener("load",ready,{once:true});
    return fish;
  }

  // Each pond is its own little world. Positions use pixels; speeds use pixels/second.
  function layoutArenas() {
    if (garden.hidden) return;
    arenas = collections.filter(function (collection) { return !collection.section.hidden; }).map(function (collection) {
      var floor = collection.section.querySelector(".pond-swimmers");
      floor.classList.add("is-swimming");
      floor.querySelectorAll(".fish-food").forEach(function (portion) { portion.remove(); });
      var pieces = collection.pieces.filter(function (piece) { return !piece.element.hidden; });
      var size = pieces.length ? pieces[0].element.offsetWidth : 48;
      var width = floor.clientWidth;
      if (!width) width = size;
      var height = Math.max(collection.section.id === "latest" ? 255 : 440,
        Math.ceil(pieces.length * size * size * 2.12 / Math.max(width, size)));
      if (pieces.length < 5) height = 202;
      floor.style.height = height + "px";
      var arena = { floor: floor, width: width, height: height, particles: [], portions: [],
        limits: garden.swimLimits(floor),
        biteRadius: 14 * (parseFloat(getComputedStyle(floor).getPropertyValue("--food-scale")) || 1),
        minimum: Math.min(pieces.length, pieces.length > 20 ? 3 : pieces.length > 5 ? 2 : 1) };
      pieces.forEach(function (piece, index) {
        // Best-candidate sampling breaks up straight rows while keeping links apart.
        var best = -1, x, y;
        for (var n=0; n<72; n++) {
          var u;
          var v=3+Math.random()*Math.max(0,height-size-6);
          var band=arena.limits(v+size/2,size/2);
          if(!band)continue;
          v=band.y-size/2;
          u=band.left+Math.random()*(band.right-band.left)-size/2;
          var space=Math.min(u,width-size-u,v,height-size-v)*.4+size;
          for (var other of arena.particles) space=Math.min(space,Math.hypot(u-other.x,v-other.y));
          if(space>best) { x=u; y=v; best=space; }
          if(best>size*1.1) break;
        }
        var particle = {
          element: piece.element,
          link: piece.element.querySelector(".fish-link"),
          size: size,
          fish: prepareFish(piece),
          phase: Math.random()*24,
          finSpeed: 13+Math.random()*8,
          x: x, y: y, angle: Math.random()*Math.PI*2,
          speed: 13+Math.random()*9,
          turnIn: 1+Math.random()*3,
          growth: 1,
          targetGrowth: 1,
          hunger: 0,
          resetIn: 0
        };
        particle.bearing=particle.target=particle.angle;
        particle.velocity=particle.speed*.65;
        particle.pulse=particle.phase;
        particle.yaw=0;
        particle.depth=Math.random()*6.28;
        arena.particles.push(particle);
        paint(particle);
      });
      for (var i = 0; i < Math.min(6, Math.ceil(pieces.length / 5)); i += 1) {
        var portionElement = document.createElement("span");
        portionElement.className = "fish-food";
        portionElement.setAttribute("aria-hidden", "true");
        portionElement.hidden = true;
        floor.appendChild(portionElement);
        var portion = { element: portionElement, active: false, timer: 1 + Math.random() * 3, hunter: null };
        arena.portions.push(portion);
        if (i < arena.minimum) spawnFood(portion, arena);
      }
      return arena;
    });
  }

  function spawnFood(portion, arena) {
    // Pick a roomy spot even in a crowded portrait layout. Each portion
    // is a small mouthful, with a few individually scattered pellets.
    var margin = Math.min(23, arena.width / 2);
    var best = -Infinity;
    for (var attempt = 0; attempt < 48; attempt++) {
      var x;
      var y = 24 + Math.random() * (arena.height - 48);
      var band = arena.limits(y, margin);
      x = band.left + Math.random() * (band.right - band.left);
      y = band.y;
      var gap = Infinity;
      for (var other of arena.portions) {
        if (other.active || other.hideIn > 0) {
          gap = Math.min(gap, Math.hypot(x - other.x, y - other.y) - 35);
        }
      }
      for (var fish of arena.particles) {
        var distance = Math.hypot(x - fish.x - fish.size / 2, y - fish.y - fish.size / 2);
        gap = Math.min(gap, distance - bodyRadius(fish));
      }
      if (gap > best) {
        best = gap;
        portion.x = x;
        portion.y = y;
      }
      if (best > 48) break;
    }
    portion.active = true;
    portion.reassign = 0;
    portion.settle = .8 + Math.random() * .7;
    portion.hideIn = 0;
    portion.hunter = null;
    var el = portion.element;
    el.replaceChildren();
    var count = 4 + Math.floor(Math.random() * 2);
    var phase = Math.random() * 2 * Math.PI;
    for (var i = 0; i < count; i++) {
      var pellet = document.createElement("i");
      var theta = phase + i * 2 * Math.PI / count;
      var r = 6 + Math.random() * 4;
      var size = 5.5 + Math.random() * 2.5;
      pellet.style.width = pellet.style.height = size + "px";
      pellet.style.left = (14 + r * Math.cos(theta)) + "px";
      pellet.style.top = (14 + r * Math.sin(theta)) + "px";
      el.appendChild(pellet);
    }
    el.style.left = portion.x + "px";
    el.style.top = portion.y + "px";
    el.classList.remove("is-eaten");
    el.hidden = false;
  }

  function findFood(arena, dt) {
    arena.particles.forEach(function (particle) { particle.food = null; particle.still = pinned(particle); });
    arena.portions.forEach(function (portion) {
      if (!portion.active) {
        if (portion.hideIn > 0) {
          portion.hideIn = Math.max(0, portion.hideIn - dt);
          if (portion.hideIn === 0) portion.element.hidden = true;
        }
        portion.timer -= dt;
        if (portion.timer <= 0) spawnFood(portion, arena);
      }
      if (!portion.active) return;
      portion.settle = Math.max(0, portion.settle - dt);
      if (portion.settle > 0) return;
      portion.reassign -= dt;
      if (portion.reassign <= 0 || !portion.hunter || portion.hunter.still || portion.hunter.food || portion.hunter.resetIn > 0) {
        portion.reassign = 5;
        var nearest = Infinity;
        portion.hunter = null;
        arena.particles.forEach(function (particle) {
          if (particle.still || particle.food || particle.resetIn > 0) return;
          var dx = portion.x - particle.x - particle.size / 2;
          var dy = portion.y - particle.y - particle.size / 2;
          var distance = Math.hypot(dx,dy) - 15*Math.cos(particle.angle-Math.atan2(dy,dx));
          if (distance < nearest) { nearest = distance; portion.hunter = particle; }
        });
      }
      if (portion.hunter) portion.hunter.food = portion;
    });
  }

  function paint(particle) {
    particle.element.style.transform = "translate3d(" + particle.x.toFixed(2) + "px," + particle.y.toFixed(2) + "px,0)";
    var shimmer=Math.sin(particle.phase*Math.PI/12)*.047;
    var heading=particle.bearing+shimmer;
    particle.element.style.setProperty("--heading",heading.toFixed(3)+"rad");
    var fish=particle.fish;
    var frame=Math.floor(particle.phase)%24;
    if (fish && fish.cycle && fish.frame!==frame) {
      fish.ctx.clearRect(0,0,176,144);
      fish.ctx.drawImage(fish.cycle[frame],0,0);
      fish.frame=frame;
    }
    particle.element.style.setProperty("--fish-growth", (particle.growth*(.965+.035*Math.sin(particle.depth))).toFixed(3));
  }

  function bodyRadius(particle) {
    return particle.size * .5 * particle.growth;
  }

  function updateGrowth(particle, dt) {
    particle.hunger += dt;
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
    particle.targetGrowth = Math.min(1.66, particle.targetGrowth + .22);
    if (particle.targetGrowth >= 1.66) particle.resetIn = 1.6;
  }

  function pinned(particle) {
    return particle.link === activePeek || particle.link === document.activeElement || particle.link.matches(":hover");
  }

  function contain(particle, arena) {
    var half = particle.size / 2;
    var radius = Math.max(half, bodyRadius(particle)) + 2;
    var band = arena.limits(particle.y + half, radius);
    particle.x = Math.max(band.left, Math.min(band.right, particle.x + half)) - half;
    particle.y = Math.abs(band.y-particle.y-half) > .51 ? band.y-half : particle.y;
  }

  function steer(p,arena,dt) {
    var r=p.size/2, food=p.food;
    p.turnIn-=dt;
    if (p.turnIn<=0) {
      p.target=p.angle+(Math.random()-.5)*2.85;
      p.turnIn=1.6+Math.random()*4.2;
    }
    var dx=Math.cos(p.target), dy=Math.sin(p.target);
    if (food) {
      dx=food.x-p.x-r; dy=food.y-p.y-r;
    } else {
      // Steer before reaching shore. Nearby swimmers yield gently to one another.
      var margin=r*1.75;
      var band=arena.limits(p.y+r,Math.max(r,bodyRadius(p))+2);
      dx+=2.2*(Math.max(0,1-(p.x+r-band.left)/margin)-Math.max(0,1-(band.right-p.x-r)/margin));
      dy+=2.2*(Math.max(0,1-p.y/margin)-Math.max(0,1-(arena.height-2*r-p.y)/margin));
      for(var q of arena.particles) {
        if(q===p)continue;
        var sx=p.x-q.x,sy=p.y-q.y,d2=sx*sx+sy*sy;
        if(d2>p.size*p.size*2.25)continue;
        var d=Math.max(1,Math.sqrt(d2)), force=2.6*Math.max(0,1-d/(1.5*p.size))/d;
        dx+=sx*force;dy+=sy*force;
      }
    }
    var turn=Math.atan2(dy,dx)-p.angle;
    turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    var rate=food?2.38:1.14;
    p.yaw+=(Math.max(-rate,Math.min(rate,turn*(food?4:2)))-p.yaw)*(1-Math.exp(-dt*5));
    p.angle+=p.yaw*dt;
    p.pulse+=dt*(.92+.038*p.finSpeed);
    p.depth+=dt*.55;
    // A few tail beats, then a slow glide. Slow down for tight turns.
    var stroke=Math.pow(.5+.5*Math.sin(p.pulse),2);
    var cruise=food?1.5:.26+stroke*1.08;
    var desired=p.speed*cruise*Math.max(.13,Math.cos(turn*.79));
    p.velocity+=(desired-p.velocity)*(1-Math.exp(-dt*2.8));
    p.phase+=dt*p.finSpeed*(.53+.7*stroke+.31*Math.abs(p.yaw)+(food ? .34 : 0));
    p.bearing=p.angle-p.yaw*.14;
    p.x+=Math.cos(p.angle)*p.velocity*dt;
    p.y+=Math.sin(p.angle)*p.velocity*dt;
    contain(p,arena);
  }

  var previousTime = 0;
  function wander(time) {
    var dt = Math.min((time - previousTime) / 1000, .04);
    previousTime = time;
    if (!document.hidden && !dialog.open && !library.classList.contains("motion-paused")) {
      if(garden.drawWater)garden.drawWater(time);
      arenas.forEach(function (arena) {
        if (arena.floor) {
          var bounds=arena.floor.getBoundingClientRect();
          if(bounds.bottom<0 || bounds.top>window.innerHeight) return;
        }
        findFood(arena, dt);
        arena.particles.forEach(function (particle) {
          if (particle.still) return;
          updateGrowth(particle, dt);
          steer(particle,arena,dt);
        });
        // Keep the click targets apart; a hovered or focused paper never gets nudged.
        arena.particles.forEach(function (a, i) {
          arena.particles.slice(i + 1).forEach(function (b) {
            var dx = b.x - a.x;
            var dy = b.y - a.y;
            var distance = Math.hypot(dx, dy);
            var separation = Math.max(a.size*.88, (bodyRadius(a)+bodyRadius(b))*.9);
            if (distance >= separation || (a.still && b.still)) return;
            var nx = distance ? dx / distance : 1;
            var ny = distance ? dy / distance : 0;
            var overlap = separation - distance;
            if (!a.still) {
              a.x -= nx * overlap * (b.still ? 1 : .5);
              a.y -= ny * overlap * (b.still ? 1 : .5);
              contain(a, arena);
            }
            if (!b.still) {
              b.x += nx * overlap * (a.still ? 1 : .5);
              b.y += ny * overlap * (a.still ? 1 : .5);
              contain(b, arena);
            }
          });
        });
        var visible = 0;
        arena.portions.forEach(function (portion) {
          if (!portion.active) return;
          visible++;
          var eater = arena.particles.find(function (particle) {
            if (particle.still || particle.resetIn > 0) return false;
            var radius=bodyRadius(particle)*.91;
            var mouthX=particle.x+particle.size/2+Math.cos(particle.bearing)*radius;
            var mouthY=particle.y+particle.size/2+Math.sin(particle.bearing)*radius;
            return Math.hypot(portion.x-mouthX,portion.y-mouthY)<arena.biteRadius;
          });
          if (eater) {
            feed(eater);
            portion.active = false;
            visible--;
            portion.hunter = null;
            portion.timer = 2.2 + Math.random() * 3;
            portion.hideIn = .24;
            portion.element.classList.add("is-eaten");
          }
        });
        // Refill from a different spot, allowing the last bite to fade first.
        if (visible < arena.minimum) {
          var next = arena.portions.find(function (item) { return !item.active && !item.hideIn; });
          if (next) spawnFood(next, arena);
        }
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
  viewToggle.hidden = false;
  function updateMotion() {
    library.classList.toggle("motion-paused", garden.hidden || reducedMotion.matches);
    document.dispatchEvent(new Event("pond-motion"));
  }
  viewToggle.addEventListener("click", function () {
    var showList = list.hidden;
    list.hidden = !showList;
    garden.hidden = key.hidden = showList;
    viewToggle.textContent = showList ? "Pond view" : "List view";
    hint.textContent = showList ? "Publications by year, newest first." : pondHint;
    updateMotion();
    filter();
  });
  updateMotion();
  if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", updateMotion);
  input.addEventListener("input", filter);
  filter();
  window.requestAnimationFrame(wander);
}());
