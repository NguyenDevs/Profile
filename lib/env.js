export function readTikTokCredentials() {
  const clientKey = process.env.TIKTOK_CLIENT_KEY
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  const redirectUri = process.env.TIKTOK_REDIRECT_URI
  return {
    clientKey,
    clientSecret,
    redirectUri,
    isConfigured: Boolean(clientKey && clientSecret && redirectUri),
  }
}
