import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { extractCertificateMetadata } from "./extract-certificate-metadata.mjs";
import { slugify } from "./lib/content-curation.mjs";

const catalogPath = "data/certificates.json";
const certificatesDirectory = "curriculo/06-certificados";
const dryRun = process.argv.includes("--dry-run");

function titleFromFilename(filename) {
  return path
    .basename(filename, path.extname(filename))
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const certificates = Array.isArray(catalog.certificates) ? catalog.certificates : [];
const bySourceFile = new Map(certificates.map(certificate => [certificate.sourceFile, certificate]));
const knownHashes = new Set(certificates.map(certificate => certificate.sha256).filter(Boolean));
const usedIds = new Set(certificates.map(certificate => certificate.id));
const files = (await readdir(certificatesDirectory))
  .filter(filename => /\.pdf$/i.test(filename))
  .sort((a, b) => a.localeCompare(b, "pt-BR"));

let added = 0;
let refreshed = 0;

for (const filename of files) {
  const bytes = await readFile(path.join(certificatesDirectory, filename));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const existing = bySourceFile.get(filename);

  if (existing) {
    const changedFile = existing.sha256 !== sha256;
    if (changedFile) {
      existing.sha256 = sha256;
      refreshed += 1;
    }
    if (existing.status === "review" && (changedFile || existing.automation?.evidence?.dateInText === undefined)) {
      try {
        const extracted = await extractCertificateMetadata(path.join(certificatesDirectory, filename), filename);
        const { checkedAt, ...evidence } = extracted.evidence;
        if (!changedFile && existing.date && existing.date !== extracted.date) evidence.dateInText = false;
        if (!changedFile && existing.issuer && existing.issuer !== extracted.issuer) evidence.issuerInText = false;
        Object.assign(existing, {
          issuer: changedFile ? extracted.issuer : existing.issuer ?? extracted.issuer,
          date: changedFile ? extracted.date : existing.date ?? extracted.date,
          displayDate: changedFile ? extracted.displayDate : existing.displayDate ?? extracted.displayDate,
          durationHours: changedFile ? extracted.durationHours : existing.durationHours ?? extracted.durationHours,
          automation: { ...existing.automation, evidence }
        });
        refreshed += 1;
      } catch {
        existing.automation = { ...existing.automation, evidence: { dateInText: false } };
        refreshed += 1;
      }
    }
    continue;
  }

  if (knownHashes.has(sha256)) continue;
  knownHashes.add(sha256);

  const baseId = slugify(titleFromFilename(filename)) || `certificado-${sha256.slice(0, 8)}`;
  let id = baseId;
  if (usedIds.has(id)) id = `${baseId}-${sha256.slice(0, 8)}`;
  usedIds.add(id);

  let extracted = null;
  try {
    extracted = await extractCertificateMetadata(path.join(certificatesDirectory, filename), filename);
    delete extracted.evidence.checkedAt;
  } catch (error) {
    console.warn(`NÃ£o foi possÃ­vel extrair metadados de ${filename}: ${error.message}`);
  }

  certificates.push({
    id,
    title: titleFromFilename(filename),
    issuer: extracted?.issuer ?? null,
    date: extracted?.date ?? null,
    displayDate: extracted?.displayDate ?? null,
    durationHours: extracted?.durationHours ?? null,
    sourceFile: filename,
    sha256,
    status: "review",
    displayOrder: null,
    automation: {
      discoveredBy: "certificate-ingestion-v1",
      discoveredAt: new Date().toISOString(),
      evidence: extracted?.evidence ?? { textExtracted: false, titleEvidence: false, sourcePages: 0, dateInText: false }
    }
  });
  added += 1;
}

catalog.schemaVersion = 1;
catalog.certificates = certificates;

if (!dryRun && (added || refreshed)) {
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
}

console.log(
  dryRun
    ? `Simulação: ${added} certificado(s) novo(s) e ${refreshed} hash(es) a atualizar.`
    : `Catálogo atualizado: ${added} certificado(s) novo(s), ${refreshed} hash(es) atualizado(s).`
);
