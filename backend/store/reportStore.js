// Simple in-memory store. Swap for Redis/DB in production if you need
// reports to survive a server restart or to run multiple server instances.
const store = new Map();

function save(id, data) {
  store.set(id, { data, createdAt: Date.now() });
}

function get(id) {
  const entry = store.get(id);
  return entry ? entry.data : null;
}

module.exports = { save, get };
