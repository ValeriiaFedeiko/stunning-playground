FROM mcr.microsoft.com/playwright:v1.57.0-noble
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY playground ./playground
COPY .agents/skills/sdet-playwright ./.agents/skills/sdet-playwright
RUN mkdir -p /app/playground/artifacts && chown -R pwuser:pwuser /app
USER pwuser
ENV HOST=0.0.0.0 PORT=4173
EXPOSE 4173
CMD ["node", "playground/server.mjs"]
