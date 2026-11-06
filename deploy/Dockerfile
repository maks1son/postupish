FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node server ./server
COPY --chown=node:node src/components/product/tracking-providers.ts ./src/components/product/tracking-providers.ts
COPY --chown=node:node package.json ./package.json
RUN mkdir /data && chown node:node /data
USER node
ENV PORT=8080 POSTUPISH_DATA_DIR=/data
EXPOSE 8080
CMD ["node", "--experimental-strip-types", "server/web-server.ts"]
