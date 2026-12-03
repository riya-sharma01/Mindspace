// Friendly names for links from sites that don't share a preview or title.
export function friendlyUrl(u: URL): string {
  const h = u.hostname.replace(/^(www\.|m\.)/, ""), p = u.pathname;
  if (h.endsWith("instagram.com")) return /\/reels?\//.test(p) ? "Instagram reel" : /\/p\//.test(p) ? "Instagram post" : /\/stories\//.test(p) ? "Instagram story" : "Instagram link";
  if (h === "open.spotify.com") return /\/track\//.test(p) ? "Spotify track" : /\/playlist\//.test(p) ? "Spotify playlist" : /\/album\//.test(p) ? "Spotify album" : /\/(episode|show)\//.test(p) ? "Spotify podcast" : "Spotify link";
  if (h === "vimeo.com") return "Vimeo video";
  if (h === "soundcloud.com") return "SoundCloud track";
  if (h.endsWith("tiktok.com")) return "TikTok video";
  if (h === "youtu.be" || h.endsWith("youtube.com")) return "YouTube video";
  if (h === "x.com" || h.endsWith("twitter.com")) return "Post on X";
  if (h.endsWith("facebook.com") || h === "fb.watch") return "Facebook link";
  if (h.endsWith("reddit.com")) return "Reddit post";
  return h;
}
export function friendlyLabel(s: string | null): string {
  if (!s) return "";
  try { return friendlyUrl(new URL(s)); } catch { return ""; }
}
