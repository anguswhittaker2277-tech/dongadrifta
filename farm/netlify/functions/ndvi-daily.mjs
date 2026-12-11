// Checks for new satellite passes each day so the latest NDVI is ready when you open the map.
import { processRecent } from "../../lib/ndvi.mjs";

export default async () => {
  const log = await processRecent({ days: 12, maxPerAgg: 2 });
  console.log(log.join("\n") || "nothing new");
};

export const config = { schedule: "@daily" };
