// Mock route for the Unity View topology, Private Cloud view:
//   GET /customer/unity_discovery/unity_view/topology/?view=pc_view&node=org            all private clouds
//   GET /customer/unity_discovery/unity_view/topology/?view=pc_view&node=pc&uuid=<uuid> one private cloud
//   GET /customer/unity_discovery/unity_view/topology/?view=default&node=pc             complete topology
// Data (never modified here): customer/unity_discovery/unity_view/topology/pc_view.json and <uuid>.json
// Every other view falls through to the generic handler in server.js (topology.json).

const fs = require("fs");
const path = require("path");

const TOPOLOGY_DIR = path.join(__dirname, "..", "customer", "unity_discovery", "unity_view", "topology");

function readTopology(name) {
  const filePath = path.join(TOPOLOGY_DIR, path.basename(String(name)) + ".json");
  return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : null;
}

function getCompleteTopology() {
  const complete = readTopology("pc_view") || { nodes: [], links: [] };
  complete.nodes
    .filter(node => node.device_type === "private_cloud")
    .map(node => readTopology(node.uuid))
    .filter(cloud => cloud)
    .forEach(cloud => {
      complete.nodes = complete.nodes.concat(cloud.nodes.filter(node => node.device_type !== "private_cloud"));
      complete.links = complete.links.concat(cloud.links);
    });
  return complete;
}

module.exports = app => {
  app.get("/customer/unity_discovery/unity_view/topology/", (req, res, next) => {
    const { view, node, uuid } = req.query;
    if (view === "default" && node === "pc") {
      return res.json(getCompleteTopology());
    }
    if (view !== "pc_view") {
      return next();
    }
    if (node === "org") {
      return res.json(readTopology("pc_view"));
    }
    const cloud = node === "pc" && uuid ? readTopology(uuid) : null;
    if (cloud) {
      return res.json(cloud);
    }
    // A single resource has nothing below it, so only the resource itself is returned.
    return res.json({ nodes: getCompleteTopology().nodes.filter(item => item.uuid === uuid), links: [] });
  });
};
