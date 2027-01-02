# The games and their small server: plain files, login with Jellyfin, and saved progress.
# No packages to install and no build step.
FROM node:24-alpine

WORKDIR /app
COPY server.mjs index.html title.js account.js picker.html idle.html ./
COPY idle/ ./idle/
COPY sprites/ ./sprites/
COPY fonts/ ./fonts/
COPY plaza/ ./plaza/

# Progress lives in /data. Login stays off until that is a real folder on the host (NEED_MOUNT).
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production PORT=80 DATA_DIR=/data NEED_MOUNT=1
USER node
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1/api/health || exit 1

CMD ["node", "server.mjs"]
