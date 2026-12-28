const $ = id => document.getElementById(id);
let current = null;
let dirty = false;
let timer = null;

function message(text) {
  $('message').textContent = text || '';
  $('message').hidden = !text;
}

async function showDashboard() {
  const result = await aravotix.list();
  if (!result.ok) return message(result.error);
  current = null;
  $('editor').hidden = true;
  $('dashboard').hidden = false;
  $('empty').hidden = result.data.length > 0;
  $('projects').replaceChildren(...result.data.map(p => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const name = document.createElement('span');
    const date = document.createElement('small');
    name.textContent = p.name;
    date.textContent = p.damaged ? 'Cannot be opened' : new Date(p.updated).toLocaleString();
    button.append(name, date);
    button.onclick = () => openProject(p.id);
    item.append(button);
    return item;
  }));
}

async function openProject(id) {
  const result = await aravotix.open(id);
  if (!result.ok) return message(result.error);
  current = result.data;
  dirty = false;
  message(current.recovered ? 'The last saved file was damaged, so a backup was restored. Check your recent changes.' : '');
  $('title').textContent = current.name;
  $('notes').value = current.notes;
  $('status').textContent = 'Saved';
  $('dashboard').hidden = true;
  $('editor').hidden = false;
}

async function save() {
  clearTimeout(timer);
  timer = null;
  if (!current || !dirty) return true;
  dirty = false;
  const result = await aravotix.save(current.id, $('notes').value);
  if (!result.ok) {
    dirty = true;
    $('status').textContent = 'Not saved';
    message('Could not save: ' + result.error);
    return false;
  }
  if (!dirty) $('status').textContent = 'Saved';
  return true;
}

$('notes').addEventListener('input', () => {
  dirty = true;
  $('status').textContent = 'Saving…';
  if (!timer) timer = setTimeout(save, 700);
});

$('create').addEventListener('submit', async event => {
  event.preventDefault();
  const result = await aravotix.create($('name').value);
  if (!result.ok) return message(result.error);
  $('name').value = '';
  openProject(result.data.id);
});

$('back').addEventListener('click', async () => {
  if (await save()) { message(''); showDashboard(); }
});

window.addEventListener('beforeunload', () => {
  if (current && dirty) aravotix.saveNow(current.id, $('notes').value);
});

showDashboard();
