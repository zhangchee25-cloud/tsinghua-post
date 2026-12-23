import { randomUUID } from "node:crypto";
import { BlobsServer } from "@netlify/blobs/server";
import { getStore } from "@netlify/blobs";

export async function openLocal(directory) {
  const token = randomUUID();
  const server = new BlobsServer({ directory, token, logger: () => {} });
  const { address } = await server.start();
  const store = getStore({
    name: "yuanpost",
    apiURL: address,
    siteID: "local-site",
    token,
    consistency: "strong",
  });
  return { store, stop: () => server.stop() };
}
