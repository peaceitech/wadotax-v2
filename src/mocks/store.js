import { ServiceError } from "../services/errors.js";

// Records in memory. They are lost on refresh and never saved to the browser.
export function createStore(fixtures) {
  let tables = structuredClone(fixtures);

  const find = (table, id) => {
    const record = tables[table].find((item) => item.id === id);
    if (!record)
      throw new ServiceError("not_found", { message: `No ${table} record.` });
    return record;
  };

  return {
    all: (table) => tables[table],
    find,
    insert(table, record) {
      tables[table].unshift(record);
      return record;
    },
    // Rejects a change based on an older version, as If-Match will.
    update(table, { id, version, ...changes }) {
      const record = find(table, id);
      if (record.version !== version) throw new ServiceError("stale_record");
      return Object.assign(record, changes, { version: version + 1 });
    },
    reset() {
      tables = structuredClone(fixtures);
    },
  };
}
