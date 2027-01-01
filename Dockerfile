# Plaza Picker — static build served by nginx (Alpine)
# The app is a single self-contained index.html (no backend, no build step).
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/index.html
COPY stage.html /usr/share/nginx/html/stage.html
COPY sprites/ /usr/share/nginx/html/sprites/
COPY fonts/ /usr/share/nginx/html/fonts/
COPY plaza.png /usr/share/nginx/html/plaza.png

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
