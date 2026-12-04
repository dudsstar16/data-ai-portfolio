import { readFile, writeFile } from "node:fs/promises";
import { fingerprint, isRecognizedIssuer, normalize, scoreItem } from "./lib/content-curation.mjs";

const [profile, projects, certificates] = await Promise.all(
  ["career-profile", "projects", "certificates"].map(name => readFile(`data/${name}.json`, "utf8").then(JSON.parse))
);
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const apply = args.includes("--apply-proposal");
const proposalFile = args.find(arg => arg.startsWith("--proposal="))?.slice("--proposal=".length);
const assess = item => scoreItem(item, profile.competencyPillars);
const blocked = item => /\b(?:resia|unb|residencia)\b/.test(normalize([item.title, item.summary, item.issuer, item.sourceFile].join(" ")));
const byId = (a, b) => a.id.localeCompare(b.id);
const projectScore = item => assess(item).score;
const isCredential = item => /^(?:microsoft certified|google cloud certified|aws certified|certificacao profissional)\b/.test(normalize(item.title));
const certificateRank = (a, b) => Number(isCredential(b)) - Number(isCredential(a)) ||
  projectScore(b) - projectScore(a) || (b.durationHours ?? 0) - (a.durationHours ?? 0);

for (const item of projects.projects.filter(item => item.status === "review")) {
  const assessment = assess(item);
  const reasons = [
    !item.github?.readmeEvidence?.complete && "README precisa demonstrar problema, dados, método, validação, resultado e execução",
    !item.github?.readmeEvidence?.caseStudy && "o README precisa de resumos de problema, abordagem e entrega prontos para revisão",
    (assessment.score < 8 || assessment.pillars.length < 2) && "aderência insuficiente às competências do portfólio",
    blocked(item) && "a descrição menciona uma afiliação retirada do portfólio"
  ].filter(Boolean);
  record(item, reasons);
}

for (const item of certificates.certificates.filter(item => item.status === "review")) {
  const evidence = item.automation?.evidence;
  const reasons = [
    !(item.title && item.issuer && item.date && evidence?.titleInText && evidence?.dateInText &&
      evidence?.issuerInText && evidence?.holderInText) && "confirme título, emissor, data e titular no PDF",
    !isRecognizedIssuer(item.issuer) && "emissor precisa de verificação",
    projectScore(item) < 5 && "aderência insuficiente às competências do portfólio",
    !isCredential(item) && !(item.durationHours >= 4) && "carga horária abaixo de 4 h ou sem comprovação",
    blocked(item) && "o certificado menciona uma afiliação retirada do portfólio",
    certificates.certificates.some(other => other.id !== item.id && other.status === "published" &&
      normalize(other.title) === normalize(item.title) && normalize(other.issuer) === normalize(item.issuer)) && "formação equivalente já catalogada"
  ].filter(Boolean);
  record(item, reasons);
}

function record(item, reasons) {
  if (item.curation?.reviewer === "human") return;
  const decision = reasons.length ? "review-evidence" : "eligible-for-proposal";
  if (item.curation?.decision === decision && JSON.stringify(item.curation.reasons) === JSON.stringify(reasons)) return;
  item.curation = { decision, confidence: reasons.length ? "medium" : "high", reasons, reviewer: "rules-v1", reviewedAt: new Date().toISOString() };
}

const candidate = item => item.status === "review" && item.curation?.decision === "eligible-for-proposal";
const sharesPillar = (left, right) => {
  const projectPillars = {
    "business-intelligence": "bi",
    automation: "python-automation",
    "data-engineering": "data-quality-etl",
    "data-and-ai": "applied-ai"
  };
  const strongest = projectPillars[right.category] ?? assess(right).pillars[0];
  return strongest && assess(left).pillars.includes(strongest);
};
const featured = projects.projects.filter(item => item.status === "published" && item.presentation?.featured);
const visible = certificates.certificates.filter(item => item.status === "published" && item.curation?.siteVisible === true);
const proposals = [];

