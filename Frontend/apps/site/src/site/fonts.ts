import { Fraunces, Instrument_Sans, Noto_Sans_Arabic } from "next/font/google";

export const display = Fraunces({ subsets: ["latin"], axes: ["SOFT", "opsz"], variable: "--font-display", display: "swap" });
export const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap" });
export const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap" });

export const fontVariables = `${display.variable} ${text.variable} ${arabic.variable}`;
