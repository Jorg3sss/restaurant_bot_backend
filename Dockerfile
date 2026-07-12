FROM node:20-slim

RUN apt-get update -y && apt-get install -y openssl


WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate


# Exponemos ambos puertos (Cocina y Webhooks)
EXPOSE 3001 3002

# Ejecutaremos un script que levante ambos servidores
CMD ["sh", "-c", "npm run start:kitchen & npm run start:n8n"]
