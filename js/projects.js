// The semantic article is the project record. Reuse it in the detail view
// so the initial document, search engines and the modal have the same copy.
export function setupProjects({ show, attach, detach, launchLab }) {
  const dialog = document.getElementById('case');
  const content = dialog.querySelector('.case-content');

  function preview(cover, text) {
    if (!attach || !text) return;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    cover.prepend(canvas);
    const note = cover.querySelector('.cover-note');
    if (note) note.hidden = false;
    return attach(canvas, [text], { density: 79, radius: 76 });
  }
  for (const card of document.querySelectorAll('.project')) {
    const text = card.dataset.preview;
    const cover = card.querySelector('.cover');
    const template = cover.cloneNode(true);
    const details = card.querySelector('details');
    const button = document.createElement('button');
    button.className = 'link';
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(...details.querySelector('summary').childNodes);
    details.replaceWith(button);
    preview(cover, text);

    button.addEventListener('click', () => {
      const title = document.createElement('h2');
      title.id = 'case-title';
      title.textContent = card.querySelector('h3').textContent;
      const media = template.cloneNode(true);
      const story = details.querySelector('.story').cloneNode(true);
      story.querySelectorAll('h4').forEach(heading => {
        const h3 = document.createElement('h3');
        h3.textContent = heading.textContent;
        heading.replaceWith(h3);
      });
      const links = card.querySelector('.project-links').cloneNode(true);
      if (launchLab) {
        links.querySelector('[data-lab]')?.addEventListener('click', () => {
          dialog.close();
          launchLab(button);
        });
      }
      content.replaceChildren(title, media, card.querySelector('.description').cloneNode(true),
        card.querySelector('.stack').cloneNode(true), story, links);
      show(dialog, button, () => {
        detach(field);
        content.replaceChildren();
      });
      const field = preview(media, text);
    });
  }
}
