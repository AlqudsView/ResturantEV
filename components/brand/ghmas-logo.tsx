import Image from "next/image";
import { cn } from "@/lib/utils";

export function GhmasLogo({
  className,
  priority = false
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src="/brand/ghmas-baladi-logo.png"
      alt="غماس بلدي - صواني وكباب"
      width={780}
      height={1018}
      priority={priority}
      className={cn("h-auto w-full object-contain", className)}
    />
  );
}
