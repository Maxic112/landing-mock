FROM node:20-alpine

# No external dependencies — the server uses only Node built-ins.
WORKDIR /app
COPY package.json server.js ./
COPY public ./public

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Run as the unprivileged user shipped with the base image.
USER node

CMD ["node", "server.js"]
