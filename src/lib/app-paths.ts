import path from "node:path";

export function getDataRoot(): string | null {
  const custom = process.env.CLOUD_GARDEN_DATA_DIR;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  return null;
}

export function resolveDbPath(): string {
  const custom = process.env.CLOUD_GARDEN_DB_PATH;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  const dataRoot = getDataRoot();
  if (dataRoot) {
    return path.join(dataRoot, "cloud-garden.db");
  }
  return path.resolve(process.cwd(), "data", "cloud-garden.db");
}

export function resolveEvidenceRoot(): string {
  const custom = process.env.CLOUD_GARDEN_EVIDENCE_DIR;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  const dataRoot = getDataRoot();
  if (dataRoot) {
    return path.join(dataRoot, "evidence");
  }
  return path.resolve(process.cwd(), "evidence");
}

export function resolveStagingRoot(): string {
  const custom = process.env.CLOUD_GARDEN_STAGING_DIR;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  const dataRoot = getDataRoot();
  if (dataRoot) {
    return path.join(dataRoot, "staging");
  }
  return path.resolve(process.cwd(), ".evidence-staging");
}

export function resolveTessdataDir(): string {
  const custom = process.env.CLOUD_GARDEN_TESSDATA_DIR;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  return path.resolve(process.cwd(), "ocr-data");
}
