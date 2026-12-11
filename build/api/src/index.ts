import express, { Express, Request, Response } from "express";
import dotenv from "dotenv";
import cors from "cors";
import appConfig from "./AppConfig";
import * as smartnode from "./smartnode";
import { deposit, importValidatorKey, quoteDeposit } from "./validators";

dotenv.config();
const { API_PORT = 3000 } = process.env;

const app: Express = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Only expose the environment variables the UI actually needs.
const EXPOSED_ENV_KEYS = new Set(["NETWORK"]);

app.get("/api/v1/environment/:key", (req: Request, res: Response) => {
  const key = req.params.key;
  res.send({ value: EXPOSED_ENV_KEYS.has(key) ? process.env[key] ?? "" : "" });
});

app.get("/api/v1/config", (req: Request, res: Response) => {
  res.send(appConfig.getConfig());
});

app.get("/api/v1/w3s-status", async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${appConfig.getConfig().w3sUrl}/upcheck`);
    res.send({
      status: response.ok ? "success" : "error",
      error: response.ok ? "" : response.statusText,
    });
  } catch (error) {
    console.log(error);
    res.send({ status: "error", error: "Web3Signer not available" });
  }
});

app.get("/api/v1/version", async (req: Request, res: Response) => {
  const response = await smartnode.get("version");
  res.send(response.version ?? "");
});

// Routes the UI never needs and that would expose secrets or destroy data if
// called by another container on the Dappnode network.
const BLOCKED_SMARTNODE_ROUTES = new Set([
  "wallet/export",
  "wallet/rebuild",
  "service/terminate-data-folder",
]);

// Generic passthrough to the Smart Node HTTP API. The UI (and the Advanced
// tab) call Smart Node routes through here so the API token never leaves the
// container. Body: { method: "GET" | "POST", path: "node/status", params: {} }
app.post("/api/v1/smartnode", async (req: Request, res: Response) => {
  const { method = "GET", path, params = {} } = req.body ?? {};
  if (typeof path !== "string" || (method !== "GET" && method !== "POST")) {
    res.status(400).send({ status: "error", error: "Expected { method: GET|POST, path, params }" });
    return;
  }
  const route = path
    .trim()
    .replace(/\/+/g, "/")
    .replace(/^\//, "")
    .replace(/^api\//, "")
    .replace(/\/$/, "")
    .toLowerCase();
  if (BLOCKED_SMARTNODE_ROUTES.has(route)) {
    res.status(403).send({ status: "error", error: `${route} is not available through the package API` });
    return;
  }
  try {
    res.send(await smartnode.call(method, path, params));
  } catch (e) {
    res.status(400).send({ status: "error", error: (e as Error).message });
  }
});

// Bond requirement + can-deposit checks for creating `count` megapool validators.
app.get("/api/v1/megapool/deposit-quote", async (req: Request, res: Response) => {
  const count = Number(req.query.count ?? 1);
  const expressTickets = Number(req.query.expressTickets ?? 0);
  res.send(await quoteDeposit(count, expressTickets));
});

// Create megapool validators. Keys are imported into Web3Signer once the
// transaction is mined.
app.post("/api/v1/megapool/deposit", async (req: Request, res: Response) => {
  const count = Number(req.body?.count ?? 1);
  const expressTickets = Number(req.body?.expressTickets ?? 0);
  res.send(await deposit(count, expressTickets));
});

// (Re)import a validator key (megapool or legacy minipool) into Web3Signer.
app.post("/api/v1/validator/import", async (req: Request, res: Response) => {
  res.send(await importValidatorKey(String(req.body?.pubkey ?? "")));
});

app.listen(API_PORT, () => {
  console.log(`⚡️[server]: Server is running at http://localhost:${API_PORT}`);
});
