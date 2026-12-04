import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";

const [page, resume, hosting, projectsJson, certificatesJson, careerJson] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("public/documents/curriculo-eduarda-reis.pdf"),
  readFile(".openai/hosting.json", "utf8"),
  readFile("data/projects.json", "utf8"),
  readFile("data/certificates.json", "utf8"),
  readFile("data/career-profile.json", "utf8"),
]);

const projects = JSON.parse(projectsJson).projects ?? [];
const { selectionPolicy } = JSON.parse(careerJson);
const publicProjects = projects.filter(project => project.status === "published")
  .sort((a, b) => a.displayOrder - b.displayOrder).slice(0, selectionPolicy.portfolioProjectLimit);
const publicProjectsJson = JSON.stringify({ projects: publicProjects
  .map(({ id, title, category, categoryLabel, technologies, url, summary, linkLabel, image, imageAlt, status, displayOrder, presentation }) =>
    ({ id, title, category, categoryLabel, technologies, url, summary, linkLabel, image, imageAlt, status, displayOrder, presentation }))
});
const publicCertificatesJson = JSON.stringify({ certificates: (JSON.parse(certificatesJson).certificates ?? [])
  .filter(certificate => certificate.status === "published" && certificate.curation?.siteVisible === true)
  .sort((a, b) => a.displayOrder - b.displayOrder)
  .slice(0, selectionPolicy.siteCertificateLimit)
  .map(({ id, title, issuer, date, displayDate, durationHours, status, displayOrder }) =>
    ({ id, title, issuer, date, displayDate, durationHours, status, displayOrder }))
});
const resumeRevision = createHash("sha256").update(resume).digest("hex").slice(0, 12);
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const caseFallback = publicProjects.filter(project => project.presentation?.featured)
  .sort((a, b) => a.presentation.featuredOrder - b.presentation.featuredOrder).map(project =>
    `<article class="project" id="project-${escape(project.id)}"><p class="project-label">${escape(project.categoryLabel)}</p><h3>${escape(project.title)}</h3><p>${escape(project.summary)}</p><a class="project-link" href="${escape(project.url)}">${escape(project.linkLabel)}</a></article>`
  ).join("\n          ");
const archiveFallback = publicProjects.filter(project => !project.presentation?.featured).map(project =>
  `<li><a href="${escape(project.url)}">${escape(project.title)}</a></li>`
).join("\n              ");
const certFallback = JSON.parse(publicCertificatesJson).certificates.map(item =>
  `<article class="cert-item"><strong>${escape(item.title)}</strong><span>${escape(item.issuer)} · <time datetime="${escape(item.date)}">${escape(item.displayDate)}</time>${item.durationHours ? ` · ${item.durationHours} h` : ""}</span></article>`
).join("\n");
let renderedPage = page
  .replace(/<!-- featured-fallback:start -->[\s\S]*?<!-- featured-fallback:end -->/, () => caseFallback)
  .replace(/<!-- archive-fallback:start -->[\s\S]*?<!-- archive-fallback:end -->/, () => archiveFallback)
  .replace(/<!-- cert-fallback:start -->[\s\S]*?<!-- cert-fallback:end -->/, () => certFallback)
  .replaceAll(
  "./public/documents/curriculo-eduarda-reis.pdf",
  `./public/documents/curriculo-eduarda-reis.pdf?v=${resumeRevision}`,
);
const projectImageEntries = await Promise.all(
  publicProjects
    .filter(project => project.image)
    .map(async project => {
      const assetPath = project.image.replace(/^\.?\//, "");
      const extension = assetPath.split(".").pop()?.toLowerCase();
      const contentType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
      return [
        `/${assetPath}`,
        {
          base64: Buffer.from(await readFile(assetPath)).toString("base64"),
          contentType
        }
      ];
    })
);
const assetTypes = { css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", woff2: "font/woff2" };
const interfaceAssets = [];
for (const folder of ["styles", "scripts", "fonts"]) {
  const directory = `public/${folder}`;
  const files = await readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === "ENOENT" && folder === "fonts") return [];
    throw error;
  });
  for (const file of files) {
    const contentType = assetTypes[file.name.split(".").pop()];
    if (!file.isFile() || !contentType) continue;
    const path = `${directory}/${file.name}`;
    const contents = await readFile(path);
    const revision = createHash("sha256").update(contents).digest("hex").slice(0, 12);
    renderedPage = renderedPage.replaceAll(`"./${path}"`, `"./${path}?v=${revision}"`);
    interfaceAssets.push([`/${path}`, {
      base64: contents.toString("base64"),
      contentType
    }]);
  }
}

