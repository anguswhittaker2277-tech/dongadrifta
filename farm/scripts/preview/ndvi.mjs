// Preview: Claude previews can't load outside data, so no satellite imagery.
export const NDVI_AGGS = ["Wingfield", "Killowen"];
export async function listScenes() { throw new Error("NDVI only works on the live site: satellite data can't load inside a Claude preview."); }
export async function saveResult() { throw new Error("Not in preview"); }
export async function getResult() { return null; }
export async function fieldHistory() { return []; }
export async function getImage() { return null; }
