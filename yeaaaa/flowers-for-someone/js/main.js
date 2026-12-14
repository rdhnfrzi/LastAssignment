
onload = () => {
  const c = setTimeout(() => {
    document.body.classList.remove("not-loaded");

    const titles = ('Hope You Like it, Nad.').split('')
    const titleElement = document.getElementById('title');
    let index = 0;

    function appendTitle() {
      if (index < titles.length) {
        titleElement.innerHTML += titles[index];
        index++;
        setTimeout(appendTitle, 300); // 1000ms delay
      } else {
        // Typing finished: let the "Create Your Memory" feature know (js/memory.js).
        document.dispatchEvent(new CustomEvent('hope-text-complete'));
      }
    }

    appendTitle();

    clearTimeout(c);
  }, 1000);
};