#!/usr/bin/env sh
# Build cho Hostinger Node.js web app (Framework: Other, Root directory: gốc repo).
# Kết quả: hostinger-app/server.js là Entry file.
set -e
npm run build -w @hocnhac/web
rm -rf hostinger-app
cp -R apps/web/.next/standalone hostinger-app
mkdir -p hostinger-app/apps/web/.next
cp -R apps/web/.next/static hostinger-app/apps/web/.next/static
if [ -d apps/web/public ]; then cp -R apps/web/public hostinger-app/apps/web/public; fi
# Entry file ở gốc thư mục build, gọi server của Next.
cat > hostinger-app/server.js <<'JS'
process.chdir(__dirname + "/apps/web");
require("./apps/web/server.js");
JS
echo "Xong: hostinger-app/server.js"
