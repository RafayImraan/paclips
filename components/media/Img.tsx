"use client";

import Image from "next/image";
import { useRef } from "react";
import { imageSlots, type ImageSlot } from "@/content/images";

type ImgProps = {
  slot: ImageSlot;
  className?: string;
  priority?: boolean;
  sizes?: string;
  src?: string;
  alt?: string;
};

export function Img({ slot, className, priority = false, sizes = "(max-width: 768px) 100vw, 50vw", src, alt }: ImgProps) {
  const image = imageSlots[slot];
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div ref={frame} className={`media-frame ${className ?? ""}`} style={{ aspectRatio: image.ratio }}>
      <Image
        src={src ?? image.src}
        alt={alt ?? image.label}
        fill
        priority={priority}
        sizes={sizes}
        placeholder="empty"
        unoptimized={Boolean(src)}
        className="media-image"
        onError={() => frame.current?.classList.add("media-missing")}
      />
      <span className="media-placeholder" aria-hidden="true">{image.label}</span>
    </div>
  );
}
