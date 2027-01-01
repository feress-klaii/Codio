FROM node:22-bookworm-slim AS js
WORKDIR /opt
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
FROM python:3.12-slim-bookworm
COPY --from=js /usr/local/bin/node /usr/local/bin/node
COPY --from=js /opt/node_modules /opt/node_modules
WORKDIR /opt
COPY worker.py analyze.cjs ./
USER 65534:65534
ENTRYPOINT ["python","-I","-B","/opt/worker.py"]
