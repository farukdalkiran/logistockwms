import { clsx } from "clsx";
import { SantaHat } from "@/components/season/SantaHat";

export const Logo = ({ 
  variant = "primary", 
  className,
  festive = false
}: { 
  variant?: "primary" | "secondary" | "white" | "black" | "dark", 
  className?: string,
  /** Yılbaşı şapkası. Personel kartı gibi çıktı alınan yerlerde kullanılmaz. */
  festive?: boolean
}) => {
  
  // Variant'ları Tailwind class'larına haritalandırıyoruz (Mapping)
  const variantStyles = {
    primary: "text-[#dc3545]",       // Marka kırmızısı
    secondary: "text-white",     // Pasif/ikincil gri
    white: "text-white",             // Temiz beyaz (Aranan çözüm)
    black: "text-black",             // Saf siyah
    dark: "text-[#0f172b]"           // Endüstriyel WMS dark
  };

  return (
    <span className={clsx("logistock-logo font-black tracking-tight", variantStyles[variant], festive && "ny-logo", className)}>
      LogiStock
      {festive && <SantaHat />}
    </span>
  );
};