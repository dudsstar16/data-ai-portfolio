import { normalize } from "./lib/content-curation.mjs";
import { readFile, writeFile } from "node:fs/promises";

const catalogPath = "data/projects.json";
const githubUser = "dudsstar16";
const dryRun = process.argv.includes("--dry-run");

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeUrl(value) {
  return String(value ?? "").replace(/\/$/, "").toLowerCase();
}

async function fetchRepositories() {
  const repositories = [];
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-duds-content-sync",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  for (let page = 1; ; page += 1) {
    const response = await fetch(
      `https://api.github.com/users/${githubUser}/repos?per_page=100&sort=updated&page=${page}`,
      { headers }
    );
    if (!response.ok) {
      throw new Error(`GitHub API respondeu ${response.status}: ${await response.text()}`);
    }
    const batch = await response.json();
    repositories.push(...batch);
    if (batch.length < 100) break;
  }

  return repositories.filter(repository => !repository.private && !repository.fork && !repository.archived && !repository.disabled);
}

async function fetchReadmeEvidence(repository) {
  const headers = { Accept: "application/vnd.github.raw+json", "User-Agent": "portfolio-duds-content-sync" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com/repos/${githubUser}/${repository.name}/readme`, { headers });
  if (response.status === 404) return { complete: false, signals: [] };
  if (!response.ok) throw new Error(`Falha ao consultar README de ${repository.name}: HTTP ${response.status}`);
  const text = await response.text();
  const sections = [...text.matchAll(/^#{1,4}\s+([^\r\n]+)\r?\n([\s\S]*?)(?=^#{1,4}\s|$(?![\s\S]))/gm)];
  const patterns = {
    problem: /\b(problema|objetivo|contexto|problem|objective)\b/,
    data: /\b(dados|dataset|data|fonte|fontes)\b/,
    method: /\b(metodo|metodologia|abordagem|method|approach|pipeline)\b/,
    validation: /\b(validacao|testes|tests|validation|qualidade)\b/,
    result: /\b(resultado|resultados|entrega|entregas|results|deliverables)\b/,
    run: /\b(executar|instalacao|installation|getting started|how to run|setup)\b/
  };
  const evidence = {};
  for (const [key, pattern] of Object.entries(patterns)) {
    const section = sections.find(([, heading, body]) => pattern.test(normalize(heading)) && body.trim().length >= 25);
    if (!section) continue;
    const paragraph = section[2].trim().split(/\r?\n\s*\r?\n/)[0]
      .replace(/!?(?:\[([^\]]*)\])\([^)]*\)/g, "$1")
      .replace(/<[^>]*>|[`*_]/g, "").replace(/\s+/g, " ").trim();
    if (paragraph.length >= 25) evidence[key] = paragraph;
  }
  const signals = Object.keys(evidence);
  const complete = signals.length === 6;
  const safeExcerpt = text => text.length <= 220 && !/https?:|[<>]|@|[{}]|\b(?:token|password|senha|segredo|resia|residencia|unb)\b/i.test(normalize(text) + " " + text);
  const ready = complete && [evidence.problem, evidence.method, evidence.result].every(safeExcerpt);
  return { complete, signals, ...(ready ? { caseStudy: {
    challenge: evidence.problem, approach: evidence.method, deliverables: evidence.result
  } } : {}) };
}

function publicDescription(value) {
  const description = String(value ?? "").trim();
  return /\b(?:resia|unb|residencia)\b/.test(normalize(description)) ? "" : description;
}

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const projects = Array.isArray(catalog.projects) ? catalog.projects : [];
const knownByRepositoryId = new Map(projects.filter(project => project.github?.repositoryId).map(project => [project.github.repositoryId, project]));
const knownByUrl = new Map(projects.map(project => [normalizeUrl(project.url), project]));
const usedIds = new Set(projects.map(project => project.id));
const repositories = await fetchRepositories();
let added = 0;
let refreshed = 0;

for (const repository of repositories) {
  const existing = knownByRepositoryId.get(repository.id) ?? knownByUrl.get(normalizeUrl(repository.html_url));
  const topics = Array.isArray(repository.topics) ? repository.topics : [];
  const techList = [...new Set([repository.language, ...topics].filter(Boolean))];

  if (existing) {
    if (existing.status === "review") {
      let updated = false;
      if (existing.url !== repository.html_url) { existing.url = repository.html_url; updated = true; }
      const nextSummary = publicDescription(repository.description);
      if (nextSummary && (existing.summary === "Descrição de apresentação pendente de revisão." || existing.summary !== nextSummary)) {
        existing.summary = nextSummary;
        updated = true;
      }
      if (techList.length > (existing.technologies?.length ?? 0)) {
        existing.technologies = techList;
        updated = true;
      }
      if (existing.github?.readmeVersion !== 2 || existing.github?.pushedAt !== repository.pushed_at || existing.github?.defaultBranch !== repository.default_branch) {
        const readmeEvidence = await fetchReadmeEvidence(repository);
        existing.github = {
          ...(existing.github ?? {}),
          repositoryId: repository.id,
          defaultBranch: repository.default_branch,
          createdAt: repository.created_at,
          updatedAt: repository.updated_at,
          pushedAt: repository.pushed_at,
          readmeVersion: 2,
          readmeEvidence
        };
        updated = true;
      }
      if (updated) refreshed += 1;
    }
    continue;
  }
  const baseId = slugify(repository.name) || `github-${repository.id}`;
  let id = baseId;
  if (usedIds.has(id)) id = `${baseId}-${repository.id}`;
  usedIds.add(id);

  const readmeEvidence = await fetchReadmeEvidence(repository);
  const newProject = {
    id,
    title: repository.name,
    category: "review",
    categoryLabel: "Revisar",
    technologies: techList,
    url: repository.html_url,
    summary: publicDescription(repository.description) || "Descrição de apresentação pendente de revisão.",
    linkLabel: "Ver repositório",
    image: null,
    imageAlt: null,
    status: "review",
    displayOrder: null,
    github: {
      repositoryId: repository.id,
      defaultBranch: repository.default_branch,
      createdAt: repository.created_at,
      updatedAt: repository.updated_at,
      pushedAt: repository.pushed_at,
      readmeVersion: 2,
      readmeEvidence
    },
    automation: {
      discoveredBy: "github-sync-v2",
      discoveredAt: new Date().toISOString()
    }
  };
  projects.push(newProject);
  knownByUrl.set(normalizeUrl(repository.html_url), newProject);
  added += 1;
}

catalog.schemaVersion ??= 2;
catalog.projects = projects;

if (!dryRun && (added || refreshed)) {
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
}

console.log(
  dryRun
    ? `Simulação: ${added} repositório(s) novo(s) e ${refreshed} repositório(s) atualizado(s).`
    : `Catálogo atualizado: ${added} repositório(s) novo(s) em revisão, ${refreshed} atualizado(s).`
);
