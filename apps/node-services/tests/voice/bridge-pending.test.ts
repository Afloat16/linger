import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { afterEach, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { startHttpHost } from "../../src/http-host.js";
import {
  proxyVoiceBridge,
  VOICE_BRIDGE_PATH,
} from "../../src/voice/bridge-proxy.js";

const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

async function pendingBridge() {
  const worker = createServer();
  const workerSockets = new Set<Duplex>();
  worker.on("upgrade", (_request, socket) => {
    workerSockets.add(socket);
    socket.on("error", () => {});
    socket.on("end", () => socket.destroy());
    socket.on("close", () => workerSockets.delete(socket));
    socket.resume();
  });
  await new Promise<void>((resolve) => worker.listen(0, "127.0.0.1", resolve));
  cleanup.push(async () => {
    for (const socket of workerSockets) socket.destroy();
    await new Promise<void>((resolve) => worker.close(() => resolve()));
  });
  const host = await startHttpHost({ host: "127.0.0.1", port: 0 });
  const sockets = new Set<{ terminate(): void }>();
  host.mountUpgrade(
    VOICE_BRIDGE_PATH,
    proxyVoiceBridge({
      credential: "credential",
      target: () => ({
        port: (worker.address() as AddressInfo).port,
        token: "worker-token",
      }),
      logger: { log: vi.fn(), child: vi.fn() },
      sockets,
    }),
  );
  host.finishStartup();
  const phone = new WebSocket(
    `ws://127.0.0.1:${host.port}${VOICE_BRIDGE_PATH}`,
    {
      headers: { authorization: "Bearer credential" },
    },
  );
  phone.on("error", () => {});
  cleanup.push(async () => {
    phone.terminate();
    for (const socket of sockets) socket.terminate();
    for (const socket of workerSockets) socket.destroy();
    await host.close();
  });
  await vi.waitFor(() => expect(workerSockets.size).toBe(1));
  return { sockets, workerSockets, phone };
}

it("tracks pending worker handshakes so stopping the role closes both connections", async () => {
  const { sockets, workerSockets, phone } = await pendingBridge();
  expect(sockets.size).toBe(1);
  for (const socket of sockets) socket.terminate();
  await vi.waitFor(() => {
    expect(phone.readyState).toBe(WebSocket.CLOSED);
    expect(workerSockets.size).toBe(0);
    expect(sockets.size).toBe(0);
  });
});

it("cancels a pending worker connection when the phone leaves", async () => {
  const { sockets, workerSockets, phone } = await pendingBridge();
  phone.terminate();
  await vi.waitFor(
    () => {
      expect(workerSockets.size).toBe(0);
      expect(sockets.size).toBe(0);
    },
    { timeout: 500 },
  );
});