function propose(kind, entrants, incumbents, improves) {
  for (const incoming of entrants) {
    const outgoing = incumbents.find(item => sharesPillar(incoming, item) && improves(incoming, item));
    if (!outgoing) continue;
    proposals.push({ kind, incoming: incoming.id, outgoing: outgoing.id });
    break;
  }
}

propose("project",
  projects.projects.filter(candidate).sort((a, b) => projectScore(b) - projectScore(a) || byId(a, b)),
  [...featured].sort((a, b) => b.presentation.featuredOrder - a.presentation.featuredOrder),
  (a, b) => projectScore(a) >= projectScore(b) + 3);
propose("certificate",
  certificates.certificates.filter(candidate).sort((a, b) => certificateRank(a, b) || byId(a, b)),
  [...visible].sort((a, b) => b.displayOrder - a.displayOrder),
  (a, b) => certificateRank(a, b) < 0);

function find(kind, id) {
  return (kind === "project" ? projects.projects : certificates.certificates).find(item => item.id === id);
}

const archive = projects.projects.filter(item => item.status === "published" && !item.presentation?.featured)
  .sort((a, b) => b.displayOrder - a.displayOrder);
const full = featured.length + archive.length >= profile.selectionPolicy.portfolioProjectLimit;
const descriptions = proposals.map(({ kind, incoming, outgoing }) => {
  const next = find(kind, incoming);
  const previous = find(kind, outgoing);
  const detail = kind === "project"
    ? `Evidências no README (6/6), aderência ${projectScore(next)} contra ${projectScore(previous)}. ${next.url}`
    : `${next.issuer}, ${next.durationHours == null ? "credencial profissional" : `${next.durationHours} h`}, ${next.date}. PDF conferido pelo extrator.`;
  return `- **${next.title}** no lugar de **${previous.title}**. ${detail}`;
});

if (proposals.some(item => item.kind === "project") && full && archive.length) {
  descriptions.push(`- O case substituído vai para Mais projetos. **${archive[0].title}** volta ao catálogo de revisão para respeitar o limite de projetos públicos.`);
}

const signature = proposals.length ? fingerprint(JSON.stringify(proposals)) : "";
if (proposalFile) await writeFile(proposalFile, JSON.stringify({ signature, descriptions, proposals }, null, 2));

if (apply) {
  for (const { kind, incoming, outgoing } of proposals) {
    const next = find(kind, incoming);
    const previous = find(kind, outgoing);
    next.status = "published";
    if (kind === "project") {
      const caseStudy = next.github.readmeEvidence.caseStudy;
      next.presentation = { ...previous.presentation, caseStudy, resumeSummary: caseStudy.deliverables };
      next.displayOrder = previous.displayOrder;
      next.category = previous.category;
      next.categoryLabel = previous.categoryLabel;
      next.summary = caseStudy.deliverables;
      delete previous.presentation;
      previous.displayOrder = full && archive.length ? archive[0].displayOrder :
        Math.max(...projects.projects.map(item => item.displayOrder ?? 0)) + 1;
      if (full && archive.length) {
        archive[0].status = "review";
        archive[0].displayOrder = null;
        archive[0].curation = { decision: "archive-slot-replaced", confidence: "high", reasons: ["substituição no lote de curadoria"], reviewer: "human" };
      }
    } else {
      next.displayOrder = previous.displayOrder;
      next.curation.siteVisible = true;
      if (previous.curation.resumeOrder != null) next.curation.resumeOrder = previous.curation.resumeOrder;
      previous.curation.siteVisible = false;
      delete previous.curation.resumeOrder;
      previous.displayOrder = null;
    }
    next.curation.decision = "curated-selection";
    next.curation.reasons = [`substituição proposta para ${outgoing}`];
  }
}

if (!dryRun) {
  for (const [path, data] of [["data/projects.json", projects], ["data/certificates.json", certificates]]) {
    const content = `${JSON.stringify(data, null, 2)}\n`;
    if ((await readFile(path, "utf8")).replace(/\r\n/g, "\n") !== content) await writeFile(path, content);
  }
}
console.log(proposals.length ? descriptions.join("\n") : "Nenhuma substituição recomendada.");
