// Builds the images of the profile README into dist/, and writes the project
// list of README.md from projects.json. No dependencies.
//
//   GITHUB_TOKEN=... node scripts/build.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { city } from "./city.mjs";
import { terminal } from "./terminal.mjs";
import { THEMES, USER, escape, root } from "./theme.mjs";

const RAW = `https://raw.githubusercontent.com/${USER}/${USER}/output`;

async function fetchProfile() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is missing");
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "content-type": "application/json", "user-agent": "profile-readme" },
    body: JSON.stringify({
      query: `query($login:String!){user(login:$login){
        repositories(first:100,privacy:PUBLIC,ownerAffiliations:OWNER){nodes{name stargazerCount}}
        contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount}}}}
      }}`,
      variables: { login: USER },
    }),
  });
  const body = await response.json();
  if (!response.ok || body.errors) throw new Error(`GitHub API: ${JSON.stringify(body.errors ?? body)}`);
  return body.data.user;
}

// Images sit one on top of the other without a gap: no spaces between them,
// and align="top" so the text line adds no height.
function slice(file, alt, url) {
  const source = (media, name) => `<source media="${media}" srcset="${RAW}/${file}-${name}.svg">`;
  const picture = `<picture>${source("(max-width: 600px) and (prefers-color-scheme: dark)", "small-dark")}${source("(max-width: 600px)", "small-light")}${source("(prefers-color-scheme: dark)", "wide-dark")}<img src="${RAW}/${file}-wide-light.svg" width="840" align="top" alt="${escape(alt)}"></picture>`;
  return `<a href="${url}">${picture}</a>`;
}

function writeReadme(projects, more) {
  const site = more.url;
  const list = [
    slice("screen", "Projects", site),
    ...[...projects, more].map((p) => slice(`row-${p.chip}`, `${p.name}: ${p.description}`, p.url)),
    slice("end", "", site),
  ].join("");
  const file = new URL("README.md", root);
  const current = readFileSync(file, "utf8");
  const block = /(<!-- projects:start.*?-->)[\s\S]*?(<!-- projects:end -->)/;
  if (!block.test(current)) throw new Error("README.md lost its projects:start / projects:end markers");
  const next = current.replace(block, (_, start, end) => `${start}\n${list}\n${end}`);
  if (next !== current) writeFileSync(file, next);
}

// Projects with a public repository get a row each. The rest share the last one.
const all = JSON.parse(readFileSync(new URL("projects.json", root), "utf8"));
const projects = all.filter((p) => p.repo);
const elsewhere = all.filter((p) => !p.repo);
const more = {
  name: "More on chaska.dev",
  chip: "more",
  url: "https://chaska.dev/#projects",
  description: elsewhere.map((p) => p.name).join(", "),
  more: elsewhere,
};
const profile = await fetchProfile();
const files = terminal(projects, more, profile.repositories.nodes);
for (const theme of Object.keys(THEMES)) files[`city-${theme}`] = city(profile.contributionsCollection.contributionCalendar, theme);

const dist = new URL("dist/", root);
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(`${name}.svg`, dist), svg);
writeReadme(projects, more);
