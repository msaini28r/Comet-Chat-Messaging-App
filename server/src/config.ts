import "dotenv/config";

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET || "dev-only-change-in-production",
  databaseUrl: process.env.DATABASE_URL || "file:./prisma/dev.db",
  cometchat: {
    appId: process.env.COMETCHAT_APP_ID || "",
    region: (process.env.COMETCHAT_REGION || "us").toLowerCase(),
    restApiKey: process.env.COMETCHAT_REST_API_KEY || "",
  },
};

export function assertCometChatConfigured() {
  const { appId, restApiKey } = config.cometchat;
  if (!appId || !restApiKey) {
    throw new Error(
      "CometChat is not configured. Set COMETCHAT_APP_ID and COMETCHAT_REST_API_KEY in server/.env"
    );
  }
}

export function isCometChatConfigured(): boolean {
  return Boolean(config.cometchat.appId && config.cometchat.restApiKey);
}
