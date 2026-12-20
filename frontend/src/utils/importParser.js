/**
 * AzureKilnShare · 导入分享链接的纯逻辑
 *
 * 从旧的 `main.js`（导入页）完整迁移而来，保持所有 BBCode 解析规则、
 * 网盘识别正则与默认名称不变；与 DOM 完全解耦，便于单独测试与复用。
 */

/** 识别失败时的兜底网盘定义 */
const FALLBACK_STORAGE = Object.freeze({
  key: "storage",
  name: "存储链接",
  icon: "cloud_download"
});

/** 客户端 fileId 允许的字符集（12 位随机字符串） */
const FILE_ID_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const FILE_ID_LENGTH = 12;

/**
 * 解析粘贴的 BBCode 链接列表。
 *
 * 每行可包含 `[*]` 前缀、`[b]` 标题以及一个或多个 `[url=...]...[/url]`；
 * 行内的 `访问码 / 提取码 / 密码` 会被提取为该行所有链接的提取码。
 *
 * @param {string} rawText 粘贴的原始文本
 * @param {Map<string, {iconUrl?: string}>} [providerMap] 网盘配置表（key → provider）
 * @returns {Array<{url: string, label: string, name: string, key: string, icon: string, code: string}>}
 */
export function parseImportLinks(rawText, providerMap = new Map()) {
  const map = providerMap instanceof Map ? providerMap : new Map();
  const text = String(rawText || "");
  const links = [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const item = line.replace(/^\[\*\]\s*/i, "");
    const codeMatch = item.match(/(?:访问码|提取码|密码)\s*[:：]\s*([A-Za-z0-9_-]+)/i);
    const headingMatch = item.match(/\[b\]([\s\S]*?)\[\/b\]/i);
    const heading = headingMatch ? cleanBbcodeText(headingMatch[1]) : "";
    const urlPattern = /\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi;
    let match = null;
    const lineUrls = [];

    while ((match = urlPattern.exec(item))) {
      lineUrls.push({
        url: match[1].trim(),
        label: cleanBbcodeText(match[2]) || `链接${lineUrls.length + 1}`
      });
    }

    for (const link of lineUrls) {
      const storage = inferStorage(link.url, heading || link.label, map);
      links.push({
        url: link.url,
        label: normalizeLinkLabel(link.label, storage.name),
        name: storage.name,
        key: storage.key,
        icon: storage.icon,
        code: codeMatch ? codeMatch[1] : ""
      });
    }
  }

  return links;
}

/** 去掉 BBCode 粗体标签、多余空白与结尾的冒号 */
export function cleanBbcodeText(value) {
  return String(value || "")
    .replace(/\[(?:\/)?b\]/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^\[|\]$/g, "")
    .replace(/[：:]\s*$/g, "")
    .trim();
}

/**
 * 链接文案与网盘名重复时统一显示“打开”，否则保留清洗后的文案。
 * @param {string} label
 * @param {string} storageName
 */
export function normalizeLinkLabel(label, storageName) {
  const value = cleanBbcodeText(label);
  const name = String(storageName || "");
  if (!value || value === name || name.includes(value) || value.includes(name)) {
    return "打开";
  }
  return value;
}

/**
 * 根据 URL 与名称推断网盘 key / 名称 / 图标。
 * @param {string} rawUrl
 * @param {string} rawName
 * @param {Map<string, {iconUrl?: string}>} [providerMap]
 */
export function inferStorage(rawUrl, rawName, providerMap = new Map()) {
  const map = providerMap instanceof Map ? providerMap : new Map();
  const text = `${rawUrl} ${rawName}`.toLowerCase();
  if (/蓝奏|lanzou|\blz\b/.test(text)) {
    return storageDefinition("lanzou", rawName || "蓝奏云", map);
  }
  if (/123|123pan/.test(text)) {
    return storageDefinition("123pan", rawName || "123云盘", map);
  }
  if (/百度|\bbd\b|baidu/.test(text)) {
    return storageDefinition("baidunetdisk", rawName || "百度云盘", map);
  }
  if (/夸克|quark/.test(text)) {
    return storageDefinition("quark", rawName || "夸克云盘", map);
  }
  if (/迅雷|\bxl\b|xunlei/.test(text)) {
    return storageDefinition("xunlei", rawName || "迅雷云盘", map);
  }
  if (/天翼|189/.test(text)) {
    return storageDefinition("189cloud", rawName || "天翼云盘", map);
  }
  if (/光鸭|光亚|guangya|\bgy\b/.test(text)) {
    return storageDefinition("guangyapan", rawName || "光鸭网盘", map);
  }
  if (/onedrive|od1/.test(text)) {
    return storageDefinition("onedrive", rawName || "OneDrive", map);
  }
  if (/google|drive|\bgd\b/.test(text)) {
    return storageDefinition("googledrive", rawName || "Google Drive", map);
  }
  return { key: FALLBACK_STORAGE.key, name: rawName || FALLBACK_STORAGE.name, icon: FALLBACK_STORAGE.icon };
}

/** 生成 12 位 [A-Za-z0-9] 的客户端 fileId */
export function generateClientFileId() {
  const values = new Uint32Array(FILE_ID_LENGTH);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) => FILE_ID_ALPHABET[value % FILE_ID_ALPHABET.length]).join("");
}

/**
 * 将网盘配置数组转换为 key → provider 的映射。
 * @param {Array<{storageKey: string}>} providers
 */
export function toProviderMap(providers) {
  const list = Array.isArray(providers) ? providers : [];
  return new Map(list.filter(Boolean).map((provider) => [provider.storageKey, provider]));
}

function storageDefinition(key, name, providerMap) {
  const provider = providerMap.get(key);
  return { key, name, icon: provider?.iconUrl || "cloud_download" };
}
