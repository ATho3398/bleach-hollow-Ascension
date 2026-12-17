// docs/tutorial-lines.md 를 src/data/tutorial/lines.json 에서 다시 만든다 (C.913). 사용 = npm run tutorial:doc
const fs = require('fs');
const { lines } = JSON.parse(fs.readFileSync('src/data/tutorial/lines.json', 'utf8'));
const cell = (s) => s.replace(/\|/g, '\\|').replace(/\n/g, '<br>');
const out = `# 튜토리얼 대사 (네루) — 고치는 법

게임 안 튜토리얼·첫 안내 카드에서 네루가 하는 말은 전부 **\`src/data/tutorial/lines.json\`** 한 파일에 있습니다. 순서 = 게임에서 나오는 순서.

## 고치는 법 (5단계)

1. 파일 열기: https://github.com/atho3398/bleach-hollow-Ascension/blob/main/src/data/tutorial/lines.json
2. 오른쪽 위 **연필 아이콘**(Edit this file)을 누릅니다.
3. 고칠 줄의 **\`"text": "…"\`** 따옴표 안 글자만 고칩니다. (\`id\`·\`when\` 은 그대로, \`{중괄호}\` 는 종족마다 바뀌는 이름이라 지우지 않기, \`\\n\` = 줄바꿈, 문장 안에 큰따옴표 \`"\` 는 쓰지 않기)
4. 오른쪽 위 **Commit changes** → 한 번 더 **Commit changes**.
5. 몇 분 뒤(GitHub Actions 배포가 끝나면) 게임에 반영됩니다. 글자를 비우거나 따옴표를 깨뜨리면 검사가 막아서 배포되지 않고 이전 게임이 그대로 남습니다 — 그때는 Actions 탭의 빨간 표시를 알려 주세요.

- 종족(호로/사신)마다 다른 이름은 \`{nestName}\`(둥지/대원실)처럼 중괄호가 알아서 바꿉니다. 조사 \`(이)에유\`·\`을(를)\`·\`(으)로\` 도 앞 글자에 맞게 자동으로 바뀝니다.
- 이 아래 표는 확인용 사본입니다. 게임은 \`lines.json\` 만 읽습니다(표가 옛 글자여도 게임엔 영향 없음, 개발 세션이 \`npm run tutorial:doc\` 으로 다시 만듭니다).

## 대사 전체 (${lines.length}줄)

| id | 언제 나오나 | 대사 |
|---|---|---|
${lines.map((l) => `| \`${l.id}\` | ${cell(l.when)} | ${cell(l.text)} |`).join('\n')}
`;
fs.writeFileSync('docs/tutorial-lines.md', out);
console.log(`docs/tutorial-lines.md ${lines.length}줄`);
