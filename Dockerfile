# Plaza Picker — static build served by nginx (Alpine)
# Plain files only (no backend, no build step): a title screen and two game modes.
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html title.js picker.html idle.html /usr/share/nginx/html/
COPY idle/ /usr/share/nginx/html/idle/
COPY sprites/ /usr/share/nginx/html/sprites/
COPY fonts/ /usr/share/nginx/html/fonts/
COPY plaza/ /usr/share/nginx/html/plaza/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
