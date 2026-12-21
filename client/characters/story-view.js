/* Character story dialog for the selection screen. */
(function (root) {
  'use strict';
  const markup = `
    <dialog id="character-story-dialog" aria-labelledby="character-story-title">
      <header class="character-story-header">
        <h2 id="character-story-title"></h2>
        <button class="btn sm" id="character-story-close" type="button">বন্ধ করো</button>
      </header>
      <p id="character-story-trait"></p>
      <p id="character-story-bio"></p>
      <p id="character-story-connection"></p>
      <p id="character-story-dialogue"></p>
      <h3>আঞ্চলিক মিলন উৎসব</h3>
      <div id="character-story-chapters"></div>
    </dialog>`;
  function bind(document, getCharacter, story) {
    const dialog = document.getElementById('character-story-dialog');
    const field = name => dialog.querySelector('#character-story-' + name);
    document.getElementById('character-story-open').addEventListener('click', () => {
      const character = getCharacter();
      if (!character?.identity) return;
      field('title').textContent = character.nameBn;
      field('trait').textContent = 'স্বভাব: ' + character.identity.trait;
      field('bio').textContent = character.identity.biography;
      field('connection').textContent = character.identity.connection;
      field('dialogue').textContent = '“' + character.identity.dialogue + '”';
      const chapters = field('chapters');
      chapters.replaceChildren();
      for (const [title, body] of story || []) {
        const heading = document.createElement('h4');
        const paragraph = document.createElement('p');
        heading.textContent = title;
        paragraph.textContent = body;
        chapters.append(heading, paragraph);
      }
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    field('close').addEventListener('click', () => dialog.close());
  }
  root.GuliCharacterStory = {markup, bind};
})(globalThis);
