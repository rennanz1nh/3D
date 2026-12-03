import Image from "next/image";
import { cn } from "@/lib/utils";

const HOST_PERMITIDO = "wtsvvdyomltsmtxvafru.supabase.co";

function otimizavel(src: string) {
  if (src.startsWith("/")) return true;
  try {
    return new URL(src).hostname === HOST_PERMITIDO;
  } catch {
    return false;
  }
}

/** next/image for our own files and the Supabase bucket; a plain <img> for any other host
    (next/image would throw for hosts that are not in next.config). Always "fill" its parent. */
export function ImagemLoja({
  src,
  alt,
  sizes,
  className,
  priority,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (otimizavel(src)) return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={cn("absolute inset-0 h-full w-full", className)} />
  );
}
