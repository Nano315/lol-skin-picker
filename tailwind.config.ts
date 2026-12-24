import type { Config } from "tailwindcss";

/**
 * Les seules valeurs de l'interface. `design-system.test.ts` refuse les autres
 * tailles de texte, arrondis et couleurs dans les composants.
 */
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx,css}"],
  darkMode: "class",
  theme: {
    fontSize: {
      xs: ["0.75rem", "1rem"], // 12/16 : mention, raccourci, compteur
      sm: ["0.875rem", "1.25rem"], // 14/20 : texte courant
      base: ["1rem", "1.5rem"], // 16/24 : phrase d'etat, action principale
      xl: ["1.25rem", "1.75rem"], // 20/28 : titre de carte ou de fenetre
      "3xl": ["1.75rem", "2.125rem"], // 28/34 : nom du skin, titre d'ecran
    },
    borderRadius: {
      lg: "0.5rem", // vignette, touche
      "2xl": "1rem", // carte, fenetre, ligne
      full: "9999px", // bouton, pastille
    },
    zIndex: {
      0: "0", // decor
      10: "10", // contenu, barre fixe
      20: "20", // en-tete, bulle
      30: "30", // fenetre modale
      40: "40", // message
    },
    extend: {
      colors: {
        bg: "#09090b",
        panel: "rgba(20, 20, 25, 0.75)",
        ink: "#f8fafc",
        // Le seul gris des textes. Sur une image : `white/80`.
        muted: "#9ca3af",
        accent: {
          DEFAULT: "#8b5cf6",
          strong: "#a855f7",
          // Violet des textes : les deux autres passent sous 4,5 de contraste.
          light: "#a78bfa",
        },
        // Un etat ne depend jamais de sa couleur seule : un mot ou une icone avec.
        success: "#34d399",
        warning: "#fbbf24",
        danger: "#fb7185",
      },
      fontFamily: {
        sans: ['"Inter Variable"', "system-ui", "sans-serif"],
      },
      backgroundImage: {
        // Assez fonces pour porter du texte blanc.
        "accent-cta": "linear-gradient(to bottom, #9333ea, #7c3aed)",
        "danger-cta": "linear-gradient(to bottom, #e11d48, #be123c)",
        "grid-dim":
          "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
        "glow-radial":
          "radial-gradient(ellipse at top, rgba(139,92,246,0.18) 0%, transparent 55%)",
        vignette:
          "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.6) 100%)",
      },
      boxShadow: {
        glass: "0 20px 70px rgba(0, 0, 0, 0.55)",
        "accent-glow": "0 10px 50px -10px rgba(139, 92, 246, 0.6)",
        "accent-glow-strong": "0 15px 60px -8px rgba(168, 85, 247, 0.75)",
        "danger-glow": "0 10px 50px -10px rgba(251, 113, 133, 0.6)",
      },
      animation: {
        "pulse-slow": "pulseSoft 6s ease-in-out infinite",
      },
      keyframes: {
        pulseSoft: {
          "0%, 100%": { opacity: "0.5" },
          "50%": { opacity: "0.85" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
