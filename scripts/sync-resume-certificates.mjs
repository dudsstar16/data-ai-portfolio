import { readFile, writeFile } from "node:fs/promises";

const checkOnly = process.argv.includes("--check");
const [catalog, projectCatalog, profile] = await Promise.all(
  ["certificates", "projects", "career-profile"].map(name => readFile(`data/${name}.json`, "utf8").then(JSON.parse))
);
const certificates = catalog.certificates.filter(item => item.curation?.resumeOrder != null)
  .sort((a, b) => a.curation.resumeOrder - b.curation.resumeOrder);
const projects = projectCatalog.projects.filter(item => item.presentation?.featured)
  .sort((a, b) => a.presentation.featuredOrder - b.presentation.featuredOrder);

if (!certificates.length || certificates.length > profile.selectionPolicy.resumeCertificateLimit ||
    certificates.some((item, index) => item.status !== "published" || !item.curation.siteVisible || item.curation.resumeOrder !== index + 1)) {
  throw new Error("Seleção de certificados do currículo inválida.");
}

const htmlEscape = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const markdownEscape = value => String(value).replace(/[\\<>&`*_[\]#]/g, "\\$&").replace(/[\r\n]+/g, " ");
const certificateLine = item => `${item.title} · ${item.issuer}`;
const link = project => {
  const url = new URL(project.url);
  if (url.protocol !== "https:") throw new Error(`Link inválido para ${project.id}`);
  return url.href.replaceAll("(", "%28").replaceAll(")", "%29");
};

const markdownProjects = projects.map(item => [
  `### ${markdownEscape(item.title)}`,
  `**${markdownEscape(item.technologies.slice(0, 4).join(", "))}** · [${markdownEscape(item.linkLabel)}](${link(item)})`,
  "",
  markdownEscape(item.presentation.resumeSummary)
].join("\n")).join("\n\n");

const htmlProjects = projects.map(item => [
  '          <article class="project">',
  `            <h3 class="project-name">${htmlEscape(item.title)}</h3>`,
  `            <span class="project-kicker">${htmlEscape(item.technologies.slice(0, 4).join(" · "))}</span>`,
  `            <p class="project-copy">${htmlEscape(item.presentation.resumeSummary)} <a class="project-link" href="${htmlEscape(link(item))}">${htmlEscape(item.linkLabel)}</a></p>`,
  "          </article>"
].join("\n")).join("\n\n");

function replaceMarkedSection(source, section, replacement, filePath) {
  const pattern = new RegExp(`(<!-- ${section}:start -->)[\\s\\S]*?(<!-- ${section}:end -->)`, "g");
  if ([...source.matchAll(pattern)].length !== 1) throw new Error(`Marcadores inválidos em ${filePath}`);
  return source.replace(pattern, (_, start, end) => `${start}\n${replacement}\n${end}`);
}

const targets = [
  ["curriculo/02-fonte/curriculo-analista-de-dados.md", markdownProjects, certificates.map(item => `- ${markdownEscape(certificateLine(item))}`).join("\n")],
  ["curriculo/03-layout/curriculo-analista-de-dados.html", htmlProjects, `<ul class="certification-list">${certificates.map(item => `<li>${htmlEscape(certificateLine(item))}</li>`).join("")}</ul>`]
];

for (const [file, projectsSection, certificatesSection] of targets) {
  const original = await readFile(file, "utf8");
  const normalized = original.replace(/\r\n/g, "\n");
  let next = replaceMarkedSection(normalized, "projects", projectsSection, file);
  next = replaceMarkedSection(next, "certificates", certificatesSection, file);
  if (checkOnly && next !== normalized) throw new Error(`Seleção fora de sincronia em ${file}. Rode npm run resume:sync.`);
  if (!checkOnly && next !== normalized) await writeFile(file, next);
}
console.log(`Currículo consistente com ${projects.length} projetos e ${certificates.length} certificados.`);
