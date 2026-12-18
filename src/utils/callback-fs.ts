import { stat, type Stats } from "node:fs";

/**
 * Wraps the callback-based fs.stat in a Promise without util.promisify.
 */
export function getFileStats(filePath: string): Promise<Stats> {
  return new Promise<Stats>((resolve, reject) => {
    stat(filePath, (error: NodeJS.ErrnoException | null, stats: Stats) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(stats);
    });
  });
}
