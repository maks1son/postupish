FROM node:24-alpine
RUN apk add --no-cache su-exec
WORKDIR /app
COPY --chown=node:node server ./server
COPY --chown=node:node src/components/product/tracking-providers.ts ./src/components/product/tracking-providers.ts
COPY --chown=node:node package.json ./package.json
COPY --chmod=0555 deploy/entrypoint.sh /usr/local/bin/postupish-entrypoint
RUN mkdir -p /data/postupish && chown -R node:node /data
USER node
ENV PORT=8080 POSTUPISH_DATA_DIR=/data/postupish
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/postupish-entrypoint"]
CMD ["node", "--experimental-strip-types", "server/web-server.ts"]
