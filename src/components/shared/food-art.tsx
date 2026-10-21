/*
  Illustrated stand-ins for listing photos, one per category.
  When Supabase Storage is wired, render the uploaded photo when
  donation.image_path is set and fall back to this art otherwise.
*/
import Image from "next/image";
import type { CategorySlug } from "@/types/domain";
import { cn } from "@/lib/utils";

const TINT: Record<CategorySlug, string> = {
  "prepared-meals": "#fbe7d6",
  bakery: "#f6ead2",
  produce: "#dcf0e2",
  dairy: "#dcebf8",
  packaged: "#ebe3f6",
  beverages: "#f7dfe4",
};

function Leaf({ x, y, r = 0, s = 1, fill = "#5fb043" }: { x: number; y: number; r?: number; s?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0C14-18 42-18 56 0C42 18 14 18 0 0Z" fill={fill} />
      <path d="M2 0H50" stroke="#ffffff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Meals() {
  return (
    <g>
      {/* steam */}
      <g stroke="#e3a77c" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".7">
        <path d="M130 52c-8-10 8-16 0-28" />
        <path d="M160 46c-8-10 8-16 0-28" />
        <path d="M190 52c-8-10 8-16 0-28" />
      </g>
      <ellipse cx="160" cy="168" rx="104" ry="12" fill="#000" opacity=".08" />
      {/* rice + toppings */}
      <ellipse cx="160" cy="104" rx="92" ry="34" fill="#fffaf0" />
      <circle cx="120" cy="96" r="22" fill="#fff" />
      <circle cx="146" cy="86" r="24" fill="#fff" />
      <circle cx="176" cy="88" r="22" fill="#fff" />
      <path d="M150 100c10-22 46-24 60-6 6 10-4 24-26 26-20 2-40-6-34-20Z" fill="#8a4a1f" />
      <path d="M170 98c8-10 26-10 32 0" stroke="#b46a32" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M104 104c6-16 34-18 42-4 4 8-4 16-20 16-14 0-26-4-22-12Z" fill="#a0582a" />
      <circle cx="132" cy="84" r="5" fill="#4fa83a" />
      <circle cx="186" cy="80" r="4" fill="#4fa83a" />
      <circle cx="158" cy="78" r="3.5" fill="#e9573a" />
      {/* bowl */}
      <path d="M62 108h196c0 34-40 60-98 60s-98-26-98-60Z" fill="#d9682b" />
      <path d="M62 108h196c-2 8-6 14-12 20H74c-6-6-10-12-12-20Z" fill="#c05a22" />
      <path d="M92 136c20 10 116 10 136 0" stroke="#f09a5f" strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Bakery() {
  return (
    <g>
      <ellipse cx="160" cy="166" rx="120" ry="10" fill="#000" opacity=".08" />
      {/* loaf */}
      <rect x="54" y="78" width="140" height="82" rx="38" fill="#c98a3d" />
      <rect x="54" y="78" width="140" height="44" rx="22" fill="#d99b4b" />
      <g stroke="#f4d6a3" strokeWidth="5" strokeLinecap="round">
        <path d="M86 92l14 22" /><path d="M116 88l14 24" /><path d="M146 88l14 24" />
      </g>
      {/* croissant */}
      <path d="M176 140c6-36 46-54 84-38-10 4-14 10-12 18-12-2-20 2-24 12-8-4-18-2-22 10-10-4-20-4-26-2Z" fill="#e2a24e" />
      <path d="M176 140c10-4 22-4 30 0 2-12 12-16 22-12 4-10 12-14 24-12" stroke="#b5762c" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* pandesal */}
      <circle cx="230" cy="76" r="20" fill="#d4a15c" />
      <circle cx="262" cy="84" r="17" fill="#c98f47" />
      <g fill="#f3dfbd"><circle cx="224" cy="70" r="2" /><circle cx="234" cy="80" r="2" /><circle cx="260" cy="80" r="2" /><circle cx="266" cy="88" r="2" /></g>
    </g>
  );
}

function Produce() {
  return (
    <g>
      <ellipse cx="160" cy="166" rx="120" ry="10" fill="#000" opacity=".08" />
      {/* eggplant */}
      <path d="M58 150c-10-30 18-74 52-84 22-6 34 12 26 30-10 24-28 46-50 58-12 6-24 6-28-4Z" fill="#6b3d91" />
      <path d="M120 64c8-8 20-8 26-2-8 2-12 8-12 14-6-6-10-10-14-12Z" fill="#4c9a3a" />
      {/* carrot */}
      <path d="M150 158l44-92c4-8 16-6 18 2l-6 18-50 76c-2 4-8 2-6-4Z" fill="#f28c28" />
      <g stroke="#d36f12" strokeWidth="3" strokeLinecap="round"><path d="M178 102l10 4" /><path d="M168 124l10 4" /></g>
      <Leaf x={200} y={66} r={-70} s={0.55} fill="#4fa83a" />
      <Leaf x={206} y={66} r={-40} s={0.5} fill="#6cc04a" />
      {/* tomatoes */}
      <circle cx="244" cy="128" r="34" fill="#e9573a" />
      <circle cx="232" cy="116" r="9" fill="#f58a6c" opacity=".7" />
      <path d="M232 96l12 8 12-8-4 12 10 4h-14l-4 10-4-10h-14l10-4Z" fill="#3f8f34" />
      <circle cx="282" cy="152" r="16" fill="#d6472b" />
      <Leaf x={86} y={170} r={-12} s={0.9} fill="#7cc556" />
    </g>
  );
}

function Dairy() {
  return (
    <g>
      <ellipse cx="160" cy="168" rx="120" ry="10" fill="#000" opacity=".08" />
      {/* carton */}
      <path d="M78 70l26-30h60l26 30v96H78Z" fill="#ffffff" />
      <path d="M78 70h112v24H78Z" fill="#3f8fd2" />
      <path d="M104 40l-26 30h112l-26-30Z" fill="#e8f1fa" />
      <rect x="120" y="30" width="28" height="12" rx="2" fill="#3f8fd2" />
      <path d="M96 128c12-8 24 8 36 0s24 8 36 0" stroke="#3f8fd2" strokeWidth="5" fill="none" strokeLinecap="round" />
      <text x="134" y="152" textAnchor="middle" fontFamily="Poppins, sans-serif" fontWeight="700" fontSize="16" fill="#255f91">MILK</text>
      {/* eggs */}
      <ellipse cx="222" cy="140" rx="20" ry="26" fill="#fffaf0" />
      <ellipse cx="256" cy="148" rx="18" ry="22" fill="#f6ead2" />
      {/* cheese */}
      <path d="M206 98l70-28 6 40-76 0Z" fill="#f6c343" />
      <circle cx="232" cy="98" r="5" fill="#e3a91b" /><circle cx="258" cy="92" r="4" fill="#e3a91b" />
    </g>
  );
}

function Packaged() {
  return (
    <g>
      <ellipse cx="160" cy="168" rx="124" ry="10" fill="#000" opacity=".08" />
      {/* box */}
      <rect x="168" y="62" width="104" height="100" rx="6" fill="#d7b98a" />
      <rect x="168" y="62" width="104" height="22" fill="#c4a372" />
      <rect x="206" y="62" width="28" height="44" fill="#efe0c6" />
      {/* cans */}
      {[{ x: 56, c: "#8a5cc2" }, { x: 104, c: "#e9573a" }].map(({ x, c }) => (
        <g key={x}>
          <rect x={x} y={78} width="44" height="86" rx="6" fill={c} />
          <ellipse cx={x + 22} cy={78} rx="22" ry="7" fill="#d9dde2" />
          <rect x={x} y={108} width="44" height="26" fill="#fff" opacity=".85" />
          <rect x={x + 8} y={116} width="28" height="4" rx="2" fill={c} />
          <rect x={x + 12} y={124} width="20" height="3" rx="1.5" fill={c} opacity=".6" />
        </g>
      ))}
      <rect x="80" y="40" width="44" height="40" rx="6" fill="#3f8fd2" />
      <ellipse cx="102" cy="40" rx="22" ry="7" fill="#d9dde2" />
    </g>
  );
}

function Beverages() {
  return (
    <g>
      <ellipse cx="160" cy="168" rx="120" ry="10" fill="#000" opacity=".08" />
      {/* bottle */}
      <path d="M92 30h24v22c14 8 20 20 20 34v74c0 6-4 8-8 8H80c-4 0-8-2-8-8V86c0-14 6-26 20-34Z" fill="#9fd3f0" opacity=".9" />
      <rect x="90" y="22" width="28" height="12" rx="3" fill="#3f8fd2" />
      <rect x="72" y="104" width="64" height="30" fill="#ffffff" opacity=".85" />
      {/* juice bottle */}
      <path d="M160 46h20v18c12 6 16 16 16 28v68c0 6-4 8-8 8h-36c-4 0-8-2-8-8V92c0-12 4-22 16-28Z" fill="#f2a516" />
      <rect x="158" y="38" width="24" height="10" rx="3" fill="#2a9d55" />
      <circle cx="170" cy="122" r="14" fill="#c6e870" />
      {/* glass */}
      <path d="M220 86h60l-8 80h-44Z" fill="#fde8c2" />
      <path d="M223 104h54l-6 62h-42Z" fill="#f6b73c" />
      <path d="M262 92l18-40" stroke="#c2425b" strokeWidth="6" strokeLinecap="round" />
      <circle cx="232" cy="82" r="14" fill="#c6e870" />
      <circle cx="232" cy="82" r="9" fill="#e7f6b9" />
    </g>
  );
}

const ART: Record<CategorySlug, () => React.ReactElement> = {
  "prepared-meals": Meals,
  bakery: Bakery,
  produce: Produce,
  dairy: Dairy,
  packaged: Packaged,
  beverages: Beverages,
};

export const FOOD_FALLBACK: Record<CategorySlug, string> = {
  "prepared-meals": "/mock-food/chicken-adobo.png",
  bakery: "/mock-food/bakery.jpg",
  produce: "/mock-food/produce.jpg",
  dairy: "/mock-food/dairy.jpg",
  packaged: "/mock-food/packaged.jpg",
  beverages: "/mock-food/beverages.jpg",
};

export function FoodArt({ category, className, variant = 0 }: { category: CategorySlug; className?: string; variant?: number }) {
  const src =
    category === "prepared-meals" && variant % 2 === 1
      ? "/mock-food/pancit-canton.png"
      : FOOD_FALLBACK[category];

  return (
    <Image
      src={src}
      alt={category === "prepared-meals" && variant % 2 === 1 ? "Pancit canton" : `${category.replace("-", " ")} food`}
      width={1024}
      height={576}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

/* Hero plate — a big cropped plate like the reference's salad bowl */
export function HeroPlate({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 560" className={className} aria-hidden>
      <circle cx="292" cy="292" r="262" fill="#0e3b21" opacity=".18" />
      <circle cx="280" cy="280" r="262" fill="#ffffff" />
      <circle cx="280" cy="280" r="222" fill="#f2f6ef" />
      <circle cx="280" cy="280" r="222" fill="none" stroke="#e3ebdf" strokeWidth="3" />
      {/* lettuce bed */}
      <g>
        <ellipse cx="250" cy="300" rx="170" ry="140" fill="#9ed15a" />
        <ellipse cx="320" cy="250" rx="130" ry="110" fill="#b6df6c" />
        <ellipse cx="210" cy="230" rx="100" ry="80" fill="#c6e870" />
        <ellipse cx="300" cy="350" rx="120" ry="70" fill="#86c249" />
      </g>
      <Leaf x={120} y={210} r={-30} s={1.8} fill="#5fb043" />
      <Leaf x={330} y={400} r={-150} s={1.6} fill="#4c9a3a" />
      <Leaf x={350} y={150} r={20} s={1.4} fill="#6cc04a" />
      {/* cucumber */}
      {[{ x: 380, y: 300 }, { x: 170, y: 340 }, { x: 290, y: 170 }].map(({ x, y }) => (
        <g key={`${x}${y}`}>
          <circle cx={x} cy={y} r="38" fill="#3f8f34" />
          <circle cx={x} cy={y} r="32" fill="#e3f3c4" />
          <circle cx={x} cy={y} r="16" fill="#c6e399" />
          <g fill="#f6fbe9">
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <ellipse key={a} cx={x} cy={y - 9} rx="2" ry="3.5" transform={`rotate(${a} ${x} ${y})`} />
            ))}
          </g>
        </g>
      ))}
      {/* tomatoes */}
      {[{ x: 230, y: 270 }, { x: 340, y: 220 }, { x: 260, y: 390 }, { x: 410, y: 380 }].map(({ x, y }) => (
        <g key={`t${x}${y}`}>
          <circle cx={x} cy={y} r="34" fill="#d6472b" />
          <circle cx={x} cy={y} r="28" fill="#e9573a" />
          <circle cx={x} cy={y} r="11" fill="#f37a5d" />
          <g fill="#ffd9b5">
            <ellipse cx={x - 13} cy={y - 8} rx="3" ry="4.5" /><ellipse cx={x + 13} cy={y - 8} rx="3" ry="4.5" />
            <ellipse cx={x - 12} cy={y + 10} rx="3" ry="4.5" /><ellipse cx={x + 12} cy={y + 10} rx="3" ry="4.5" />
          </g>
          <path d={`M${x - 28} ${y}H${x + 28}M${x} ${y - 28}V${y + 28}`} stroke="#f58a6c" strokeWidth="2.5" />
        </g>
      ))}
      {/* carrot coins + olives */}
      {[{ x: 300, y: 300 }, { x: 190, y: 190 }, { x: 420, y: 260 }].map(({ x, y }) => (
        <g key={`c${x}${y}`}><circle cx={x} cy={y} r="18" fill="#f28c28" /><circle cx={x} cy={y} r="8" fill="#f7ae5e" /></g>
      ))}
      {[{ x: 330, y: 340 }, { x: 200, y: 300 }, { x: 370, y: 170 }, { x: 150, y: 270 }].map(({ x, y }) => (
        <ellipse key={`o${x}${y}`} cx={x} cy={y} rx="11" ry="8" fill="#3b2f3a" />
      ))}
    </svg>
  );
}

export function HeroLettuce({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 200" className={className} aria-hidden>
      <g>
        <ellipse cx="210" cy="190" rx="210" ry="60" fill="#86c249" />
        <ellipse cx="120" cy="150" rx="110" ry="70" fill="#9ed15a" />
        <ellipse cx="280" cy="140" rx="120" ry="80" fill="#b6df6c" />
        <ellipse cx="200" cy="120" rx="80" ry="60" fill="#c6e870" />
      </g>
      <g stroke="#e7f6b9" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".8">
        <path d="M200 190C196 150 204 120 210 80" />
        <path d="M120 190c0-30 10-54 26-74" />
        <path d="M300 190c-4-32-20-60-40-80" />
      </g>
      <Leaf x={40} y={150} r={-40} s={1.4} fill="#6cc04a" />
      <Leaf x={300} y={110} r={-20} s={1.3} fill="#5fb043" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center font-bold tracking-tight", className)}>
      {light ? (
        <>
          <span aria-hidden="true" className="relative inline-block size-10 shrink-0 overflow-hidden">
            <img src="/brand/wordmark.png" alt="" width={2172} height={724} className="absolute max-w-none" style={{ width: 183, height: 61, left: -14, top: -10 }} />
          </span>
          <span className="ml-2 text-xl text-white">SharePlate</span>
        </>
      ) : (
        <img src="/brand/wordmark.png" alt="SharePlate" width={200} height={56} className="h-14 w-[200px] object-contain" />
      )}
    </span>
  );
}
