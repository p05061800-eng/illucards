import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { rejectUnlessAdmin } from "@/app/lib/adminSession";
import { clientIp, rateLimit } from "@/app/lib/rateLimit";
import { tooManyRequests } from "@/app/lib/tooManyRequests";
import { savePublicUpload } from "@/app/lib/durableJson";
import {
  imageBufferCustomerPhotoWebp,
  imageBufferLogoWebp,
  imageBufferPromoBannerWebp,
  imageBufferTo34Webp,
  imageBufferToBerserkPosterWebp,
  imageBufferToTransformersPrimePosterWebp,
  imageBufferToTmntPosterWebp,
} from "@/app/lib/serverImage";
import {
  isBerserkCategory,
  isTransformersPrimeCategory,
} from "@/app/lib/cardAspectRatio";

const MAX_IMAGE_BYTES = 16 * 1024 * 1024;

function isUploadBlob(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Blob).arrayBuffer === "function" &&
    typeof (value as Blob).size === "number"
  );
}

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(`upload:${clientIp(req)}`, 30, 10 * 60 * 1000);
    if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

    const data = await req.formData();
    const file = data.get("file");

    if (!isUploadBlob(file) || file.size < 1) {
      return NextResponse.json({ error: "no file" }, { status: 400 });
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Файл слишком большой (макс. 16 МБ)." },
        { status: 400 },
      );
    }

    const mime = "type" in file && typeof file.type === "string" ? file.type : "";
    if (mime === "image/gif") {
      return NextResponse.json(
        {
          error:
            "GIF не поддерживаются. Загрузите PNG/JPEG/WebP или короткое видео (MP4) для анимации при наведении.",
        },
        { status: 400 },
      );
    }

    const purposeRaw = data.get("purpose");
    const purpose =
      typeof purposeRaw === "string" ? purposeRaw.trim().toLowerCase() : "";
    const useLogoPipeline = purpose === "logo" || purpose === "category";
    const usePromoPipeline = purpose === "promo";
    const useCustomerPhotoPipeline = purpose === "customer-photo";

    if (useLogoPipeline || usePromoPipeline) {
      const denied = rejectUnlessAdmin(req);
      if (denied) return denied;
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const cardCategoryRaw = data.get("cardCategory");
    const cardCategory =
      typeof cardCategoryRaw === "string" ? cardCategoryRaw.trim() : "";

    let processed: Buffer;
    try {
      processed = useCustomerPhotoPipeline
        ? await imageBufferCustomerPhotoWebp(buffer)
        : usePromoPipeline
        ? await imageBufferPromoBannerWebp(buffer)
        : useLogoPipeline
          ? await imageBufferLogoWebp(buffer)
          : cardCategory === "TMNT"
            ? await imageBufferToTmntPosterWebp(buffer)
            : isBerserkCategory(cardCategory)
              ? await imageBufferToBerserkPosterWebp(buffer)
              : isTransformersPrimeCategory(cardCategory)
                ? await imageBufferToTransformersPrimePosterWebp(buffer)
                : await imageBufferTo34Webp(buffer);
    } catch {
      if (usePromoPipeline) {
        try {
          processed = await imageBufferLogoWebp(buffer);
        } catch {
          return NextResponse.json(
            {
              error:
                "Не удалось обработать изображение. Сохраните файл как JPG, PNG или WebP и попробуйте снова.",
            },
            { status: 400 },
          );
        }
      } else {
        return NextResponse.json(
          { error: "Не удалось обработать изображение." },
          { status: 400 },
        );
      }
    }

    const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}.webp`;
    const url = await savePublicUpload(fileName, processed, "image/webp");
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Image upload failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Не удалось сохранить изображение. Проверьте настройки хранилища.",
      },
      { status: 500 },
    );
  }
}
