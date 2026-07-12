FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

# Exponemos ambos puertos (Cocina y Webhooks)
EXPOSE 3001 3002

# Ejecutaremos un script que levante ambos servidores
CMD ["sh", "-c", "npm run start:kitchen & npm run start:n8n"]
