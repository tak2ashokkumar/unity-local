// Mock routes for one Curated Collection, so changes made on the Collection view page
// (dashboard order after drag and drop, added / removed dashboards) survive a page refresh:
//   GET   /customer/collections/<uuid>/   -> the collection (from the in-memory store)
//   PATCH /customer/collections/<uuid>/   -> JSON body is merged into the stored collection
//
// The store is seeded from customer/collections.json (never modified here) and lives until the
// mock server restarts. The PATCH body sends dashboards as [{ id, order }]; the stored entries keep
// the response shape { order, id, name, uuid }, with name / uuid looked up from the existing
// dashboard mocks (customer/dashboards.type-preset.json + customer/persona/dashboards.json).
// A multipart PATCH (banner image upload) has no JSON body, so the stored record is returned as-is.
// The list endpoint (/customer/collections/) is still served by the generic handler in server.js.

const fs = require("fs");
const path = require("path");

const CUSTOMER_DIR = path.join(__dirname, "..", "customer");
const COLLECTIONS_FILE = path.join(CUSTOMER_DIR, "collections.json");
const DASHBOARD_FILES = [
  path.join(CUSTOMER_DIR, "dashboards.type-preset.json"),
  path.join(CUSTOMER_DIR, "persona", "dashboards.json")
];

let store = null;

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function toList(data) {
  return Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : []);
}

function getStore() {
  if (!store) {
    store = {};
    toList(readJson(COLLECTIONS_FILE, [])).forEach(collection => {
      if (collection && collection.uuid) {
        store[collection.uuid] = JSON.parse(JSON.stringify(collection));
      }
    });
  }
  return store;
}

function findDashboard(id) {
  for (const filePath of DASHBOARD_FILES) {
    const match = toList(readJson(filePath, [])).find(d => d && String(d.id) === String(id));
    if (match) {
      return match;
    }
  }
  return null;
}

// [{ id, order }] -> [{ order, id, name, uuid }], sorted by order. Known entries keep their stored
// name / uuid; new ones are looked up in the dashboard mocks.
function toStoredDashboards(payload, current) {
  return payload
    .map((item, index) => {
      const id = item && typeof item === "object" ? item.id : item;
      const existing = (current || []).find(d => d && String(d.id) === String(id));
      const source = existing || findDashboard(id) || {};
      const order = item && typeof item === "object" && item.order !== undefined ? Number(item.order) : index;
      return { order, id, name: source.name || "", uuid: source.uuid || "" };
    })
    .sort((a, b) => a.order - b.order);
}

module.exports = function registerCollectionRoutes(app) {
  app.get("/customer/collections/:uuid/", (req, res, next) => {
    const collection = getStore()[req.params.uuid];
    if (!collection) {
      return next();
    }
    return res.json(collection);
  });

  app.patch("/customer/collections/:uuid/", (req, res, next) => {
    const collections = getStore();
    const collection = collections[req.params.uuid];
    if (!collection) {
      return next();
    }
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const updated = { ...collection, ...body, updated_at: new Date().toISOString() };
    if (Array.isArray(body.dashboards)) {
      updated.dashboards = toStoredDashboards(body.dashboards, collection.dashboards);
    }
    collections[req.params.uuid] = updated;
    return res.json(updated);
  });
};
