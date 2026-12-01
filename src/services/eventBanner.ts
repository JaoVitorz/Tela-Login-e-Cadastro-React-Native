import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// The events service uses Express's default 100 KiB JSON limit.
const maxBannerLength = 85 * 1024;
const jpegPrefix = "data:image/jpeg;base64,";
const compressionProfiles = [
  { edge: 960, quality: 0.68 },
  { edge: 640, quality: 0.55 },
  { edge: 400, quality: 0.45 },
];

function resizeToFit(width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function prepareNativeEventBanner(
  uri: string,
  width: number,
  height: number,
) {
  const context = ImageManipulator.manipulate(uri);
  let size = { width, height };
  try {
    for (const { edge, quality } of compressionProfiles) {
      const target = resizeToFit(width, height, edge);
      if (target.width !== size.width || target.height !== size.height) {
        context.resize(target);
        size = target;
      }
      const image = await context.renderAsync();
      try {
        const { base64 } = await image.saveAsync({
          format: SaveFormat.JPEG,
          compress: quality,
          base64: true,
        });
        if (base64 && jpegPrefix.length + base64.length <= maxBannerLength) {
          return jpegPrefix + base64;
        }
      } finally {
        image.release();
      }
    }
  } finally {
    context.release();
  }
  throw new Error("A imagem ficou muito grande. Escolha outra foto.");
}

export async function prepareWebEventBanner(file: File) {
  const uri = URL.createObjectURL(file);
  try {
    const image = document.createElement("img");
    image.src = uri;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Não foi possível preparar a imagem.");
    for (const { edge, quality } of compressionProfiles) {
      const { width, height } = resizeToFit(image.naturalWidth, image.naturalHeight, edge);
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const banner = canvas.toDataURL("image/jpeg", quality);
      if (banner.startsWith(jpegPrefix) && banner.length <= maxBannerLength) {
        return banner;
      }
    }
    throw new Error("A imagem ficou muito grande. Escolha outra foto.");
  } finally {
    URL.revokeObjectURL(uri);
  }
}
