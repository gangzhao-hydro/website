(function () {
  "use strict";

  var library = document.querySelector("[data-publication-library]");
  if (!library) return;

  var tools = library.querySelector("[data-publication-search]");
  var input = tools.querySelector("input");
  var status = tools.querySelector("[aria-live]");
  var empty = library.querySelector(".library-empty");
  var collections = Array.from(library.querySelectorAll(".paper-collection")).map(function (section) {
    var jumpLink = library.querySelector('a[href="#' + section.id + '"]');
    var cards = Array.from(section.querySelectorAll(".paper-card")).map(function (card) {
      return { element: card, text: card.textContent.toLowerCase() };
    });

    return { section: section, jumpLink: jumpLink, cards: cards, count: section.querySelector("[data-collection-count]") };
  });

  function filter() {
    var terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var total = 0;

    collections.forEach(function (collection) {
      var matches = 0;
      collection.cards.forEach(function (card) {
        var match = terms.every(function (term) { return card.text.includes(term); });
        card.element.hidden = !match;
        if (match) matches += 1;
      });

      var hide = terms.length > 0 && matches === 0;
      collection.section.hidden = hide;
      collection.jumpLink.hidden = hide;
      collection.count.textContent = matches + (matches === 1 ? " paper" : " papers");
      total += matches;
    });

    empty.hidden = total > 0;
    status.textContent = terms.length ? total + (total === 1 ? " matching paper" : " matching papers") : "";
  }

  tools.hidden = false;
  input.addEventListener("input", filter);
  filter();
}());