if (process.argv.includes("--pages")) {
  // Use a fresh directory so previous builds cannot leave files in the artifact.
  await mkdir("dist", { recursive: true });
  const output = await mkdtemp(join("dist", "pages-"));
  const files = [
    ["/index.html", renderedPage],
    ["/data/projects.json", publicProjectsJson],
    ["/data/certificates.json", publicCertificatesJson],
    ["/public/documents/curriculo-eduarda-reis.pdf", resume],
    ...[...projectImageEntries, ...interfaceAssets].map(([path, asset]) => [path, Buffer.from(asset.base64, "base64")]),
  ];
  await Promise.all(files.map(async ([path, contents]) => {
    const dest = join(output, path.slice(1));
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, contents);
  }));
  console.log(output);
  process.exit(0);
}

await Promise.all([
  mkdir("dist/server", { recursive: true }),
  mkdir("dist/.openai", { recursive: true }),
]);

const worker = `const page = ${JSON.stringify(renderedPage)};
const resumeBase64 = ${JSON.stringify(Buffer.from(resume).toString("base64"))};
const projectsJson = ${JSON.stringify(publicProjectsJson)};
const certificatesJson = ${JSON.stringify(publicCertificatesJson)};
const projectImages = ${JSON.stringify(Object.fromEntries(projectImageEntries))};
const interfaceAssets = ${JSON.stringify(Object.fromEntries(interfaceAssets))};

function bytesFromBase64(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

export default {
  fetch(request) {
    const url = new URL(request.url);
    const asset = Object.hasOwn(interfaceAssets, url.pathname) && interfaceAssets[url.pathname];
    if (asset) {
      return new Response(bytesFromBase64(asset.base64), {
        headers: { "content-type": asset.contentType, "cache-control": "no-cache" }
      });
    }
    if (url.pathname === "/data/projects.json") {
      return new Response(projectsJson, {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      });
    }
    if (url.pathname === "/data/certificates.json") {
      return new Response(certificatesJson, {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      });
    }
    if (url.pathname === "/curriculo-eduarda-reis.pdf" || url.pathname === "/documents/curriculo-eduarda-reis.pdf" || url.pathname === "/public/documents/curriculo-eduarda-reis.pdf") {
      return new Response(bytesFromBase64(resumeBase64), {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": "inline; filename=curriculo-eduarda-reis.pdf",
          "cache-control": "no-cache, max-age=0, must-revalidate",
        },
      });
    }
    if (url.pathname === "/eduarda-reis-noite-lunar.jpg" || url.pathname === "/images/eduarda-reis-noite-lunar.jpg" || url.pathname === "/public/images/eduarda-reis-noite-lunar.jpg") {
      return new Response("Página não encontrada", { status: 404 });
    }
    const projectImage = Object.hasOwn(projectImages, url.pathname) && projectImages[url.pathname];
    if (projectImage) {
      return new Response(bytesFromBase64(projectImage.base64), {
        headers: {
          "content-type": projectImage.contentType,
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }
    if (["/public/styles/", "/public/scripts/", "/public/fonts/"].some(prefix => url.pathname.startsWith(prefix))) {
      return new Response("Página não encontrada", { status: 404 });
    }
    return new Response(page, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache, max-age=0, must-revalidate",
      },
    });
  },
};
`;

await Promise.all([
  writeFile("dist/server/index.js", worker),
  writeFile("dist/.openai/hosting.json", hosting),
]);
