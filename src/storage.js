// Local project storage with atomic writes, backups and recovery.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ID = /^[0-9a-f-]{36}$/;
const HISTORY_GAP = 5 * 60 * 1000;
const HISTORY_KEEP = 5;

function createStore(root) {
  fs.mkdirSync(root, { recursive: true });
  const recovered = new Set();

  function dirOf(id) {
    if (!ID.test(id)) throw new Error('Invalid project id');
    return path.join(root, id);
  }

  function writeAtomic(file, text) {
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try {
      fs.writeFileSync(fd, text);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, file);
  }

  function read(file, id) {
    try {
      const p = JSON.parse(fs.readFileSync(file, 'utf8'));
      const ok = p && p.id === id && typeof p.name === 'string' && typeof p.notes === 'string';
      return ok ? p : null;
    } catch {
      return null;
    }
  }

  function history(dir) {
    const h = path.join(dir, 'history');
    fs.mkdirSync(h, { recursive: true });
    return fs.readdirSync(h).filter(f => /^\d+\.json$/.test(f))
      .sort((a, b) => parseInt(b) - parseInt(a))
      .map(f => path.join(h, f));
  }

  function load(id) {
    const dir = dirOf(id);
    const main = path.join(dir, 'project.json');
    let project = read(main, id);
    if (!project) {
      const backups = [main + '.tmp', path.join(dir, 'previous.json'), ...history(dir)];
      for (const file of backups) {
        project = read(file, id);
        if (project) break;
      }
      if (!project) throw new Error('This project and its backups could not be read');
      if (fs.existsSync(main)) fs.copyFileSync(main, path.join(dir, `damaged-${Date.now()}.json`));
      writeAtomic(main, JSON.stringify(project, null, 2));
      recovered.add(id);
    }
    return { ...project, recovered: recovered.has(id) };
  }

  function create(name) {
    const clean = String(name).trim().slice(0, 80);
    if (!clean) throw new Error('Enter a project name');
    const now = new Date().toISOString();
    const project = { format: 1, id: crypto.randomUUID(), name: clean, notes: '', created: now, updated: now };
    const dir = dirOf(project.id);
    fs.mkdirSync(dir);
    const text = JSON.stringify(project, null, 2);
    writeAtomic(path.join(dir, 'project.json'), text);
    writeAtomic(path.join(dir, 'previous.json'), text);
    return project;
  }

  function save(id, notes) {
    const { recovered: _, ...old } = load(id);
    if (old.notes === notes) return old;
    const dir = dirOf(id);
    const oldText = JSON.stringify(old, null, 2);
    writeAtomic(path.join(dir, 'previous.json'), oldText);
    const past = history(dir);
    const newest = past.length ? parseInt(path.basename(past[0])) : 0;
    if (Date.now() - newest >= HISTORY_GAP) {
      writeAtomic(path.join(dir, 'history', `${Date.now()}.json`), oldText);
      history(dir).slice(HISTORY_KEEP).forEach(f => fs.unlinkSync(f));
    }
    const next = { ...old, notes: String(notes), updated: new Date().toISOString() };
    writeAtomic(path.join(dir, 'project.json'), JSON.stringify(next, null, 2));
    return next;
  }

  function list() {
    return fs.readdirSync(root).filter(id => ID.test(id)).map(id => {
      try {
        const { notes, ...summary } = load(id);
        return summary;
      } catch {
        return { id, name: 'Unreadable project', updated: '', damaged: true };
      }
    }).sort((a, b) => b.updated.localeCompare(a.updated));
  }

  return { create, load, save, list };
}

module.exports = { createStore };
