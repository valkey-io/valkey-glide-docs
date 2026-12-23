/**
 * Access to the disposable Valkey endpoints that Compose provides to the runner.
 * The checker never starts or stops containers. It only waits for the endpoints
 * and resets them, and it resets them only when they are marked disposable.
 */
import net from "node:net";
import { CommandError, FailureKind } from "./process.mjs";

const disposableVariable = "EXAMPLES_VALKEY_DISPOSABLE";

/**
 * Connection settings passed to examples through environment variables.
 * @typedef {object} ValkeyEndpoints
 * @property {string} host
 * @property {number} port Standalone server port.
 * @property {number} clusterPort Port of the single-node cluster.
 */

/**
 * Reads endpoints from VALKEY_HOST, VALKEY_PORT, and VALKEY_CLUSTER_PORT.
 * @param {Record<string, string | undefined>} [environment]
 * @returns {ValkeyEndpoints}
 */
export function readEndpoints(environment = process.env) {
  return {
    host: environment.VALKEY_HOST ?? "localhost",
    port: Number(environment.VALKEY_PORT ?? 6379),
    clusterPort: Number(environment.VALKEY_CLUSTER_PORT ?? 7000),
  };
}

/**
 * Converts endpoints to the environment variables examples read.
 * @param {ValkeyEndpoints} endpoints
 * @returns {Record<string, string>}
 */
export function endpointEnvironment(endpoints) {
  return {
    VALKEY_HOST: endpoints.host,
    VALKEY_PORT: String(endpoints.port),
    VALKEY_CLUSTER_HOST: endpoints.host,
    VALKEY_CLUSTER_PORT: String(endpoints.clusterPort),
  };
}

/**
 * Reports whether the environment marks the endpoints as safe to flush.
 * Only the examples-runner container sets this variable.
 * @param {Record<string, string | undefined>} [environment]
 * @returns {boolean}
 */
export function isDisposable(environment = process.env) {
  return environment[disposableVariable] === "1";
}

/**
 * Sends one inline command and resolves with the first reply line.
 *
 * @param {string} host
 * @param {number} port
 * @param {string} command Inline command such as `PING`.
 * @param {number} [timeoutMilliseconds]
 * @returns {Promise<string>}
 */
export function sendInlineCommand(
  host,
  port,
  command,
  timeoutMilliseconds = 5000,
) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port, timeout: timeoutMilliseconds });
    let reply = "";
    socket.once("error", reject);
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error(`timed out talking to ${host}:${port}`));
    });
    socket.once("connect", () => socket.write(`${command}\r\n`));
    socket.on("data", (chunk) => {
      reply += chunk.toString("utf8");
      if (!reply.includes("\r\n")) {
        return;
      }
      socket.destroy();
      resolve(reply.slice(0, reply.indexOf("\r\n")));
    });
  });
}

function endpointList(endpoints) {
  return [
    { name: "standalone", port: endpoints.port },
    { name: "cluster", port: endpoints.clusterPort },
  ];
}

async function pingOnce(host, port) {
  try {
    return (await sendInlineCommand(host, port, "PING", 1000)) === "+PONG";
  } catch {
    return false;
  }
}

/**
 * Waits until both endpoints answer PING.
 *
 * @param {ValkeyEndpoints} endpoints
 * @param {{ attempts?: number, delayMilliseconds?: number }} [options]
 * @throws {CommandError} Infrastructure failure when an endpoint never answers.
 */
export async function waitForEndpoints(
  endpoints,
  { attempts = 30, delayMilliseconds = 1000 } = {},
) {
  for (const endpoint of endpointList(endpoints)) {
    await waitForEndpoint(endpoints.host, endpoint, attempts, delayMilliseconds);
  }
}

async function waitForEndpoint(host, endpoint, attempts, delayMilliseconds) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await pingOnce(host, endpoint.port)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, delayMilliseconds));
  }
  throw new CommandError(
    `Valkey ${endpoint.name} endpoint ${host}:${endpoint.port} did not answer PING. Start it with "docker compose -f examples/compose.yaml up -d --build --wait" and run the checker inside examples-runner.`,
    FailureKind.infrastructure,
  );
}

/**
 * Creates the function that empties both endpoints before a scenario.
 *
 * @param {ValkeyEndpoints} endpoints
 * @param {{ disposable: boolean }} options
 * @returns {() => Promise<void>} Flushes standalone and cluster, or throws without
 *   touching either when the endpoints are not disposable.
 */
export function createFlush(endpoints, { disposable }) {
  return async function flushEndpoints() {
    if (!disposable) {
      throw new CommandError(
        `Refusing to flush Valkey: ${disposableVariable}=1 is not set. Run the checker inside examples-runner.`,
        FailureKind.infrastructure,
      );
    }
    for (const endpoint of endpointList(endpoints)) {
      const reply = await sendInlineCommand(
        endpoints.host,
        endpoint.port,
        "FLUSHALL",
      );
      if (reply !== "+OK") {
        throw new CommandError(
          `FLUSHALL on ${endpoint.name} returned ${reply}`,
          FailureKind.infrastructure,
        );
      }
    }
  };
}
