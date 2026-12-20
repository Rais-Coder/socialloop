import { existsSync } from "node:fs";
import path from "node:path";

// Reuse the workspace's verified local binary when available on Windows.
// Other systems can use MongoDB Memory Server's normal download mechanism.
export const mongoBinary = {
  version: "7.0.24",
  systemBinary:
    process.env.MONGOMS_SYSTEM_BINARY ||
    (process.platform === "win32" &&
    existsSync(path.resolve("../.dist/mongo/mongod-x64-win32-7.0.24.exe"))
      ? path.resolve("../.dist/mongo/mongod-x64-win32-7.0.24.exe")
      : undefined),
};
