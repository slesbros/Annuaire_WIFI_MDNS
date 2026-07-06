const os = require("os");
const mdns = require("multicast-dns");

function getLocalIPv4Addresses() {
  const nets = os.networkInterfaces();
  const addresses = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        addresses.push(net.address);
      }
    }
  }

  return addresses;
}

// Fait répondre ce processus aux requêtes Bonjour/mDNS pour "<hostname>.local",
// pour que n'importe quel appareil du wifi puisse taper ce nom au lieu d'une IP.
function startMdnsResponder(hostname) {
  const fqdn = hostname.toLowerCase().endsWith(".local")
    ? hostname.toLowerCase()
    : `${hostname.toLowerCase()}.local`;

  const responder = mdns();

  responder.on("query", (query) => {
    const isAskingForUs = query.questions.some(
      (q) =>
        q.name.toLowerCase() === fqdn &&
        (q.type === "A" || q.type === "ANY")
    );
    if (!isAskingForUs) return;

    const addresses = getLocalIPv4Addresses();
    if (addresses.length === 0) return;

    responder.respond({
      answers: addresses.map((address) => ({
        name: fqdn,
        type: "A",
        ttl: 120,
        data: address,
      })),
    });
  });

  responder.on("error", (err) => {
    console.error("Erreur mDNS (l'annonce Bonjour est indisponible) :", err.message);
  });

  console.log(`Annonce Bonjour active : http://${fqdn}`);

  return responder;
}

module.exports = { startMdnsResponder };
