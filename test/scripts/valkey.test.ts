import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  createFlush,
  endpointEnvironment,
  isDisposable,
  readEndpoints,
  sendInlineCommand,
  waitForEndpoints,
} from "../../scripts/examples/lib/valkey.mjs";

const servers: net.Server[] = [];

/** Starts a fake Valkey that records inline commands and answers with `reply`. */
async function startFakeValkey(reply: string) {
  const commands: string[] = [];
  const server = net.createServer((socket) => {
    socket.on("data", (chunk) => {
      commands.push(chunk.toString("utf8").trim());
      socket.write(reply);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  return { port, commands };
}

afterEach(() => {
  servers.splice(0).forEach((server) => server.close());
});

describe("readEndpoints", () => {
  it("uses defaults when nothing is set", () => {
    expect(readEndpoints({})).toEqual({
      host: "localhost",
      port: 6379,
      clusterPort: 7000,
    });
  });

  it("reads the VALKEY_ variables", () => {
    const environment = {
      VALKEY_HOST: "valkey.test",
      VALKEY_PORT: "6380",
      VALKEY_CLUSTER_PORT: "7001",
    };
    const endpoints = readEndpoints(environment);
    expect(endpointEnvironment(endpoints)).toEqual({
      VALKEY_HOST: "valkey.test",
      VALKEY_PORT: "6380",
      VALKEY_CLUSTER_HOST: "valkey.test",
      VALKEY_CLUSTER_PORT: "7001",
    });
  });
});

describe("isDisposable", () => {
  it("is true only when EXAMPLES_VALKEY_DISPOSABLE is 1", () => {
    expect(isDisposable({ EXAMPLES_VALKEY_DISPOSABLE: "1" })).toBe(true);
    expect(isDisposable({ EXAMPLES_VALKEY_DISPOSABLE: "0" })).toBe(false);
    expect(isDisposable({})).toBe(false);
  });
});

describe("createFlush", () => {
  it("flushes standalone and cluster when disposable", async () => {
    const standalone = await startFakeValkey("+OK\r\n");
    const cluster = await startFakeValkey("+OK\r\n");
    const flush = createFlush(
      { host: "127.0.0.1", port: standalone.port, clusterPort: cluster.port },
      { disposable: true },
    );

    await flush();

    expect(standalone.commands).toEqual(["FLUSHALL"]);
    expect(cluster.commands).toEqual(["FLUSHALL"]);
  });

  it("refuses to flush when not disposable", async () => {
    const standalone = await startFakeValkey("+OK\r\n");
    const cluster = await startFakeValkey("+OK\r\n");
    const flush = createFlush(
      { host: "127.0.0.1", port: standalone.port, clusterPort: cluster.port },
      { disposable: false },
    );

    await expect(flush()).rejects.toMatchObject({
      kind: "infrastructure",
      message: expect.stringContaining("Refusing to flush"),
    });
    expect(standalone.commands).toEqual([]);
    expect(cluster.commands).toEqual([]);
  });

  it("fails when an endpoint rejects FLUSHALL", async () => {
    const standalone = await startFakeValkey("-ERR denied\r\n");
    const cluster = await startFakeValkey("+OK\r\n");
    const flush = createFlush(
      { host: "127.0.0.1", port: standalone.port, clusterPort: cluster.port },
      { disposable: true },
    );

    await expect(flush()).rejects.toThrow("FLUSHALL on standalone");
  });
});

describe("waitForEndpoints", () => {
  it("resolves when both endpoints answer PING", async () => {
    const standalone = await startFakeValkey("+PONG\r\n");
    const cluster = await startFakeValkey("+PONG\r\n");

    await expect(
      waitForEndpoints(
        { host: "127.0.0.1", port: standalone.port, clusterPort: cluster.port },
        { attempts: 2, delayMilliseconds: 10 },
      ),
    ).resolves.toBeUndefined();
  });

  it("reports an infrastructure failure when an endpoint is down", async () => {
    const standalone = await startFakeValkey("+PONG\r\n");
    const unused = await startFakeValkey("+PONG\r\n");
    const closedPort = unused.port;
    servers.pop()?.close();

    await expect(
      waitForEndpoints(
        { host: "127.0.0.1", port: standalone.port, clusterPort: closedPort },
        { attempts: 2, delayMilliseconds: 10 },
      ),
    ).rejects.toMatchObject({ kind: "infrastructure" });
  });
});

describe("sendInlineCommand", () => {
  it("returns the first reply line", async () => {
    const server = await startFakeValkey("+PONG\r\nextra");
    await expect(
      sendInlineCommand("127.0.0.1", server.port, "PING"),
    ).resolves.toBe("+PONG");
  });
});
