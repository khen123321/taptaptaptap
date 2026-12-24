import { spawn } from "node:child_process";

// Two independent psql sessions. The owner holds an exclusive gate; both
// workers announce readiness before attempting a shared transaction lock.
export async function race(args, env, gate, statements) {
  const session = () => {
    const child = spawn("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", ...args],
      { env, stdio: ["pipe", "pipe", "pipe"] });
    let output = "", errors = "";
    const waiters = new Map();
    child.stdout.on("data", b => {
      output += b;
      for (const [marker, resolve] of waiters) if (output.includes(marker)) {
        waiters.delete(marker); resolve();
      }
    });
    child.stderr.on("data", b => { errors += b; });
    const done = new Promise(resolve => child.on("close", code => resolve({ code, output, errors })));
    const send = s => child.stdin.write(s + "\n");
    const wait = marker => Promise.race([
      new Promise(r => output.includes(marker) ? r() : waiters.set(marker, r)),
      done.then(r => { throw Error("Session ended before " + marker + ": " + r.errors); })
    ]);
    return { send, wait, done, close: () => child.stdin.end(), kill: () => child.kill() };
  };
  const owner = session(), workers = [session(), session()];
  try {
    owner.send(`SELECT pg_advisory_lock(${gate}); SELECT 'GATE_READY';`);
    await owner.wait("GATE_READY");
    for (const w of workers) w.send(`BEGIN; SELECT 'WORKER_READY';`);
    await Promise.all(workers.map(w => w.wait("WORKER_READY")));
    for (let i = 0; i < 2; i++) {
      workers[i].send(`SELECT pg_advisory_xact_lock_shared(${gate});\n${statements[i]}\nCOMMIT;`);
      workers[i].close();
    }
    owner.send(`SELECT pg_advisory_unlock(${gate});`);
    owner.close();
    return await Promise.all(workers.map(w => w.done));
  } finally {
    owner.kill();
    for (const w of workers) w.kill();
  }
}
