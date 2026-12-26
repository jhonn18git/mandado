set -e
git init -q kit
git -C kit fetch -q --depth 1 https://github.com/cognizant-ai-labs/agentic-web 3655714f0182f834c561b78ba012a9c604b569c1
git -C kit checkout -q FETCH_HEAD
npm i --no-save --silent @fontsource-variable/bricolage-grotesque@6.0.0 @fontsource-variable/instrument-sans@6.0.0 @sentry/browser@11.29.0 esbuild
F=node_modules/@fontsource-variable
mkdir -p src/fonts
cp $F/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2 src/fonts/bricolage.woff2
cp $F/instrument-sans/files/instrument-sans-latin-wght-normal.woff2 src/fonts/instrument.woff2
cp $F/bricolage-grotesque/LICENSE src/fonts/Bricolage-OFL.txt
cp $F/instrument-sans/LICENSE src/fonts/Instrument-OFL.txt
AGENTIFY_SKILL=kit/skills/agentify-website node build.mjs origins.json
