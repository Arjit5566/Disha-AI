import { motion } from "framer-motion";

interface DishaLogoProps {
  /** Show the text "Disha AI" + tagline beside the icon */
  showText?: boolean;
  /** Size of the D-icon in pixels */
  size?: number;
  /** Dark mode override (for auth/landing dark backgrounds) */
  dark?: boolean;
  className?: string;
  /** Subtle hover/float motion */
  animate3d?: boolean;
}

/**
 * Disha AI brand logo featuring the D monogram, graduation cap, open book,
 * sweeping orbital ring, and sparkle accent.
 */
export function DishaLogo({
  showText = true,
  size = 44,
  dark = false,
  className = "",
  animate3d = false,
}: DishaLogoProps) {
  const textColor = dark ? "#F8FAFC" : "#0F172A";
  const subColor = dark ? "rgba(226,232,240,0.72)" : "#64748B";
  const capTop = dark ? "#F8FAFC" : "#312E81";
  const capBottom = dark ? "#C7D2FE" : "#4F46E5";

  return (
    <div className={`inline-flex items-center gap-3.5 select-none ${className}`}>
      {/* Logo Mark */}
      <motion.div
        whileHover={{ scale: 1.05 }}
        animate={animate3d ? { y: [0, -3, 0] } : undefined}
        transition={
          animate3d
            ? { duration: 3.6, repeat: Infinity, ease: "easeInOut" }
            : { type: "spring", stiffness: 360, damping: 22 }
        }
        style={{ width: size, height: size, flexShrink: 0 }}
        className="relative"
      >
        <svg
          viewBox="0 0 140 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_6px_16px_rgba(79,70,229,0.35)]"
        >
          <defs>
            <linearGradient id="disha-d-grad" x1="18%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="45%" stopColor="#3B82F6" />
              <stop offset="78%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
            <linearGradient id="disha-orbit-grad" x1="0%" y1="80%" x2="100%" y2="10%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#E0E7FF" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
            <linearGradient id="disha-book-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
            <linearGradient id="disha-sparkle" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E9D5FF" />
            </linearGradient>
          </defs>

          {/* Outer D with hollow inner cutout using evenodd */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M34 16 H68 C97 16 114 34 114 60 C114 86 97 104 68 104 H34 V16 Z M50 31 V89 H67 C87 89 98 76 98 60 C98 44 87 31 67 31 H50 Z"
            fill="url(#disha-d-grad)"
          />

          {/* Open Book inside lower-left of D */}
          <path
            d="M33 88 C43 79 54 78 65 84 C54 83 44 86 35 94 Z"
            fill="url(#disha-book-grad)"
          />
          <path
            d="M38 78 C47 71 57 71 66 77 C56 76 47 78 39 84 Z"
            fill="#60A5FA"
          />

          {/* Graduation Cap inside D */}
          <polygon points="73,37 93,45 73,53 53,45" fill={capTop} />
          <path d="M61 49 V57 C61 60 66 63 73 63 C80 63 85 60 85 57 V49 L73 54 Z" fill={capBottom} />
          <line x1="89" y1="47" x2="89" y2="59" stroke={capTop} strokeWidth="2" strokeLinecap="round" />
          <circle cx="89" cy="60.5" r="2" fill={capTop} />

          {/* Sweeping Orbital Ring */}
          <path
            d="M14 80 C8 93 26 98 66 83 C106 68 131 44 123 30"
            stroke="url(#disha-orbit-grad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Top-right 4-point Star Sparkle */}
          <path
            d="M114 10 L116.8 20.2 L127 23 L116.8 25.8 L114 36 L111.2 25.8 L101 23 L111.2 20.2 Z"
            fill="url(#disha-sparkle)"
          />
        </svg>
      </motion.div>

      {/* Wordmark + Tagline */}
      {showText && (
        <div className="leading-none">
          <div className="flex items-baseline gap-1.5">
            <span
              className="font-extrabold tracking-tight"
              style={{
                fontSize: Math.max(size * 0.56, 20),
                color: textColor,
                lineHeight: 1,
                letterSpacing: "-0.025em",
              }}
            >
              Disha
            </span>
            <span
              className="font-extrabold tracking-tight"
              style={{
                fontSize: Math.max(size * 0.56, 20),
                lineHeight: 1,
                letterSpacing: "-0.025em",
                background: "linear-gradient(135deg, #38BDF8 0%, #6366F1 55%, #A855F7 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              AI
            </span>
          </div>

          <span
            className="mt-1 block font-medium tracking-[0.16em]"
            style={{
              fontSize: Math.max(size * 0.21, 10),
              color: subColor,
              lineHeight: 1.35,
            }}
          >
            Learn • Analyze • Grow
          </span>
        </div>
      )}
    </div>
  );
}
