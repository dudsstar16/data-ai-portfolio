#!/usr/bin/env bash
set -euo pipefail

branch=codex/curadoria-automatica
repo="${GITHUB_REPOSITORY:?}"
batch="$RUNNER_TEMP/portfolio-proposal.json"
body="$RUNNER_TEMP/portfolio-review.md"
title='Curadoria do portfólio para revisão'
owner="${repo%%/*}"

node scripts/curate-content.mjs --dry-run --proposal="$batch"
signature=$(jq -r .signature "$batch")
[[ -n "$signature" ]] || exit 0

marker="<!-- portfolio-curation:$signature -->"
base=$(git rev-parse HEAD)
{
  printf '%s\n' "$marker" "<!-- portfolio-base:$base -->" "<!-- portfolio-curation-automation -->" "@$owner, há uma proposta para a próxima atualização do site e do currículo." ""
  jq -r '.descriptions[]' "$batch"
  printf '\n%s\n' 'Confira as evidências e o texto dos cases antes de aprovar. A proposta não altera os destaques até o merge.'
} > "$body"

prs=$(gh pr list --repo "$repo" --head "$branch" --state all --limit 50 --json number,state,body,author,headRefOid)
open_pr=$(jq -r '.[] | select(.state == "OPEN") | .number' <<< "$prs")
if [[ -n "$open_pr" ]] && ! jq -e --argjson number "$open_pr" '.[] | select(.number == $number and .author.login == "app/github-actions")' <<< "$prs" >/dev/null; then
  # GitHub may return the bot login in either form.
  jq -e --argjson number "$open_pr" '.[] | select(.number == $number and (.author.login == "github-actions[bot]" or .author.login == "github-actions"))' <<< "$prs" >/dev/null
fi
if jq -e --arg marker "$marker" --arg base "<!-- portfolio-base:$base -->" '
  any(.[]; (.body | contains($marker)) and (.state == "CLOSED" or (.state == "OPEN" and (.body | contains($base)))))
' <<< "$prs" >/dev/null; then
  exit 0
fi

issues=$(gh issue list --repo "$repo" --state all --search 'Curadoria do portfólio para revisão in:title' --limit 50 --json number,state,title,body,author)
if jq -e --arg marker "$marker" --arg title "$title" '
  any(.[]; .title == $title and (.body | contains($marker)))
' <<< "$issues" >/dev/null; then
  exit 0
fi

remote=$(git ls-remote --heads origin "refs/heads/$branch" | cut -f1)
if [[ -n "$open_pr" && "$remote" != "$(jq -r --argjson number "$open_pr" '.[] | select(.number == $number) | .headRefOid' <<< "$prs")" ]]; then
  echo "O PR mudou durante a execução. A próxima rodada vai reavaliar seus dados."
  exit 1
fi
if [[ -n "$remote" ]]; then
  git fetch origin "$branch"
  [[ "$(git show -s --format=%ae FETCH_HEAD)" == '41898282+github-actions[bot]@users.noreply.github.com' ]] || {
    echo "A branch de proposta contém alterações manuais. Preservei a revisão."
    exit 1
  }
fi
git switch -c "$branch"
node scripts/curate-content.mjs --apply-proposal
npm run career:review
npm run resume:sync
if ! git diff --quiet -- curriculo/03-layout/curriculo-analista-de-dados.html; then
  npm run resume:render
fi
npm run memory:sync
npm run check
node scripts/build.mjs --pages
git add data/projects.json data/certificates.json curriculo/04-revisao/painel-profissional.md \
  curriculo/02-fonte/curriculo-analista-de-dados.md curriculo/03-layout/curriculo-analista-de-dados.html \
  public/documents/curriculo-eduarda-reis.pdf memoria/contexto-rapido.md
git diff --cached --quiet && exit 0
git commit -m 'chore(content): propose portfolio selection update'
git push --force-with-lease="refs/heads/$branch:$remote" origin "HEAD:refs/heads/$branch"

if [[ -n "$open_pr" ]]; then
  gh api --method PATCH "repos/$repo/pulls/$open_pr" -F "body=@$body" --jq .html_url
  if ! jq -e --argjson number "$open_pr" --arg marker "$marker" '.[] | select(.number == $number and (.body | contains($marker)))' <<< "$prs" >/dev/null; then
    gh pr comment "$open_pr" --repo "$repo" --body "@$owner, há novos candidatos na proposta de curadoria. Confira as alterações para revisar."
  fi
  exit 0
fi

if gh pr create --repo "$repo" --base master --head "$branch" --title "$title" --body-file "$body" 2>"$RUNNER_TEMP/portfolio-pr-error"; then
  exit 0
fi
if ! grep -Eiq 'not permitted to create|resource not accessible|403|not authorized' "$RUNNER_TEMP/portfolio-pr-error"; then
  cat "$RUNNER_TEMP/portfolio-pr-error" >&2
  exit 1
fi

printf '\n[Veja os arquivos da proposta](https://github.com/%s/compare/master...%s). O GitHub bloqueou a abertura de PR pela automação.\n' "$repo" "$branch" >> "$body"
open_issue=$(jq -r --arg title "$title" '.[] | select(.title == $title and .state == "OPEN" and (.body | contains("<!-- portfolio-curation-automation -->")) and (.author.login == "app/github-actions" or .author.login == "github-actions[bot]")) | .number' <<< "$issues" | head -1)
if [[ -n "$open_issue" ]]; then
  gh api --method PATCH "repos/$repo/issues/$open_issue" -F "body=@$body" --jq .html_url
  gh issue comment "$open_issue" --repo "$repo" --body "@$owner, atualizei a proposta de curadoria para sua revisão."
else
  gh issue create --repo "$repo" --title "$title" --body-file "$body" --assignee "$owner"
fi
