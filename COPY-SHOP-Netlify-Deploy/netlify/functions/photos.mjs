import { getStore } from "@netlify/blobs";

const MAX = 4_500_000;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PRODUCTS = {
  "acrylic-gashapon": "亚克力扭蛋",
  "fourbucks-coffee": "FOURBUCKS 咖啡",
  "like-tshirt": "LIKE T恤（L码）",
  "popup-badge": "快闪限定吧唧",
  "woven-bag": "快闪限定编织袋",
  "fourbucks-stickers": "FOURBUCKS 贴纸",
  unspecified: "COPY SHOP",
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json;charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  },
});

async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validId(id) {
  return typeof id === "string" && /^[\w.-]{1,120}$/.test(id);
}

async function listPhotos(store) {
  const { blobs } = await store.list({ prefix: "photo-" });
  const entries = blobs.sort((a, b) => a.key.localeCompare(b.key)).slice(0, 30);
  const photos = await Promise.all(entries.map(async ({ key }) => {
    const result = await store.getMetadata(key, { consistency: "strong" });
    const metadata = result?.metadata || {};
    return {
      id: key,
      createdAt: metadata.createdAt || new Date().toISOString(),
      itemLabel: PRODUCTS[metadata.item] || "COPY SHOP",
    };
  }));
  return json({ photos });
}

async function uploadPhoto(request, store) {
  if (request.headers.get("x-copy-logo-visible") !== "yes" || request.headers.get("x-copy-consent") !== "yes") {
    return json({ error: "公开上传需要确认图案可见并获得照片中所有人的同意。" }, 400);
  }
  const type = (request.headers.get("content-type") || "").split(";", 1)[0].toLowerCase();
  if (!TYPES.has(type)) return json({ error: "仅支持 JPG、PNG 或 WebP 图片。" }, 415);
  const token = request.headers.get("x-delete-token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return json({ error: "缺少有效的删除凭证。" }, 400);
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX) return json({ error: "压缩后的照片不能超过 4.5 MB。" }, 413);

  const requestedItem = request.headers.get("x-copy-item") || "unspecified";
  const item = PRODUCTS[requestedItem] ? requestedItem : "unspecified";
  const createdAt = new Date().toISOString();
  const id = `photo-${String(9_999_999_999_999 - Date.now()).padStart(13, "0")}-${crypto.randomUUID()}.jpg`;

  await store.set(id, bytes, {
    metadata: {
      createdAt,
      item,
      contentType: type,
      deleteHash: await digest(token),
    },
  });

  return json({ photo: { id, createdAt, itemLabel: PRODUCTS[item] } }, 201);
}

async function getPhoto(id, store) {
  const metadataResult = await store.getMetadata(id, { consistency: "strong" });
  if (!metadataResult) return new Response("Not found", { status: 404 });
  const body = await store.get(id, { type: "arrayBuffer", consistency: "strong" });
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: {
      "content-type": metadataResult.metadata?.contentType || "image/jpeg",
      "cache-control": "public,max-age=31536000,immutable",
      "x-content-type-options": "nosniff",
    },
  });
}

async function deletePhoto(request, id, store) {
  const token = request.headers.get("x-delete-token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return json({ error: "删除凭证无效。" }, 403);
  const result = await store.getMetadata(id, { consistency: "strong" });
  if (!result) return json({ error: "照片不存在。" }, 404);
  if (!result.metadata?.deleteHash || await digest(token) !== result.metadata.deleteHash) {
    return json({ error: "删除凭证不匹配。" }, 403);
  }
  await store.delete(id);
  return json({ deleted: true });
}

export default async (request) => {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const store = getStore("copy-shop-public-gallery");

    if (id) {
      if (!validId(id)) return json({ error: "无效的照片地址。" }, 400);
      if (request.method === "GET") return getPhoto(id, store);
      if (request.method === "DELETE") return deletePhoto(request, id, store);
      return json({ error: "Method not allowed" }, 405);
    }

    if (request.method === "GET") return listPhotos(store);
    if (request.method === "POST") return uploadPhoto(request, store);
    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("COPY SHOP gallery error", error);
    return json({ error: "相册服务暂时不可用，请稍后再试。" }, 500);
  }
};
