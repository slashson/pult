const press = code => document.dispatchEvent(new KeyboardEvent('keydown', { key: code === 'Space' ? ' ' : 'p', code, bubbles: true }));
for (const name of ['start', 'pause', 'resume']) Pult.on(name, () => press('KeyP'));
Pult.on('press', () => press('Space'));
Pult.pad({ type: 'buttons', buttons: [{ id: 'jump', label: 'Прыжок' }] });
Pult.ready();
